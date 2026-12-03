import { startBroadcast, advanceBroadcast } from './global-broadcast-operation.js';
import { personalForwardingAvailable } from './forward-consent.js';
import KvConst from '../const/kv-const';
import settingEntity from '../entity/setting';
import orm from '../entity/orm';
import { getTableColumns, sql } from 'drizzle-orm';
import legalPolicyService, {
	LEGAL_EXT_KEYS,
	CONTENT_PROCESSING_DEFAULTS,
	isValidNoticeUrl,
	isValidContactEmail,
	normalizeContentProcessing,
	getRegistrationReadiness,
	readAuthoritativeLegalSettings
} from './legal-policy-service.js';
import { assertSystemStorageCanChange } from './privacy-revocation-service.js';
import { isAdminUser } from '../utils/admin-utils.js';

const D1_MAX_SELECT_COLUMNS = 60;
const AUDIT_EXT_DEFAULTS = Object.freeze({
	auditLogEnabled: 1,
	auditMaxIpPerAccount: 3,
	auditMaxDevicePerAccount: 3,
	auditAutoCleanOldest: 1,
	auditPrioritizeNonCriticalClean: 1,
	auditCriticalQuota: 3
});
const LEGAL_EXT_DEFAULTS = Object.freeze({
	operatorName: '',
	operatorCountry: '',
	contactEmail: '',
	contactAddress: '',
	policyVersion: '',
	recipientsUrl: '',
	retentionUrl: ''
});
const CONTENT_PROCESSING_KEY = 'contentProcessing';

function parseExtValue(value) {
	if (typeof value !== 'string') return value;
	try { return JSON.parse(value); } catch (_) { return value; }
}

async function selectSettingRow(c) {
	const entries = Object.entries(getTableColumns(settingEntity));
	const merged = {};
	for (let i = 0; i < entries.length; i += D1_MAX_SELECT_COLUMNS) {
		const projection = Object.fromEntries(entries.slice(i, i + D1_MAX_SELECT_COLUMNS));
		const part = await orm(c).select(projection).from(settingEntity).get();
		if (!part) return null;
		Object.assign(merged, part);
	}
	return merged;
}

async function loadSettingExt(c) {
	const out = { ...AUDIT_EXT_DEFAULTS, ...LEGAL_EXT_DEFAULTS, contentProcessing: { ...CONTENT_PROCESSING_DEFAULTS } };
	try {
		const { getUserDb } = await import('../utils/db-accessor');
		const userDb = getUserDb(c);
		if (!userDb || typeof userDb.prepare !== 'function') return out;
		const rows = await userDb.prepare(`SELECT key, value FROM setting_ext`).all();
		for (const row of rows?.results || []) {
			if (row?.key && Object.prototype.hasOwnProperty.call(AUDIT_EXT_DEFAULTS, row.key)) {
				const num = Number(row.value);
				if (Number.isFinite(num)) out[row.key] = num;
				continue;
			}
			if (row?.key && Object.prototype.hasOwnProperty.call(LEGAL_EXT_DEFAULTS, row.key)) {
				out[row.key] = typeof row.value === 'string' ? row.value : '';
				continue;
			}
			if (row?.key === CONTENT_PROCESSING_KEY) {
				out.contentProcessing = normalizeContentProcessing(parseExtValue(row.value), c);
			}
		}
	} catch (_) {
		// Fallback to defaults when setting_ext is absent in lightweight unit mocks.
	}
	return out;
}
import {verifyRecordType} from '../const/entity-const';
import fileUtils from '../utils/file-utils';
import r2Service from './r2-service';
import constant from '../const/constant';
import BizError from '../error/biz-error';
import {t} from '../i18n/i18n'
import verifyRecordService from './verify-record-service';
import userContext from '../security/user-context';
import { isDualDbMode, getDbModeInfo, getUserDb } from '../utils/db-accessor';
import { encryptProviderSecret } from '../utils/oauth-secret-crypto.js';
import { parseAllMailMode, readAuthoritativePrivacyState, bumpAllMailPrivacyEpoch, invalidateRequestPrivacyState, PRIVACY_EPOCH_EXT_KEY } from '../utils/privacy-mode.js';

// A deployment must opt in only after installing and verifying a compatible
// PAT consumer. Revoking existing credentials never requires issuance.
export function personalTokenPolicy(env, settings) {
	const available = env?.ENABLE_PAT_ISSUANCE === 'true' || env?.ENABLE_PAT_ISSUANCE === true;
	return { patIssuanceAvailable: available, userApiSupport: available && Number(settings?.userApiSupport ?? 1) === 1 ? 1 : 0 };
}

const settingService = {

	maskSecret(value, keep = 6) {
		if (!value) return null;
		const text = String(value);
		if (text.includes('******')) return text;
		return text.length <= keep ? '******' : `${text.slice(0, keep)}******`;
	},

	sanitizeOAuthProviders(providers) {
		if (typeof providers === 'string') {
			try { providers = JSON.parse(providers); } catch (_) { providers = {}; }
		}
		if (!providers || typeof providers !== 'object') return {};
		const sanitized = {};
		for (const [key, value] of Object.entries(providers)) {
			if (!value || typeof value !== 'object') continue;
			const hasClientId = Boolean(value.clientId && String(value.clientId).trim());
			const hasClientSecret = Boolean(value.clientSecret && String(value.clientSecret).trim());
			sanitized[key] = {
				enabled: (value.enabled === 1 || value.enabled === true) ? 1 : 0,
				configured: (hasClientId && hasClientSecret) ? 1 : 0,
				clientId: value.clientId || '',
				// Keep a non-empty mask so the admin form can distinguish
				// "configured" from "empty"; the save path merges the real
				// secret when the incoming value is masked.
				clientSecret: hasClientSecret ? '******' : '',
				privateKey: value.privateKey ? '******' : '',
				name: value.name || '',
				tenant: value.tenant || '',
				teamId: value.teamId || '',
				keyId: value.keyId || '',
				authUrl: value.authUrl || '',
				tokenUrl: value.tokenUrl || '',
				userInfoUrl: value.userInfoUrl || '',
				scope: value.scope || '',
				redirectUri: value.redirectUri || '',
				callbackUrl: value.callbackUrl || ''
			};
		}
		return sanitized;
	},

	async ensureSettingColumns(c) {
		try {
			const { getUserDb } = await import('../utils/db-accessor');
			const userDb = getUserDb(c);
			if (!userDb) return;
			const settingCols = [
				{ name: 'ai_api_key', sql: `ALTER TABLE setting ADD COLUMN ai_api_key TEXT NOT NULL DEFAULT '';` },
				{ name: 'ai_api_url', sql: `ALTER TABLE setting ADD COLUMN ai_api_url TEXT NOT NULL DEFAULT '';` },
				{ name: 'ai_model', sql: `ALTER TABLE setting ADD COLUMN ai_model TEXT NOT NULL DEFAULT '';` },
				{ name: 'ai_models', sql: `ALTER TABLE setting ADD COLUMN ai_models TEXT NOT NULL DEFAULT '';` },
				{ name: 'ai_enabled', sql: `ALTER TABLE setting ADD COLUMN ai_enabled INTEGER NOT NULL DEFAULT 1;` },
				{ name: 'ai_daily_quota', sql: `ALTER TABLE setting ADD COLUMN ai_daily_quota INTEGER NOT NULL DEFAULT 0;` },
				{ name: 'ai_rate_limit_rpm', sql: `ALTER TABLE setting ADD COLUMN ai_rate_limit_rpm INTEGER NOT NULL DEFAULT 60;` },
				{ name: 'ai_max_tokens', sql: `ALTER TABLE setting ADD COLUMN ai_max_tokens INTEGER NOT NULL DEFAULT 2048;` },
				{ name: 'ai_admin_only', sql: `ALTER TABLE setting ADD COLUMN ai_admin_only INTEGER NOT NULL DEFAULT 0;` },
				{ name: 'welcome_templates', sql: `ALTER TABLE setting ADD COLUMN welcome_templates TEXT NOT NULL DEFAULT '{}';` },
				{ name: 'welcome_lang', sql: `ALTER TABLE setting ADD COLUMN welcome_lang TEXT NOT NULL DEFAULT 'zh';` },
				{ name: 'global_email_config', sql: `ALTER TABLE setting ADD COLUMN global_email_config TEXT NOT NULL DEFAULT '{}';` },
				{ name: 'multi_account_enabled', sql: `ALTER TABLE setting ADD COLUMN multi_account_enabled INTEGER NOT NULL DEFAULT 0;` },
				{ name: 'terms_url', sql: `ALTER TABLE setting ADD COLUMN terms_url TEXT NOT NULL DEFAULT '';` },
				{ name: 'privacy_url', sql: `ALTER TABLE setting ADD COLUMN privacy_url TEXT NOT NULL DEFAULT '';` },
				{ name: 'oauth_login_enabled', sql: `ALTER TABLE setting ADD COLUMN oauth_login_enabled INTEGER NOT NULL DEFAULT 0;` },
				{ name: 'oauth_providers', sql: `ALTER TABLE setting ADD COLUMN oauth_providers TEXT NOT NULL DEFAULT '{}';` }
			];

			try {
				await userDb.prepare(`
					CREATE TABLE IF NOT EXISTS setting_ext (
						key TEXT PRIMARY KEY,
						value TEXT NOT NULL
					)
				`).run();
				await userDb.prepare(
					`INSERT OR IGNORE INTO setting_ext (key, value) VALUES (?, '0')`
				).bind(PRIVACY_EPOCH_EXT_KEY).run();
			} catch (_) {
				// Ignore when mocked DB does not support DDL
			}

			let existingCols = new Set();
			try {
				const info = await userDb.prepare("PRAGMA table_info('setting')").all();
				if (info?.results && Array.isArray(info.results)) {
					for (const r of info.results) {
						if (r.name) existingCols.add(r.name);
					}
				}
			} catch (e) {
				console.warn('PRAGMA table_info check failed:', e?.message);
			}

			for (const col of settingCols) {
				if (existingCols.size === 0 || !existingCols.has(col.name)) {
					try {
						await userDb.prepare(col.sql).run();
					} catch (e) {
						// Ignore duplicate column name
					}
				}
			}
		} catch (e) {
			console.warn('ensureSettingColumns warning:', e.message);
		}
	},

	async refresh(c) {
		await this.ensureSettingColumns(c);
		const settingRow = await selectSettingRow(c);
		if (!settingRow) {
			throw new BizError('数据库未初始化 Database not initialized.');
		}
		Object.assign(settingRow, await loadSettingExt(c));
		settingRow.resendTokens = JSON.parse(settingRow.resendTokens);
		if (typeof settingRow.authI18n === 'string') {
			try {
				settingRow.authI18n = JSON.parse(settingRow.authI18n);
			} catch (e) {
				settingRow.authI18n = {};
			}
		}
		if (typeof settingRow.welcomeTemplates === 'string') {
			try {
				settingRow.welcomeTemplates = JSON.parse(settingRow.welcomeTemplates);
			} catch (e) {
				settingRow.welcomeTemplates = {};
			}
		}
		if (typeof settingRow.globalEmailConfig === 'string') {
			try {
				settingRow.globalEmailConfig = JSON.parse(settingRow.globalEmailConfig);
			} catch (e) {
				settingRow.globalEmailConfig = {};
			}
		}
		if (typeof settingRow.oauthProviders === 'string') {
			try {
				settingRow.oauthProviders = JSON.parse(settingRow.oauthProviders);
			} catch (e) {
				settingRow.oauthProviders = {};
			}
		}
		c.set('setting', settingRow);
		await c.env.kv.put(KvConst.SETTING, JSON.stringify(settingRow));
	},

	async query(c) {

		if (c.get?.('setting')) {
			return c.get('setting')
		}

		let settingVal = await c.env.kv.get(KvConst.SETTING, { type: 'json' });

		if (!settingVal) {
			await this.ensureSettingColumns(c);
			const settingRow = await selectSettingRow(c);
			if (!settingRow) {
				throw new BizError('数据库未初始化 Database not initialized.');
			}
			await this.refresh(c);
			settingVal = await c.env.kv.get(KvConst.SETTING, { type: 'json' });
		}

		const setting = settingVal;

		let domainList = c.env.domain;

		if (typeof domainList === 'string') {
			try {
				domainList = JSON.parse(domainList)
			} catch (error) {
				throw new BizError(t('notJsonDomain'));
			}
		}

		if (!c.env.domain) {
			throw new BizError(t('noDomainVariable'));
		}

		domainList = domainList.map(item => '@' + item);
		setting.domainList = domainList;


		let linuxdoSwitch = c.env.linuxdo_switch;
		let projectLink = c.env.project_link;

		if (typeof linuxdoSwitch === 'string' && linuxdoSwitch === 'true') {
			linuxdoSwitch = true
		} else if (linuxdoSwitch === true) {
			linuxdoSwitch = true
		} else {
			linuxdoSwitch = false
		}

		if (typeof projectLink === 'string' && projectLink === 'false') {
			projectLink = false
		} else if (projectLink === false) {
			projectLink = false
		} else {
			projectLink = true
		}

		setting.projectLink = projectLink;

		setting.linuxdoClientId = c.env.linuxdo_client_id;
		setting.linuxdoCallbackUrl = c.env.linuxdo_callback_url;
		setting.linuxdoSwitch = linuxdoSwitch;

		setting.emailPrefixFilter = (setting.emailPrefixFilter || '').split(",").filter(Boolean);

		let isTotp = true;
		const mode = parseAllMailMode(setting.allMailMode);
		if (mode !== 1) {
			isTotp = true;
		} else {
			try {
				const totpStatus = await c.env.kv.get('setting_totp_status');
				isTotp = totpStatus !== '0';
			} catch (e) {}
		}

		if (mode !== 1) {
			setting.totp = 1;
			setting.forceTotp = 1;
		} else {
			setting.totp = isTotp ? 1 : 0;
			setting.forceTotp = 0;
		}

		setting.userTgForward = setting.userTgForward !== undefined ? Number(setting.userTgForward) : 1;
		setting.userEmailForward = setting.userEmailForward !== undefined ? Number(setting.userEmailForward) : 1;
		setting.userApiSupport = setting.userApiSupport !== undefined ? Number(setting.userApiSupport) : 1;
		setting.userByoStorage = setting.userByoStorage !== undefined ? Number(setting.userByoStorage) : 1;
		setting.defaultStorageQuotaMb = setting.defaultStorageQuotaMb !== undefined ? Number(setting.defaultStorageQuotaMb) : 500;
		setting.storageProvider = setting.storageProvider || 'auto';
		setting.externalDbEnabled = setting.externalDbEnabled !== undefined ? Number(setting.externalDbEnabled) : 0;
		setting.externalDbProvider = setting.externalDbProvider || 'turso';
		setting.externalDbEndpoint = setting.externalDbEndpoint || '';
		setting.externalDbName = setting.externalDbName || '';
		setting.externalDbTarget = setting.externalDbTarget || 'mail';
		setting.attachmentPolicy = setting.attachmentPolicy !== undefined ? Number(setting.attachmentPolicy) : 0;
		setting.attachmentMaxSizeMb = setting.attachmentMaxSizeMb !== undefined ? Number(setting.attachmentMaxSizeMb) : 25;
		setting.attachmentCascadeDelete = setting.attachmentCascadeDelete !== undefined ? Number(setting.attachmentCascadeDelete) : 1;
		setting.aiEnabled = setting.aiEnabled !== undefined && setting.aiEnabled !== null ? Number(setting.aiEnabled) : 1;
		setting.aiDailyQuota = setting.aiDailyQuota !== undefined && setting.aiDailyQuota !== null ? Number(setting.aiDailyQuota) : 0;
		setting.aiRateLimitRpm = setting.aiRateLimitRpm !== undefined && setting.aiRateLimitRpm !== null ? Number(setting.aiRateLimitRpm) : 60;
		setting.aiMaxTokens = setting.aiMaxTokens !== undefined && setting.aiMaxTokens !== null ? Number(setting.aiMaxTokens) : 2048;
		setting.aiAdminOnly = setting.aiAdminOnly !== undefined && setting.aiAdminOnly !== null ? Number(setting.aiAdminOnly) : 0;
		setting.aiModels = setting.aiModels || setting.aiModel || '';

		if (typeof setting.welcomeTemplates === 'string') {
			try { setting.welcomeTemplates = JSON.parse(setting.welcomeTemplates); } catch (e) { setting.welcomeTemplates = {}; }
		} else if (!setting.welcomeTemplates) {
			setting.welcomeTemplates = {};
		}
		setting.welcomeLang = setting.welcomeLang || 'zh';

		if (typeof setting.globalEmailConfig === 'string') {
			try { setting.globalEmailConfig = JSON.parse(setting.globalEmailConfig); } catch (e) { setting.globalEmailConfig = {}; }
		} else if (!setting.globalEmailConfig) {
			setting.globalEmailConfig = {};
		}

		setting.blogUrl = (c.env.BLOG_BASE_URL || 'https://blog.epocanvas.com').replace(/\/+$/, '');
		setting.docsUrl = (c.env.DOCS_URL || 'https://docs.epocanvas.com/epomail').replace(/\/+$/, '');
		setting.supportUrl = (c.env.SUPPORT_URL || 'https://blog.epocanvas.com/support').replace(/\/+$/, '');
		setting.telegramLink = (c.env.TELEGRAM_LINK || 'https://t.me/epomail').replace(/\/+$/, '');
		setting.githubLink = (c.env.GITHUB_LINK || 'https://github.com/shijianus/epomail').replace(/\/+$/, '');
		setting.multiAccountEnabled = setting.multiAccountEnabled !== undefined && setting.multiAccountEnabled !== null ? Number(setting.multiAccountEnabled) : 0;
		setting.termsUrl = setting.termsUrl || '';
		setting.privacyUrl = setting.privacyUrl || '';
		setting.operatorName = setting.operatorName || '';
		setting.operatorCountry = setting.operatorCountry || '';
		setting.contactEmail = setting.contactEmail || '';
		setting.contactAddress = setting.contactAddress || '';
		setting.policyVersion = setting.policyVersion || '';
		setting.recipientsUrl = setting.recipientsUrl || '';
		setting.retentionUrl = setting.retentionUrl || '';
		setting.contentProcessing = normalizeContentProcessing(setting.contentProcessing, c);
		setting.oauthLoginEnabled = setting.oauthLoginEnabled !== undefined && setting.oauthLoginEnabled !== null ? Number(setting.oauthLoginEnabled) : 0;
		if (typeof setting.oauthProviders === 'string') {
			try { setting.oauthProviders = JSON.parse(setting.oauthProviders); } catch (e) { setting.oauthProviders = {}; }
		} else if (!setting.oauthProviders) {
			setting.oauthProviders = {};
		}

		setting.auditLogEnabled = setting.auditLogEnabled !== undefined && setting.auditLogEnabled !== null ? Number(setting.auditLogEnabled) : 1;
		setting.auditMaxIpPerAccount = setting.auditMaxIpPerAccount !== undefined && setting.auditMaxIpPerAccount !== null ? Number(setting.auditMaxIpPerAccount) : 3;
		setting.auditMaxDevicePerAccount = setting.auditMaxDevicePerAccount !== undefined && setting.auditMaxDevicePerAccount !== null ? Number(setting.auditMaxDevicePerAccount) : 3;
		setting.auditAutoCleanOldest = setting.auditAutoCleanOldest !== undefined && setting.auditAutoCleanOldest !== null ? Number(setting.auditAutoCleanOldest) : 1;
		setting.auditPrioritizeNonCriticalClean = setting.auditPrioritizeNonCriticalClean !== undefined && setting.auditPrioritizeNonCriticalClean !== null ? Number(setting.auditPrioritizeNonCriticalClean) : 1;
		setting.auditCriticalQuota = setting.auditCriticalQuota !== undefined && setting.auditCriticalQuota !== null ? Number(setting.auditCriticalQuota) : 3;

		const dbModeInfo = getDbModeInfo(c);
		setting.isDual = dbModeInfo.isDual;
		setting.hasUserDb = dbModeInfo.hasUserDb;
		setting.hasMailDb = dbModeInfo.hasMailDb;
		setting.hasDefaultDb = dbModeInfo.hasDefaultDb;
		setting.dbMode = dbModeInfo.isDual ? 'dual' : (Number(setting.externalDbEnabled) === 1 ? 'external' : 'single');

		c.set?.('setting', setting);
		return setting;
	},

	async getStorageType(c) {
		return await r2Service.storageType(c);
	},

	async get(c, showSiteKey = false) {

		const [cachedSetting, recordList] = await Promise.all([
			await this.query(c),
			verifyRecordService.selectListByIP(c)
		]);

		// Never mutate the cached settings object: other services in this
		// request still need the real provider credentials.
		const settingRow = {
			...cachedSetting,
			...personalTokenPolicy(c.env, cachedSetting),
			resendTokens: { ...(cachedSetting.resendTokens || {}) },
			oauthProviders: this.sanitizeOAuthProviders(cachedSetting.oauthProviders)
		};

		if (!showSiteKey) {
			settingRow.siteKey = settingRow.siteKey ? `${settingRow.siteKey.slice(0, 6)}******` : null;
		}

		// Non-admin callers (for example the read-only visitor sandbox) may see
		// that a secret is configured, but not a usable prefix of it. Admins keep
		// the familiar prefix so the settings form can distinguish credential
		// changes without ever receiving the full value.
		const requester = c.get?.('user');
		const adminViewer = Boolean(requester && isAdminUser(c, requester));
		const secretView = (value, keep) => value
			? (adminViewer ? `${String(value).slice(0, keep)}******` : '******')
			: null;
		settingRow.secretKey = secretView(settingRow.secretKey, 6);
		settingRow.aiApiKey = secretView(settingRow.aiApiKey, 8);

		Object.keys(settingRow.resendTokens).forEach(key => {
			if (adminViewer) {
				const value = String(settingRow.resendTokens[key] || '');
				settingRow.resendTokens[key] = `${value.slice(0, 12)}******`;
			} else {
				settingRow.resendTokens[key] = '******';
			}
		});

		settingRow.s3AccessKey = secretView(settingRow.s3AccessKey, 12);
		settingRow.s3SecretKey = secretView(settingRow.s3SecretKey, 12);
		settingRow.externalDbToken = secretView(settingRow.externalDbToken, 8);
		settingRow.tgBotToken = secretView(settingRow.tgBotToken, 20);
		settingRow.hasR2 = !!c.env.r2
		settingRow.hasCfEmail = !!c.env.email

		const dbModeInfo = getDbModeInfo(c);
		settingRow.isDual = dbModeInfo.isDual;
		settingRow.hasUserDb = dbModeInfo.hasUserDb;
		settingRow.hasMailDb = dbModeInfo.hasMailDb;
		settingRow.hasDefaultDb = dbModeInfo.hasDefaultDb;
		settingRow.dbMode = dbModeInfo.isDual ? 'dual' : (Number(settingRow.externalDbEnabled) === 1 ? 'external' : 'single');

		let regVerifyOpen = false
		let addVerifyOpen = false

		recordList.forEach(row => {
			if (row.type === verifyRecordType.REG) {
				regVerifyOpen = row.count >= settingRow.regVerifyCount
			}
			if (row.type === verifyRecordType.ADD) {
				addVerifyOpen = row.count >= settingRow.addVerifyCount
			}
		})

		settingRow.regVerifyOpen = regVerifyOpen
		settingRow.addVerifyOpen = addVerifyOpen

		settingRow.storageType = await r2Service.storageType(c);

		const isTotp = await this.isTotpEnabled(c, settingRow);

		const authMode = parseAllMailMode(settingRow.allMailMode);
		// In Mode 0 (Privacy) and Mode 2 (Encrypted), or unknown mode, TOTP is mandatory (1)
		if (authMode !== 1) {
			settingRow.totp = 1;
			settingRow.forceTotp = 1;
		} else {
			settingRow.totp = isTotp ? 1 : 0;
			settingRow.forceTotp = 0;
		}

		return settingRow;
	},

	async isTotpEnabled(c, preloadedSetting = null) {
		let settingRow = preloadedSetting;
		if (!settingRow) {
			try {
				settingRow = await this.query(c);
			} catch (_) {
				// Fresh/partially initialized database: fall back to the KV
				// global switch instead of failing the TOTP setup screen.
				settingRow = {};
			}
		}
		const mode = parseAllMailMode(settingRow.allMailMode);
		if (mode !== 1) {
			return true;
		}
		let totpStatus = null;
		try {
			totpStatus = await c.env.kv.get('setting_totp_status');
		} catch (e) {}
		return totpStatus !== '0';
	},

	async set(c, params) {
		await this.ensureSettingColumns(c);
		const prevPrivacy = await readAuthoritativePrivacyState(c);
		const settingData = await this.query(c);

		// Storage engine changes must not strand existing objects. This mirrors
		// the per-user assertStorageCanChange guard; an empty instance can still
		// be reconfigured freely.
		const storageFields = ['storageProvider', 'bucket', 'endpoint', 'region',
			's3AccessKey', 's3SecretKey', 'forcePathStyle', 'customDomain'];
		const normalizeStorageValue = value => {
			if (value === true || value === 1 || value === '1') return '1';
			if (value === false || value === 0 || value === '0') return '0';
			return String(value ?? '');
		};
		const changingStorage = storageFields.some(field => {
			const incoming = params[field];
			if (incoming === undefined) return false;
			if (typeof incoming === 'string' && incoming.includes('******')) return false;
			return normalizeStorageValue(incoming) !== normalizeStorageValue(settingData[field]);
		});
		if (changingStorage) await assertSystemStorageCanChange(c);

		let resendTokens = { ...settingData.resendTokens, ...(params.resendTokens || {}) };
		Object.keys(resendTokens).forEach(domain => {
			const incoming = params.resendTokens?.[domain];
			if (incoming && String(incoming).includes('******')) {
				resendTokens[domain] = settingData.resendTokens?.[domain] || '';
			}
			if (!resendTokens[domain]) delete resendTokens[domain];
		});

		// Masked values returned by GET /setting/query must never overwrite the
		// real secret that is still stored server-side.
		for (const field of ['secretKey', 'siteKey', 's3AccessKey', 's3SecretKey', 'tgBotToken', 'externalDbToken', 'aiApiKey']) {
			if (typeof params[field] === 'string' && params[field].includes('******')) {
				delete params[field];
			}
		}

		if (Array.isArray(params.emailPrefixFilter)) {
			params.emailPrefixFilter = params.emailPrefixFilter.join(',');
		}

		if (Array.isArray(params.aiCodeFilter)) {
			params.aiCodeFilter = params.aiCodeFilter.join(',');
		}

		if (params.authI18n && typeof params.authI18n === 'object') {
			params.authI18n = JSON.stringify(params.authI18n);
		}

		if (params.welcomeTemplates && typeof params.welcomeTemplates === 'object') {
			params.welcomeTemplates = JSON.stringify(params.welcomeTemplates);
		}

		if (params.globalEmailConfig && typeof params.globalEmailConfig === 'object') {
			params.globalEmailConfig = JSON.stringify(params.globalEmailConfig);
		}

		if (params.oauthLoginEnabled !== undefined) {
			params.oauthLoginEnabled = Number(params.oauthLoginEnabled) === 1 ? 1 : 0;
		}

		const disabledOAuthProviders = [];
		if (params.oauthProviders && typeof params.oauthProviders === 'object') {
			const currentProviders = (typeof settingData.oauthProviders === 'object' && settingData.oauthProviders) ? settingData.oauthProviders : {};
			const incomingProviders = params.oauthProviders;
			const mergedProviders = {};

			for (const key of new Set([...Object.keys(currentProviders), ...Object.keys(incomingProviders)])) {
				const previous = (currentProviders[key] && typeof currentProviders[key] === 'object') ? currentProviders[key] : {};
				const incoming = (incomingProviders[key] && typeof incomingProviders[key] === 'object') ? incomingProviders[key] : {};
				const merged = { ...previous, ...incoming };

				for (const secretField of ['clientSecret', 'privateKey']) {
					const nextValue = incoming[secretField];
					if (!nextValue || String(nextValue).includes('******')) {
						merged[secretField] = previous[secretField] || '';
					}
					const plaintext = typeof merged[secretField] === 'string'
						&& merged[secretField]
						&& !merged[secretField].startsWith('v1:');
					const productionLike = ['production', 'staging'].includes(String(c.env?.ENVIRONMENT || '').toLowerCase());
					if (plaintext && (c.env?.oauth_client_enc_key || productionLike)) {
						merged[secretField] = await encryptProviderSecret(c.env, key, secretField, merged[secretField]);
					}
				}
				if (merged.enabled !== 1 && merged.enabled !== true) {
					disabledOAuthProviders.push(key.toLowerCase());
				}
				mergedProviders[key] = merged;
			}

			params.oauthProviders = JSON.stringify(mergedProviders);
		}

		if (params.allMailMode !== undefined) {
			const parsedMode = parseAllMailMode(params.allMailMode);
			params.allMailMode = parsedMode !== null ? parsedMode : 0;
			if (params.allMailMode === 2) {
				params.tgBotStatus = 1;
				params.ruleEmail = '';
				params.ruleType = 0;
			}
		} else {
			const currentMode = prevPrivacy.valid ? prevPrivacy.mode : parseAllMailMode(settingData.allMailMode);
			if (currentMode === 2) {
				if (params.tgBotStatus !== undefined) {
					params.tgBotStatus = 1;
				}
				if (params.ruleType !== undefined) {
					params.ruleType = 0;
				}
				if (params.ruleEmail !== undefined) {
					params.ruleEmail = '';
				}
			}
		}
		const targetMode = params.allMailMode !== undefined
			? params.allMailMode
			: (prevPrivacy.valid ? prevPrivacy.mode : parseAllMailMode(settingData.allMailMode));

		if (params.totp !== undefined) {
			let totpVal = Number(params.totp) === 0 ? '0' : '1';
			// 防篡改守护：处于隐私模式 (0) 或 加密模式 (2) 时强制开启 2FA，禁止关闭
			if (targetMode === 0 || targetMode === 2) {
				totpVal = '1';
				params.totp = 1;
			}
			// Revoke all old sessions/challenges in the same statement that removes
			// factors. Publishing the global switch must follow the durable change.
			if (totpVal === '0') {
				const user = (await import('../entity/user')).default;
				await orm(c).update(user).set({
					totpEnabled: 0,
					totpSecret: '',
					totpBackupCodes: '[]',
					totpCreatedAt: '',
					securityKeys: '[]',
					authVersion: sql`${user.authVersion} + 1`,
					passkeyHistory: sql`CASE WHEN ${user.securityKeys} NOT IN ('', '[]') THEN 1 ELSE ${user.passkeyHistory} END`
				}).run();
				console.log(JSON.stringify({ auditEvent: 'GLOBAL_TOTP_DISABLED_ALL_USERS_PURGED', timestamp: new Date().toISOString() }));
			}
			await c.env.kv.put('setting_totp_status', totpVal);
		}

		if (params.publicProfile !== undefined) {
			params.publicProfile = Number(params.publicProfile) === 1 ? 1 : 0;
		}

		if (params.userTgForward !== undefined) {
			params.userTgForward = Number(params.userTgForward) === 1 ? 1 : 0;
		}

		if (params.userEmailForward !== undefined) {
			params.userEmailForward = Number(params.userEmailForward) === 1 ? 1 : 0;
		}

		if (params.userApiSupport !== undefined) {
			params.userApiSupport = Number(params.userApiSupport) === 1 ? 1 : 0;
		}

		if (params.userByoStorage !== undefined) {
			params.userByoStorage = Number(params.userByoStorage) === 1 ? 1 : 0;
		}

		if (params.defaultStorageQuotaMb !== undefined) {
			params.defaultStorageQuotaMb = Number(params.defaultStorageQuotaMb) >= 0 ? Number(params.defaultStorageQuotaMb) : 500;
		}

		if (params.externalDbEnabled !== undefined) {
			params.externalDbEnabled = (Number(params.externalDbEnabled) === 1 || params.externalDbEnabled === true) ? 1 : 0;
		}

		if (params.externalDbToken && params.externalDbToken.includes('******')) {
			delete params.externalDbToken;
		}

		if (params.aiApiKey && params.aiApiKey.includes('******')) {
			delete params.aiApiKey;
		}

		if (params.multiAccountEnabled !== undefined) {
			params.multiAccountEnabled = (Number(params.multiAccountEnabled) === 1 || params.multiAccountEnabled === true) ? 1 : 0;
		}

		if (params.auditLogEnabled !== undefined) {
			params.auditLogEnabled = Number(params.auditLogEnabled) === 0 ? 0 : 1;
		}
		if (params.auditMaxIpPerAccount !== undefined) {
			params.auditMaxIpPerAccount = Number(params.auditMaxIpPerAccount) > 0 ? Number(params.auditMaxIpPerAccount) : 3;
		}
		if (params.auditMaxDevicePerAccount !== undefined) {
			params.auditMaxDevicePerAccount = Number(params.auditMaxDevicePerAccount) > 0 ? Number(params.auditMaxDevicePerAccount) : 3;
		}
		if (params.auditAutoCleanOldest !== undefined) {
			params.auditAutoCleanOldest = Number(params.auditAutoCleanOldest) === 0 ? 0 : 1;
		}
		if (params.auditPrioritizeNonCriticalClean !== undefined) {
			params.auditPrioritizeNonCriticalClean = Number(params.auditPrioritizeNonCriticalClean) === 0 ? 0 : 1;
		}
		if (params.auditCriticalQuota !== undefined) {
			params.auditCriticalQuota = Number(params.auditCriticalQuota) > 0 ? Number(params.auditCriticalQuota) : 3;
		}

		const legalTextFields = ['operatorName', 'operatorCountry', 'contactEmail', 'contactAddress', 'policyVersion', 'recipientsUrl', 'retentionUrl'];
		for (const key of legalTextFields) {
			if (params[key] !== undefined) params[key] = typeof params[key] === 'string' ? params[key].trim().slice(0, key === 'contactAddress' ? 500 : 320) : '';
		}
		if (params.contactEmail !== undefined && params.contactEmail && !isValidContactEmail(params.contactEmail)) {
			throw new BizError('A valid operator contact email is required.', 400, 'legal_contact_email_invalid');
		}
		for (const key of ['termsUrl', 'privacyUrl', 'recipientsUrl', 'retentionUrl']) {
			if (params[key] !== undefined && params[key]) {
				const checked = isValidNoticeUrl(params[key], c);
				if (!checked.ok) throw new BizError(`Invalid ${key} URL.`, 400, 'legal_policy_url_invalid');
				params[key] = checked.value;
			}
		}
		if (params.contentProcessing !== undefined) {
			const normalized = normalizeContentProcessing(params.contentProcessing, c);
			const raw = typeof params.contentProcessing === 'string' ? parseExtValue(params.contentProcessing) : params.contentProcessing;
			if (raw?.publicTranslationFallbackEnabled === true) {
				throw new BizError('Public translation fallback is unavailable in this version.', 400, 'content_public_fallback_unavailable');
			}
			if (raw?.noticeUrl && !normalized.noticeUrl) {
				throw new BizError('Invalid content processing notice URL.', 400, 'content_notice_url_invalid');
			}
			if (Object.entries(normalized).some(([key, value]) => key !== 'noticeUrl' && value === true) && !normalized.noticeUrl) {
				throw new BizError('A content processing notice URL is required before enabling this feature.', 400, 'content_notice_url_required');
			}
			if ((normalized.ocrEnabled || normalized.publicTranslationFallbackEnabled) && !normalized.translationEnabled) {
				throw new BizError('Translation must be enabled before enabling OCR or public fallback.', 400, 'content_translation_required');
			}
			params.contentProcessing = normalized;
		}

		params.resendTokens = JSON.stringify(resendTokens);

		// Whitelist only valid DB columns in setting table
		const validColumns = [
			'register', 'receive', 'title', 'manyEmail', 'addEmail', 'autoRefresh',
			'addEmailVerify', 'registerVerify', 'regVerifyCount', 'addVerifyCount', 'send',
			'r2Domain', 'secretKey', 'siteKey', 'regKey', 'background',
			'tgBotToken', 'tgChatId', 'tgBotStatus', 'forwardEmail', 'forwardStatus',
			'ruleEmail', 'ruleType', 'loginOpacity', 'resendTokens', 'noticeTitle',
			'noticeContent', 'noticeType', 'noticeDuration', 'noticePosition', 'noticeOffset',
			'noticeWidth', 'notice', 'noRecipient', 'loginDomain', 'bucket',
			'region', 'endpoint', 's3AccessKey', 's3SecretKey', 'forcePathStyle',
			'customDomain', 'tgMsgFrom', 'tgMsgTo', 'tgMsgText', 'minEmailPrefix',
			'emailPrefixFilter', 'blackSubject', 'blackContent', 'blackFrom', 'aiCode',
			'aiCodeFilter', 'aiApiKey', 'aiApiUrl', 'aiModel', 'aiModels',
			'aiEnabled', 'aiDailyQuota', 'aiRateLimitRpm', 'aiMaxTokens', 'aiAdminOnly',
			'spamRetentionDays', 'noLandingNodes', 'noNewNodes',
			'authI18n', 'publicProfile', 'allMailMode',
			'welcomeSubject', 'welcomeContent', 'welcomeText', 'welcomeExpireDays',
			'welcomeAutoSend', 'welcomeLastBroadcast', 'welcomeTemplates', 'welcomeLang', 'globalEmailConfig',
			'userTgForward', 'userEmailForward', 'userApiSupport',
			'userByoStorage', 'defaultStorageQuotaMb', 'storageProvider',
			'externalDbEnabled', 'externalDbProvider', 'externalDbEndpoint',
			'externalDbToken', 'externalDbName', 'externalDbTarget',
			'attachmentPolicy', 'attachmentMaxSizeMb', 'attachmentCascadeDelete',
			'multiAccountEnabled', 'termsUrl', 'privacyUrl',
			'oauthLoginEnabled', 'oauthProviders'
		];

		const updateData = {};
		for (const key of validColumns) {
			if (params[key] !== undefined) {
				updateData[key] = params[key];
			}
		}

		if (Object.keys(updateData).length > 0) {
			await orm(c).update(settingEntity).set(updateData).run();
		}

		if (
			params.allMailMode !== undefined &&
			(!prevPrivacy.valid || !prevPrivacy.epochValid || prevPrivacy.mode !== params.allMailMode)
		) {
			await bumpAllMailPrivacyEpoch(getUserDb(c));
		}
		invalidateRequestPrivacyState(c);

		const extUpdates = [
			...Object.keys(AUDIT_EXT_DEFAULTS).filter(key => params[key] !== undefined),
			...LEGAL_EXT_KEYS.filter(key => params[key] !== undefined),
			...(params.contentProcessing !== undefined ? [CONTENT_PROCESSING_KEY] : [])
		];
		if (extUpdates.length > 0) {
			await this.ensureSettingColumns(c);
			const { getUserDb } = await import('../utils/db-accessor');
			const userDb = getUserDb(c);
			if (userDb && typeof userDb.prepare === 'function') {
				for (const key of extUpdates) {
					const value = key === CONTENT_PROCESSING_KEY
						? JSON.stringify(params.contentProcessing)
						: String(params[key] ?? '');
					await userDb.prepare(
						`INSERT INTO setting_ext (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`
					).bind(key, value).run();
				}
			}
		}

		await this.refresh(c);

		if (params.oauthLoginEnabled === 0 || disabledOAuthProviders.length > 0) {
			try {
				const oneTimeCredential = (await import('../utils/one-time-credential.js')).default;
				if (params.oauthLoginEnabled === 0) {
					await oneTimeCredential.revokeClientFlows(c);
				} else {
					for (const providerKey of disabledOAuthProviders) {
						await oneTimeCredential.revokeClientFlows(c, { provider: providerKey });
					}
				}
			} catch (_) {
				// Best-effort revocation; runtime assertProviderEnabled also blocks all disabled endpoints
			}
		}
	},

	async deleteBackground(c) {

		const { background } = await this.query(c);
		if (!background) return

		if (background.startsWith('http')) {
			await orm(c).update(settingEntity).set({ background: '' }).run();
			await this.refresh(c)
			return;
		}

		if (background) {
			await r2Service.delete(c,background)
			await orm(c).update(settingEntity).set({ background: '' }).run();
			await this.refresh(c)
		}
	},

	async setBackground(c, params) {

		let { background } = params

		await this.deleteBackground(c);

		if (background && !background.startsWith('http')) {

			const file = fileUtils.base64ToFile(background)

			const arrayBuffer = await file.arrayBuffer();
			background = constant.BACKGROUND_PREFIX + await fileUtils.getBuffHash(arrayBuffer) + fileUtils.getExtFileName(file.name);


			await r2Service.putObj(c, background, arrayBuffer, {
				contentType: file.type,
				cacheControl: `public, max-age=31536000, immutable`,
				contentDisposition: `inline; filename="${file.name}"`
			});

		}

		await orm(c).update(settingEntity).set({ background }).run();
		await this.refresh(c);
		return background;
	},


	async setBlacklist(c, params) {
		const { blackSubject, blackContent, blackFrom  } = params
		await orm(c).update(settingEntity).set({ blackSubject, blackContent, blackFrom }).run();
		await this.refresh(c);
		return this.get(c);
	},

	async sendWelcomeEmailToAll(c, params) {
		await this.ensureSettingColumns(c);
		let { welcomeSubject, welcomeContent, welcomeText, welcomeExpireDays, welcomeAutoSend, lang, welcomeTemplates } = params || {};
		const { getWelcomeTemplate } = await import('../const/welcome-template');
		const currentTpl = getWelcomeTemplate(lang || 'zh');

		if (!welcomeSubject || !welcomeSubject.trim()) {
			welcomeSubject = currentTpl.subject;
		}
		welcomeExpireDays = Number(welcomeExpireDays) >= 0 ? Number(welcomeExpireDays) : 7;
		welcomeAutoSend = welcomeAutoSend === 0 ? 0 : 1;
		const nowIso = new Date().toISOString();

		if (!welcomeText && welcomeContent) {
			const emailUtils = (await import('../utils/email-utils')).default;
			welcomeText = emailUtils.htmlToText(welcomeContent);
		}

		const savePayload = {
			welcomeSubject,
			welcomeContent: welcomeContent || '',
			welcomeText: welcomeText || '',
			welcomeExpireDays,
			welcomeAutoSend,
			welcomeLastBroadcast: nowIso,
			welcomeLang: lang || 'zh'
		};

		if (welcomeTemplates && typeof welcomeTemplates === 'object') {
			savePayload.welcomeTemplates = welcomeTemplates;
		}

		await this.set(c, savePayload);

		const user = (await import('../entity/user')).default;
		const accountService = (await import('./account-service')).default;
		const emailService = (await import('./email-service')).default;
		const { eq, and } = await import('drizzle-orm');

		const users = await orm(c).select({
			userId: user.userId,
			email: user.email,
		}).from(user).where(and(eq(user.status, 0), eq(user.isDel, 0))).all();

		let deliverCount = 0;
		for (const u of users) {
			const acc = await accountService.selectActiveForUser(c, u.userId, u.email);

			if (acc) {
				const res = await emailService.deliverWelcomeEmailToUser(c, u.userId, acc.accountId, acc.email, {
					subject: welcomeSubject,
					expireDays: welcomeExpireDays,
					content: welcomeContent,
					text: welcomeText,
					lang: lang || 'zh',
					isBroadcast: true
				});
				if (res) deliverCount++;
			}
		}

		return { success: true, deliverCount, totalUsers: users.length };
	},

	async getGlobalEmailConfig(c) {
		const row = await orm(c).select({ config: settingEntity.globalEmailConfig }).from(settingEntity).get();
		return JSON.parse(row?.config || '{}');
	},

	async sendGlobalBroadcastEmail(c, params, actorId = 0) {
		await this.ensureSettingColumns(c);
		let {
			subject,
			content,
			text,
			targetType,
			targetRoleIds,
			expireDays,
			sendToNewUsers,
			isStarred,
			senderName,
			templates
		} = params || {};

		// Normalize multilingual templates: keep only supported langs with non-empty subject & content
		const SUPPORTED_BROADCAST_LANGS = ['zh', 'zh-Hant', 'en', 'fr', 'es', 'nl'];
		let normalizedTemplates = null;
		if (templates && typeof templates === 'object' && !Array.isArray(templates)) {
			for (const langKey of SUPPORTED_BROADCAST_LANGS) {
				const tpl = templates[langKey];
				if (tpl && typeof tpl === 'object' && tpl.subject && String(tpl.subject).trim() && tpl.content && String(tpl.content).trim()) {
					if (!normalizedTemplates) normalizedTemplates = {};
					normalizedTemplates[langKey] = {
						subject: String(tpl.subject),
						content: String(tpl.content),
						text: tpl.text ? String(tpl.text) : ''
					};
				}
			}
		}

		if (!subject || !subject.trim()) {
			throw new BizError('邮件主题不能为空 Email subject cannot be empty');
		}
		if (!content || !content.trim()) {
			throw new BizError('邮件正文不能为空 Email content cannot be empty');
		}
		if (normalizedTemplates) {
			// Any language missing from custom templates falls back to the legacy single template per recipient language
			const missing = SUPPORTED_BROADCAST_LANGS.filter(l => !normalizedTemplates[l]);
			if (missing.length > 0) {
				console.warn('sendGlobalBroadcastEmail: multilingual templates missing for langs, fallback to base template:', missing.join(', '));
			}
		}

		targetType = targetType === 'roles' ? 'roles' : 'all';
		if (!Array.isArray(targetRoleIds)) {
			targetRoleIds = targetRoleIds ? [Number(targetRoleIds)] : [];
		} else {
			targetRoleIds = targetRoleIds.map(Number).filter(n => !isNaN(n));
		}

		expireDays = Number(expireDays) >= 0 ? Number(expireDays) : 0;
		sendToNewUsers = Number(sendToNewUsers) === 1 ? 1 : 0;
		isStarred = isStarred === 0 ? 0 : 1;
		targetRoleIds = [...new Set(targetRoleIds)].sort((a,b) => a-b);

		if (!text && content) {
			const emailUtils = (await import('../utils/email-utils')).default;
			text = emailUtils.htmlToText(content);
		}

		const config = {
			lang: params?.lang || '',
			subject,
			content,
			text: text || '',
			templates: normalizedTemplates || null,
			targetType,
			targetRoleIds,
			expireDays,
			sendToNewUsers,
			isStarred,
			senderName: senderName || null
		};
		const { op, fresh } = await startBroadcast(c, actorId, params?.operationId, config);
		if (fresh) await this.refresh(c);
		const accountService = (await import('./account-service')).default;
		const emailService = (await import('./email-service')).default;
		const progress = await advanceBroadcast(c, op, async (id, current) => {
			const mailbox = await accountService.selectActiveForUser(c, id, current.email);
			if (mailbox) await emailService.deliverGlobalEmailToUser(c, id, mailbox.accountId, mailbox.email, current.config, false);
		});
		return { ...progress, targetType, targetRoleIds, sendToNewUsers, broadcastId: op.broadcast_id };
	},

	async websiteConfig(c) {

		const cachedSetting = await this.get(c, true);
		const authoritative = await readAuthoritativeLegalSettings(c, cachedSetting);
		const settingRow = authoritative.settings;
		const registrationReadiness = getRegistrationReadiness(settingRow, c);
		const token = await userContext.getToken(c);

		return {
			register: settingRow.register,
			title: settingRow.title,
			manyEmail: settingRow.manyEmail,
			addEmail: settingRow.addEmail,
			autoRefresh: settingRow.autoRefresh,
			addEmailVerify: settingRow.addEmailVerify,
			registerVerify: settingRow.registerVerify,
			send: settingRow.send,
			r2Domain: settingRow.r2Domain,
			siteKey: settingRow.siteKey,
			background: settingRow.background,
			loginOpacity: settingRow.loginOpacity,
			domainList: settingRow.loginDomain === 1 && !token ? [] : settingRow.domainList,
			regKey: settingRow.regKey,
			regVerifyOpen: settingRow.regVerifyOpen,
			addVerifyOpen: settingRow.addVerifyOpen,
			noticeTitle: settingRow.noticeTitle,
			noticeContent: settingRow.noticeContent,
			noticeType: settingRow.noticeType,
			noticeDuration: settingRow.noticeDuration,
			noticePosition: settingRow.noticePosition,
			noticeWidth: settingRow.noticeWidth,
			noticeOffset: settingRow.noticeOffset,
			notice: settingRow.notice,
			loginDomain: settingRow.loginDomain,
			linuxdoClientId: settingRow.linuxdoClientId,
			linuxdoCallbackUrl: settingRow.linuxdoCallbackUrl,
			linuxdoSwitch: settingRow.linuxdoSwitch,
			minEmailPrefix: settingRow.minEmailPrefix,
			projectLink: settingRow.projectLink,
			noLandingNodes: settingRow.noLandingNodes,
			noNewNodes: settingRow.noNewNodes,
			authI18n: settingRow.authI18n || {},
			publicProfile: settingRow.publicProfile ?? 0,
			allMailMode: settingRow.allMailMode ?? 0,
			totp: settingRow.totp ?? 1,
			forceTotp: settingRow.forceTotp ?? 0,
			forwardStatus: settingRow.forwardStatus ?? 1,
			userTgForward: settingRow.userTgForward ?? 1,
			userEmailForward: personalForwardingAvailable(c.env) ? (settingRow.userEmailForward ?? 1) : 0,
			...personalTokenPolicy(c.env, settingRow),
			aiEnabled: settingRow.aiEnabled ?? 1,
			aiModel: settingRow.aiModel || '',
			aiModels: settingRow.aiModels || settingRow.aiModel || '',
			blogUrl: (c.env.BLOG_BASE_URL || settingRow.blogUrl || 'https://blog.epocanvas.com').replace(/\/+$/, ''),
			docsUrl: (c.env.DOCS_URL || settingRow.docsUrl || 'https://docs.epocanvas.com/epomail').replace(/\/+$/, ''),
			supportUrl: (c.env.SUPPORT_URL || settingRow.supportUrl || 'https://blog.epocanvas.com/support').replace(/\/+$/, ''),
			telegramLink: (c.env.TELEGRAM_LINK || settingRow.telegramLink || 'https://t.me/epomail').replace(/\/+$/, ''),
			githubLink: (c.env.GITHUB_LINK || settingRow.githubLink || 'https://github.com/shijianus/epomail').replace(/\/+$/, ''),
				multiAccountEnabled: settingRow.multiAccountEnabled ?? 0,
				termsUrl: settingRow.termsUrl || '',
				privacyUrl: settingRow.privacyUrl || '',
				legalNotice: (() => {
					const readiness = getRegistrationReadiness(settingRow, c);
					return {
						operatorName: readiness.notice.operatorName,
						operatorCountry: readiness.notice.operatorCountry,
						contactEmail: readiness.notice.contactEmail,
						contactAddress: readiness.notice.contactAddress,
						termsVersion: readiness.notice.termsVersion,
						termsUrl: readiness.notice.termsUrl,
						privacyUrl: readiness.notice.privacyUrl,
						recipientsUrl: readiness.notice.recipientsUrl,
						retentionUrl: readiness.notice.retentionUrl
					};
				})(),
				registrationReadiness: { ready: registrationReadiness.ready, missing: registrationReadiness.missing },
				contentProcessing: normalizeContentProcessing(settingRow.contentProcessing, c),
				oauthLoginEnabled: settingRow.oauthLoginEnabled ?? 0,
			oauthProviders: (() => {
				if (Number(settingRow.oauthLoginEnabled) !== 1) {
					return {};
				}
				let p = settingRow.oauthProviders;
				if (typeof p === 'string') {
					try { p = JSON.parse(p); } catch (_) { p = {}; }
				} else if (!p || typeof p !== 'object') {
					p = {};
				}
				const sanitized = {};
				const envName = String(c?.env?.ENVIRONMENT || '').toLowerCase();
				const productionLike = ['staging', 'production', 'prod'].includes(envName);
				for (const [k, v] of Object.entries(p)) {
					if (v && typeof v === 'object') {
						const isEnabled = v.enabled === 1 || v.enabled === true;
						if (!isEnabled) continue;
						const hasClientId = Boolean(v.clientId && typeof v.clientId === 'string' && v.clientId.trim() !== '');
						const hasClientSecret = Boolean(v.clientSecret && typeof v.clientSecret === 'string' && v.clientSecret.trim() !== '');
						const unmigratedSecret = productionLike && hasClientSecret && !String(v.clientSecret).startsWith('v1:');
						const isConfigured = (hasClientId && hasClientSecret && !unmigratedSecret) ? 1 : 0;
						sanitized[k] = {
							enabled: 1,
							configured: isConfigured,
							clientId: v.clientId || '',
							name: v.name || '',
							tenant: v.tenant || ''
						};
					}
				}
				return sanitized;
			})()
		};
	},

};

export default settingService;
