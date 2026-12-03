import { getUserDb } from './db-accessor.js';

export const PRIVACY_EPOCH_EXT_KEY = 'allMailPrivacyEpoch';
const PRIVACY_STATE_REQ_KEY = '__epomail_authoritative_privacy_state__';

export function invalidateRequestPrivacyState(c) {
	if (typeof c?.set === 'function') {
		c.set(PRIVACY_STATE_REQ_KEY, null);
	}
}

/**
 * Strictly parse allMailMode from D1 or configuration.
 * Only explicit values 0, 1, 2 (integer or canonical trimmed digit string) are valid.
 * Undefined, null, empty strings, booleans, floats, and out-of-range values return null (fail-closed).
 */
export function parseAllMailMode(value) {
	if (typeof value === 'number') {
		return Number.isInteger(value) && (value === 0 || value === 1 || value === 2) ? value : null;
	}
	if (typeof value === 'string') {
		const trimmed = value.trim();
		if (trimmed === '0') return 0;
		if (trimmed === '1') return 1;
		if (trimmed === '2') return 2;
		return null;
	}
	return null;
}

/**
 * Strictly parse the non-negative integer allMailPrivacyEpoch counter.
 */
export function parsePrivacyEpoch(value) {
	if (typeof value === 'number') {
		return Number.isSafeInteger(value) && value >= 0 ? value : null;
	}
	if (typeof value === 'string') {
		const trimmed = value.trim();
		if (!/^\d+$/.test(trimmed)) return null;
		const parsed = Number(trimmed);
		return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
	}
	return null;
}

function getAuthoritativeUserReader(c) {
	const userDb = getUserDb(c);
	if (!userDb || typeof userDb.prepare !== 'function') return null;
	if (typeof userDb.withSession === 'function') {
		return userDb.withSession('first-primary');
	}
	return userDb;
}

/**
 * Read the authoritative privacy policy directly from D1 USER_DB (bypassing KV cache).
 * Fails closed (`valid: false`) if the database is unreadable, setting row is missing,
 * all_mail_mode is invalid, or allMailPrivacyEpoch is invalid.
 */
export async function readAuthoritativePrivacyState(c, { bypassRequestCache = false } = {}) {
	if (!bypassRequestCache && typeof c?.get === 'function') {
		const cached = c.get(PRIVACY_STATE_REQ_KEY);
		if (cached && typeof cached === 'object') {
			return cached;
		}
	}
	const reader = getAuthoritativeUserReader(c);
	if (!reader) {
		return { valid: false, epochValid: false, mode: null, privacyEpoch: null, reason: 'missing_user_db' };
	}
	try {
		const row = await reader.prepare(`
			SELECT
				(SELECT all_mail_mode FROM setting LIMIT 1) AS allMailMode,
				(SELECT value FROM setting_ext WHERE key = ? LIMIT 1) AS privacyEpoch,
				(SELECT COUNT(*) FROM setting) AS settingCount
		`).bind(PRIVACY_EPOCH_EXT_KEY).first();

		if (!row || Number(row.settingCount || 0) < 1) {
			const res = { valid: false, epochValid: false, mode: null, privacyEpoch: null, reason: 'missing_setting_row' };
			if (typeof c?.set === 'function') c.set(PRIVACY_STATE_REQ_KEY, res);
			return res;
		}

		const mode = parseAllMailMode(row.allMailMode);
		if (mode === null) {
			const res = { valid: false, epochValid: false, mode: null, privacyEpoch: null, reason: 'invalid_all_mail_mode' };
			if (typeof c?.set === 'function') c.set(PRIVACY_STATE_REQ_KEY, res);
			return res;
		}

		const privacyEpoch = parsePrivacyEpoch(row.privacyEpoch);
		const res = {
			valid: true,
			epochValid: privacyEpoch !== null,
			mode,
			privacyEpoch,
			reason: privacyEpoch === null ? 'invalid_or_missing_privacy_epoch' : null
		};
		if (typeof c?.set === 'function') c.set(PRIVACY_STATE_REQ_KEY, res);
		return res;
	} catch (error) {
		return { valid: false, epochValid: false, mode: null, privacyEpoch: null, reason: 'd1_read_error', error };
	}
}

/**
 * For services that may run in lightweight unit-test mocks without a D1 `setting` table
 * (e.g. mocked `settingService.query`), prefer authoritative D1 whenever `setting` exists,
 * falling back to strict parsing of the provided setting snapshot only if D1 has no `setting` table.
 * Any missing/invalid mode or D1 error still fails closed (`null`).
 */
export async function resolvePrivacyModePreferAuthoritative(c, fallbackSetting = null) {
	const reader = getAuthoritativeUserReader(c);
	if (reader) {
		try {
			const row = await reader.prepare(`SELECT all_mail_mode AS allMailMode FROM setting LIMIT 1`).first();
			if (!row) return null;
			return parseAllMailMode(row.allMailMode);
		} catch (error) {
			const msg = String(error?.message || error || '');
			if (!msg.includes('no such table')) {
				return null;
			}
		}
	}
	return parseAllMailMode(fallbackSetting?.allMailMode);
}

/**
 * Monotonically bump allMailPrivacyEpoch in D1 USER_DB whenever allMailMode transitions,
 * ensuring older Mode 1 / Mode 0 admin object capabilities never resurrect after 1 -> 2 -> 1.
 */
export async function bumpAllMailPrivacyEpoch(userDb) {
	if (!userDb || typeof userDb.prepare !== 'function') return null;
	await userDb.prepare(`
		CREATE TABLE IF NOT EXISTS setting_ext (
			key TEXT PRIMARY KEY,
			value TEXT NOT NULL
		)
	`).run();
	await userDb.prepare(`
		INSERT INTO setting_ext (key, value) VALUES (?, '1')
		ON CONFLICT(key) DO UPDATE SET value = CAST(
			CASE
				WHEN length(trim(setting_ext.value)) > 0 AND trim(setting_ext.value) NOT GLOB '*[^0-9]*'
					THEN CAST(trim(setting_ext.value) AS INTEGER) + 1
				ELSE CAST(strftime('%s', 'now') AS INTEGER)
			END
		AS TEXT)
	`).bind(PRIVACY_EPOCH_EXT_KEY).run();
	const row = await userDb.prepare(`SELECT value FROM setting_ext WHERE key = ? LIMIT 1`).bind(PRIVACY_EPOCH_EXT_KEY).first();
	return parsePrivacyEpoch(row?.value);
}

export default {
	PRIVACY_EPOCH_EXT_KEY,
	parseAllMailMode,
	parsePrivacyEpoch,
	invalidateRequestPrivacyState,
	readAuthoritativePrivacyState,
	resolvePrivacyModePreferAuthoritative,
	bumpAllMailPrivacyEpoch
};
