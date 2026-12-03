import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { env, SELF } from 'cloudflare:test';
import jwtUtils from '../src/utils/jwt-utils.js';
import attService from '../src/service/att-service.js';
import emailService from '../src/service/email-service.js';
import settingService from '../src/service/setting-service.js';
import { buildSignedObjectUrl, verifyObjectAccess } from '../src/utils/object-token.js';
import { persistSessionRecord } from '../src/utils/session-auth-store.js';
import { authorizeTelegramRead } from '../src/service/telegram-share-service.js';
import emailCryptoUtils from '../src/utils/email-crypto-utils.js';
import { readAuthoritativePrivacyState } from '../src/utils/privacy-mode.js';

function makeContext(overrides = {}) {
	return {
		env,
		get(key) {
			return overrides[key];
		},
		set(key, value) {
			overrides[key] = value;
		}
	};
}

describe('S1 AUTH-PRIVACY-FINAL reproduction & closure', () => {
	const createdKeys = new Set();

	beforeAll(async () => {
		await env.db.batch([
			env.db.prepare(`CREATE TABLE IF NOT EXISTS role (
				role_id INTEGER PRIMARY KEY AUTOINCREMENT,
				name TEXT NOT NULL DEFAULT 'user',
				key TEXT NOT NULL DEFAULT 'user',
				description TEXT DEFAULT '',
				ban_email TEXT NOT NULL DEFAULT '',
				ban_email_type INTEGER NOT NULL DEFAULT 0,
				avail_domain TEXT DEFAULT '',
				sort INTEGER DEFAULT 0,
				is_default INTEGER DEFAULT 0,
				create_time TEXT DEFAULT CURRENT_TIMESTAMP,
				user_id INTEGER,
				send_count INTEGER,
				send_type TEXT DEFAULT 'count',
				account_count INTEGER,
				storage_quota_mb INTEGER DEFAULT 500,
				allow_attachment INTEGER DEFAULT 1,
				role_code TEXT DEFAULT 'custom',
				tag_text TEXT DEFAULT '',
				tag_color TEXT DEFAULT '',
				ai_models TEXT DEFAULT ''
			)`),
			env.db.prepare(`CREATE TABLE IF NOT EXISTS user (
				user_id INTEGER PRIMARY KEY AUTOINCREMENT,
				email TEXT NOT NULL,
				type INTEGER NOT NULL DEFAULT 1,
				password TEXT NOT NULL DEFAULT 'x',
				salt TEXT NOT NULL DEFAULT 'x',
				status INTEGER NOT NULL DEFAULT 0,
				is_del INTEGER NOT NULL DEFAULT 0,
				auth_version INTEGER NOT NULL DEFAULT 0,
				byo_storage_enabled INTEGER NOT NULL DEFAULT 0,
				byo_storage_config TEXT NOT NULL DEFAULT '{}',
				storage_quota_mb INTEGER NOT NULL DEFAULT 500,
				custom_labels TEXT NOT NULL DEFAULT '[]'
			)`),
			env.db.prepare(`CREATE TABLE IF NOT EXISTS setting (
				register INTEGER NOT NULL DEFAULT 0,
				receive INTEGER NOT NULL DEFAULT 0,
				title TEXT NOT NULL DEFAULT 'EpoMail',
				many_email INTEGER NOT NULL DEFAULT 0,
				add_email INTEGER NOT NULL DEFAULT 0,
				auto_refresh INTEGER NOT NULL DEFAULT 0,
				add_email_verify INTEGER NOT NULL DEFAULT 1,
				register_verify INTEGER NOT NULL DEFAULT 1,
				reg_verify_count INTEGER NOT NULL DEFAULT 1,
				add_verify_count INTEGER NOT NULL DEFAULT 1,
				send INTEGER NOT NULL DEFAULT 1,
				r2_domain TEXT DEFAULT '',
				tg_bot_token TEXT NOT NULL DEFAULT '',
				tg_chat_id TEXT NOT NULL DEFAULT '',
				tg_bot_status INTEGER NOT NULL DEFAULT 1,
				forward_email TEXT NOT NULL DEFAULT '',
				forward_status INTEGER NOT NULL DEFAULT 1,
				rule_email TEXT NOT NULL DEFAULT '',
				rule_type INTEGER NOT NULL DEFAULT 0,
				resend_tokens TEXT NOT NULL DEFAULT '{}',
				all_mail_mode INTEGER NOT NULL DEFAULT 0,
				user_tg_forward INTEGER NOT NULL DEFAULT 1,
				user_email_forward INTEGER NOT NULL DEFAULT 1,
				user_api_support INTEGER NOT NULL DEFAULT 1,
				user_byo_storage INTEGER NOT NULL DEFAULT 1,
				default_storage_quota_mb INTEGER NOT NULL DEFAULT 500,
				storage_provider TEXT NOT NULL DEFAULT 'auto',
				bucket TEXT NOT NULL DEFAULT '',
				region TEXT NOT NULL DEFAULT '',
				endpoint TEXT NOT NULL DEFAULT '',
				s3_access_key TEXT NOT NULL DEFAULT '',
				s3_secret_key TEXT NOT NULL DEFAULT '',
				force_path_style INTEGER NOT NULL DEFAULT 1,
				custom_domain TEXT NOT NULL DEFAULT '',
				attachment_policy INTEGER NOT NULL DEFAULT 0,
				attachment_max_size_mb INTEGER NOT NULL DEFAULT 25,
				attachment_cascade_delete INTEGER NOT NULL DEFAULT 1
			)`),
			env.db.prepare(`CREATE TABLE IF NOT EXISTS setting_ext (
				key TEXT PRIMARY KEY,
				value TEXT NOT NULL
			)`),
			env.db.prepare(`CREATE TABLE IF NOT EXISTS email (
				email_id INTEGER PRIMARY KEY AUTOINCREMENT,
				send_email TEXT DEFAULT '',
				name TEXT DEFAULT '',
				account_id INTEGER NOT NULL DEFAULT 0,
				user_id INTEGER NOT NULL DEFAULT 0,
				subject TEXT DEFAULT '',
				code TEXT NOT NULL DEFAULT '',
				text TEXT DEFAULT '',
				content TEXT DEFAULT '',
				cc TEXT DEFAULT '[]',
				bcc TEXT DEFAULT '[]',
				recipient TEXT DEFAULT '[]',
				to_email TEXT NOT NULL DEFAULT '',
				to_name TEXT NOT NULL DEFAULT '',
				in_reply_to TEXT DEFAULT '',
				relation TEXT DEFAULT '',
				message_id TEXT DEFAULT '',
				type INTEGER NOT NULL DEFAULT 0,
				status INTEGER NOT NULL DEFAULT 0,
				resend_email_id TEXT DEFAULT '',
				message TEXT DEFAULT '',
				unread INTEGER NOT NULL DEFAULT 0,
				create_time TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
				is_del INTEGER NOT NULL DEFAULT 0,
				is_spam INTEGER NOT NULL DEFAULT 0,
				snoozed_time TEXT,
				snoozed_end_time TEXT,
				labels TEXT NOT NULL DEFAULT '[]',
				trashed_at TEXT,
				spam_at TEXT,
				receive_claim_key TEXT,
				outbound_task_id TEXT,
				is_official INTEGER NOT NULL DEFAULT 0
			)`),
			env.db.prepare(`CREATE TABLE IF NOT EXISTS attachments (
				att_id INTEGER PRIMARY KEY AUTOINCREMENT,
				user_id INTEGER NOT NULL,
				email_id INTEGER NOT NULL,
				account_id INTEGER NOT NULL,
				key TEXT NOT NULL,
				filename TEXT,
				mime_type TEXT,
				size INTEGER,
				status TEXT NOT NULL DEFAULT '0',
				type INTEGER NOT NULL DEFAULT 0,
				disposition TEXT,
				related TEXT,
				content_id TEXT,
				encoding TEXT,
				create_time TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
			)`),
			env.db.prepare(`CREATE TABLE IF NOT EXISTS user_session (
				seq INTEGER PRIMARY KEY AUTOINCREMENT,
				user_id INTEGER NOT NULL,
				token TEXT NOT NULL,
				token_hash TEXT,
				payload TEXT NOT NULL,
				expires_at INTEGER NOT NULL DEFAULT 0,
				created_at TEXT DEFAULT CURRENT_TIMESTAMP
			)`),
			env.db.prepare(`CREATE TABLE IF NOT EXISTS session_revocation (
				token_hash TEXT PRIMARY KEY,
				user_id INTEGER NOT NULL,
				expires_at INTEGER NOT NULL DEFAULT 0,
				revoked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
			)`)
		]);
		await env.db.prepare(`INSERT OR REPLACE INTO role (role_id, name, key, role_code, allow_attachment) VALUES (1, 'admin', 'admin', 'admin', 1)`).run();
		await env.db.prepare(`INSERT OR REPLACE INTO role (role_id, name, key, role_code, allow_attachment, is_default) VALUES (2, 'user', 'user', 'custom', 1, 1)`).run();
	});

	afterEach(async () => {
		vi.restoreAllMocks();
		await env.db.batch([
			env.db.prepare('DELETE FROM attachments WHERE email_id >= 9000'),
			env.db.prepare('DELETE FROM email WHERE email_id >= 9000'),
			env.db.prepare('DELETE FROM user_session WHERE user_id IN (91, 92, 93)'),
			env.db.prepare('DELETE FROM session_revocation WHERE user_id IN (91, 92, 93)'),
			env.db.prepare('DELETE FROM user WHERE user_id IN (91, 92, 93)'),
			env.db.prepare('DELETE FROM setting'),
			env.db.prepare('DELETE FROM setting_ext')
		]);
		await env.kv.delete('setting:');
		await env.kv.delete('auth-uid:91');
		await env.kv.delete('auth-uid:92');
		for (const key of createdKeys) {
			await env.kv.delete(key);
		}
		createdKeys.clear();
	});

	async function seedStandardFixtures(mode = 1) {
		await env.db.prepare('DELETE FROM setting').run();
		await env.db.prepare('INSERT INTO setting (all_mail_mode, tg_bot_status) VALUES (?, 1)').bind(mode).run();
		await env.db.prepare(`INSERT OR REPLACE INTO setting_ext (key, value) VALUES ('allMailPrivacyEpoch', '0')`).run();
		await env.kv.put('setting:', JSON.stringify({ allMailMode: mode }));

		await env.db.prepare(`INSERT OR REPLACE INTO user (user_id, email, type, status, is_del, auth_version) VALUES (91, 'admin@example.com', 1, 0, 0, 2)`).run();
		await env.db.prepare(`INSERT OR REPLACE INTO user (user_id, email, type, status, is_del, auth_version) VALUES (92, 'victim@example.com', 2, 0, 0, 1)`).run();

		const privKey = 'attachments/s1-repro-private.pdf';
		const complainedKey = 'attachments/s1-repro-complained.pdf';
		const nooneKey = 'attachments/s1-repro-noone.pdf';
		const savingKey = 'attachments/s1-repro-saving.pdf';
		for (const k of [privKey, complainedKey, nooneKey, savingKey]) {
			createdKeys.add(k);
			await env.kv.put(k, `bytes:${k}`);
		}

		await env.db.batch([
			env.db.prepare(`INSERT OR REPLACE INTO email (email_id, user_id, account_id, subject, type, status, is_spam, is_del) VALUES (9001, 92, 920, 'victim-private', 0, 0, 0, 0)`),
			env.db.prepare(`INSERT OR REPLACE INTO email (email_id, user_id, account_id, subject, type, status, is_spam, is_del) VALUES (9002, 92, 920, 'victim-complained', 1, 4, 0, 0)`),
			env.db.prepare(`INSERT OR REPLACE INTO email (email_id, user_id, account_id, subject, type, status, is_spam, is_del) VALUES (9003, 0, 0, 'unassigned-noone', 0, 7, 0, 0)`),
			env.db.prepare(`INSERT OR REPLACE INTO email (email_id, user_id, account_id, subject, type, status, is_spam, is_del) VALUES (9004, 92, 920, 'victim-saving', 0, 6, 0, 0)`),
			env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (92, 9001, 920, ?, 'private.pdf', 10, 0)`).bind(privKey),
			env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (92, 9002, 920, ?, 'complained.pdf', 10, 0)`).bind(complainedKey),
			env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (0, 9003, 0, ?, 'noone.pdf', 10, 0)`).bind(nooneKey),
			env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (92, 9004, 920, ?, 'saving.pdf', 10, 0)`).bind(savingKey)
		]);

		return { privKey, complainedKey, nooneKey, savingKey };
	}

	it('Repro 1: missing/invalid allMailMode must fail closed instead of granting Mode 1 full access', async () => {
		const { privKey } = await seedStandardFixtures(0);
		const c = makeContext();

		for (const badRow of [{}, { allMailMode: null }, { allMailMode: '' }, { allMailMode: 'bad' }, { allMailMode: 3 }]) {
			await env.db.prepare('DELETE FROM setting').run();
			if (Object.prototype.hasOwnProperty.call(badRow, 'allMailMode')) {
				await env.db.prepare('INSERT INTO setting (all_mail_mode) VALUES (?)').bind(badRow.allMailMode).run().catch(async () => {
					await env.db.prepare('DELETE FROM setting').run();
				});
			}
			await env.kv.put('setting:', JSON.stringify(badRow));

			expect((await attService.findAdminAllowedKeyOwners(c, [privKey])).size).toBe(0);
			expect(await attService.isAdminAllowedAttachmentRead(c, privKey, 92)).toBe(false);
			expect((await emailService.allList(c, {})).list).toEqual([]);
			expect(await emailService.allEmailLatest(c, { emailId: 0 })).toEqual([]);
		}
	});

	it('Repro 2: Mode 0 must not confuse status=4 (COMPLAINED) with status=7 (NOONE), and must exclude SAVING (status=6)', async () => {
		const { complainedKey, nooneKey, savingKey } = await seedStandardFixtures(0);
		const c = makeContext();

		const owners = await attService.findAdminAllowedKeyOwners(c, [complainedKey, nooneKey, savingKey]);
		expect(owners.has(complainedKey)).toBe(false);
		expect(owners.has(savingKey)).toBe(false);
		expect(owners.get(nooneKey)).toBe(0);
		expect(await attService.isAdminAllowedAttachmentRead(c, complainedKey, 92)).toBe(false);
		expect(await attService.isAdminAllowedAttachmentRead(c, savingKey, 92)).toBe(false);
		expect(await attService.isAdminAllowedAttachmentRead(c, nooneKey, 0)).toBe(true);

		const allRes = await emailService.allList(c, { size: 20 });
		const subjects = allRes.list.map(row => row.subject);
		expect(subjects).not.toContain('victim-complained');
		expect(subjects).not.toContain('victim-saving');
		expect(subjects).toContain('unassigned-noone');
	});

	it('Repro 3: stale KV allMailMode=1 must not override authoritative D1 Mode 2 or Mode 0', async () => {
		const { privKey } = await seedStandardFixtures(2);
		await env.kv.put('setting:', JSON.stringify({ allMailMode: 1 }));
		const c = makeContext();

		expect((await attService.findAdminAllowedKeyOwners(c, [privKey])).size).toBe(0);
		expect(await attService.isAdminAllowedAttachmentRead(c, privKey, 92)).toBe(false);
		expect((await emailService.allList(c, { size: 20 })).list).toEqual([]);
		expect(await emailService.allEmailLatest(c, { emailId: 0 })).toEqual([]);
	});

	it('Repro 4: single-session logout must revoke that admin session attachment capability while another session stays valid', async () => {
		const { privKey } = await seedStandardFixtures(1);
		const c = makeContext();
		const adminUser = { userId: 91, email: 'admin@example.com', type: 1, status: 0, isDel: 0, authVersion: 2 };
		await persistSessionRecord(c, 91, { user: adminUser }, 'sess-a');
		await persistSessionRecord(c, 91, { user: adminUser }, 'sess-b');
		const jwtA = await jwtUtils.generateToken(c, { userId: 91, token: 'sess-a', authVersion: 2 }, 3600);
		const jwtB = await jwtUtils.generateToken(c, { userId: 91, token: 'sess-b', authVersion: 2 }, 3600);

		const signA = await SELF.fetch(`https://example.com/api/oss-url/${privKey}`, { headers: { Authorization: jwtA } });
		expect(signA.status).toBe(200);
		const signedUrlA = new URL((await signA.json()).data.url, 'https://example.com');
		expect((await SELF.fetch(signedUrlA.toString())).status).toBe(200);

		// Logout ONLY session A (auth_version stays 2; session B stays active)
		const logoutRes = await SELF.fetch('https://example.com/api/logout', { method: 'DELETE', headers: { Authorization: jwtA } });
		expect(logoutRes.status).toBe(200);

		expect((await SELF.fetch(signedUrlA.toString())).status).toBe(404);
		const signB = await SELF.fetch(`https://example.com/api/oss-url/${privKey}`, { headers: { Authorization: jwtB } });
		expect(signB.status).toBe(200);
		const signedUrlB = new URL((await signB.json()).data.url, 'https://example.com');
		expect((await SELF.fetch(signedUrlB.toString())).status).toBe(200);
	});

	it('Repro 5: allMailMode 1 -> 2 -> 1 must not resurrect previously minted Mode 1 admin attachment URLs', async () => {
		const { privKey } = await seedStandardFixtures(1);
		const c = makeContext();
		const adminUser = { userId: 91, email: 'admin@example.com', type: 1, status: 0, isDel: 0, authVersion: 2 };
		await persistSessionRecord(c, 91, { user: adminUser }, 'sess-epoch');
		const jwtAdmin = await jwtUtils.generateToken(c, { userId: 91, token: 'sess-epoch', authVersion: 2 }, 3600);

		const signRes = await SELF.fetch(`https://example.com/api/oss-url/${privKey}`, { headers: { Authorization: jwtAdmin } });
		expect(signRes.status).toBe(200);
		const oldUrl = new URL((await signRes.json()).data.url, 'https://example.com');
		expect((await SELF.fetch(oldUrl.toString())).status).toBe(200);

		await settingService.set(c, { allMailMode: 2 });
		expect((await SELF.fetch(oldUrl.toString())).status).toBe(404);

		await settingService.set(c, { allMailMode: 1 });
		expect((await SELF.fetch(oldUrl.toString())).status).toBe(404);

		const freshSign = await SELF.fetch(`https://example.com/api/oss-url/${privKey}`, { headers: { Authorization: jwtAdmin } });
		expect(freshSign.status).toBe(200);
		const freshUrl = new URL((await freshSign.json()).data.url, 'https://example.com');
		expect((await SELF.fetch(freshUrl.toString())).status).toBe(200);
	});

	it('Repro 6: retires legacy v=2 object capabilities and accepts v=3 only', async () => {
		const { privKey } = await seedStandardFixtures(1);
		const expires = Math.floor(Date.now() / 1000) + 120;
		const encoder = new TextEncoder();
		const key = await crypto.subtle.importKey('raw', encoder.encode(env.jwt_secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
		const sigBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(`epomail-object-v2\n${privKey}\n${expires}\n92`));
		const sig = btoa(String.fromCharCode(...new Uint8Array(sigBuf))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
		const legacyV2 = new URL(`https://example.com/oss/${privKey}?v=2&exp=${expires}&uid=92&sig=${sig}`);

		expect(await verifyObjectAccess({ env }, privKey, legacyV2)).toBeNull();
		expect((await SELF.fetch(legacyV2.toString())).status).toBe(404);

		const freshV3 = new URL(await buildSignedObjectUrl({ env }, privKey, { userId: 92, ttlSeconds: 120 }), 'https://example.com');
		expect(freshV3.searchParams.get('v')).toBe('3');
		expect(await verifyObjectAccess({ env }, privKey, freshV3)).toMatchObject({ userId: 92 });
		expect((await SELF.fetch(freshV3.toString())).status).toBe(200);
	});

	it('covers full Mode 0/1/2 matrix: shared keys, JOIN mismatch, restored/deleted/banned mail, D1 fail-closed, personal admin mail, and URL secret isolation', async () => {
		const { privKey, nooneKey } = await seedStandardFixtures(0);
		const c = makeContext();
		const sharedKey = 'attachments/s1-shared-key.pdf';
		const restoredKey = 'attachments/s1-restored.pdf';
		const orphanKey = 'attachments/s1-orphan.pdf';
		const bannedInboxKey = 'attachments/s1-banned-inbox.pdf';
		const adminOwnKey = 'attachments/s1-admin-own.pdf';
		for (const k of [sharedKey, restoredKey, orphanKey, bannedInboxKey, adminOwnKey]) {
			createdKeys.add(k);
			await env.kv.put(k, `bytes:${k}`);
		}

		await env.db.prepare(`INSERT OR REPLACE INTO user (user_id, email, type, status, is_del, auth_version) VALUES (93, 'banned@example.com', 2, 1, 0, 1)`).run();
		await env.db.batch([
			// Shared key: user 92 private inbox + user 93 spam + mismatched account_id attachment
			env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (92, 9001, 920, ?, 'shared.pdf', 10, 0)`).bind(sharedKey),
			env.db.prepare(`INSERT OR REPLACE INTO email (email_id, user_id, account_id, subject, type, status, is_spam, is_del) VALUES (9005, 93, 930, 'user93-spam', 0, 0, 1, 0)`),
			env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (93, 9005, 930, ?, 'shared-spam.pdf', 10, 0)`).bind(sharedKey),
			// Trash mail initially visible in Mode 0, then restored
			env.db.prepare(`INSERT OR REPLACE INTO email (email_id, user_id, account_id, subject, type, status, is_spam, is_del) VALUES (9006, 92, 920, 'victim-trash', 0, 0, 0, 1)`),
			env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (92, 9006, 920, ?, 'trash.pdf', 10, 0)`).bind(restoredKey),
			// Permanently deleted / orphaned attachment (no email row) + mismatched account_id row
			env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (92, 999999, 920, ?, 'orphan.pdf', 10, 0)`).bind(orphanKey),
			env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (92, 9005, 999, ?, 'mismatch.pdf', 10, 0)`).bind(orphanKey),
			// Banned user's normal inbox mail (not spam/trash/NOONE)
			env.db.prepare(`INSERT OR REPLACE INTO email (email_id, user_id, account_id, subject, type, status, is_spam, is_del) VALUES (9007, 93, 930, 'banned-inbox', 0, 0, 0, 0)`),
			env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (93, 9007, 930, ?, 'banned-inbox.pdf', 10, 0)`).bind(bannedInboxKey),
			// Admin's own self-owned email attachment
			env.db.prepare(`INSERT OR REPLACE INTO email (email_id, user_id, account_id, subject, type, status, is_spam, is_del) VALUES (9008, 91, 910, 'admin-self', 0, 0, 0, 0)`),
			env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (91, 9008, 910, ?, 'admin-self.pdf', 10, 0)`).bind(adminOwnKey)
		]);

		const adminUser = { userId: 91, email: 'admin@example.com', type: 1, status: 0, isDel: 0, authVersion: 2 };
		const rawAdminSessionToken = 'raw-secret-admin-session-token';
		await persistSessionRecord(c, 91, { user: adminUser }, rawAdminSessionToken);
		const jwtAdmin = await jwtUtils.generateToken(c, { userId: 91, token: rawAdminSessionToken, authVersion: 2 }, 3600);

		// Mode 0: sharedKey binds to allowed owner 93 (spam), NEVER 92 (private inbox)
		const owners = await attService.findAdminAllowedKeyOwners(c, [privKey, nooneKey, sharedKey, restoredKey, orphanKey, bannedInboxKey]);
		expect(owners.get(sharedKey)).toBe(93);
		expect(await attService.isAdminAllowedAttachmentRead(c, sharedKey, 92)).toBe(false);
		expect(await attService.isAdminAllowedAttachmentRead(c, sharedKey, 93)).toBe(true);
		expect(owners.get(restoredKey)).toBe(92);
		expect(owners.has(orphanKey)).toBe(false);
		expect(owners.has(bannedInboxKey)).toBe(false);

		const listMode0 = await emailService.allList(c, { size: 50, subject: 'banned-inbox' });
		expect(listMode0.list).toEqual([]);

		// Mint admin URL for trashed mail, verify 200, ensure non-secret URL (no raw token/JWT leak), then restore email -> immediately 404
		const trashSignRes = await SELF.fetch(`https://example.com/api/oss-url/${restoredKey}`, { headers: { Authorization: jwtAdmin } });
		expect(trashSignRes.status).toBe(200);
		const trashUrl = new URL((await trashSignRes.json()).data.url, 'https://example.com');
		expect(trashUrl.search).not.toContain(rawAdminSessionToken);
		expect(trashUrl.search).not.toContain(jwtAdmin);
		expect((await SELF.fetch(trashUrl.toString())).status).toBe(200);

		await env.db.prepare('UPDATE email SET is_del = 0, is_spam = 0 WHERE email_id = 9006').run();
		expect((await SELF.fetch(trashUrl.toString())).status).toBe(404);

		// Admin's OWN personal attachment remains accessible even under Mode 2!
		await settingService.set(c, { allMailMode: 2 });
		const mode2Batch = await (await SELF.fetch('https://example.com/api/oss-url/batch', {
			method: 'POST',
			headers: { Authorization: jwtAdmin, 'Content-Type': 'application/json' },
			body: JSON.stringify({ keys: [privKey, nooneKey, adminOwnKey] })
		})).json();
		expect(Object.keys(mode2Batch.data.urls)).toEqual([adminOwnKey]);
		const adminSelfUrl = new URL(mode2Batch.data.urls[adminOwnKey], 'https://example.com');
		expect((await SELF.fetch(adminSelfUrl.toString())).status).toBe(200);

		// Corrupt/missing allMailPrivacyEpoch fails closed on admin cross-user signing & reading
		await env.db.prepare('UPDATE setting SET all_mail_mode = 1').run();
		await env.db.prepare(`UPDATE setting_ext SET value = 'corrupt' WHERE key = 'allMailPrivacyEpoch'`).run();
		expect((await SELF.fetch(`https://example.com/api/oss-url/${privKey}`, { headers: { Authorization: jwtAdmin } })).status).toBe(404);
		await env.db.prepare(`UPDATE setting_ext SET value = '0' WHERE key = 'allMailPrivacyEpoch'`).run();

		// D1 read error fails closed
		const brokenDb = makeContext();
		brokenDb.env = { ...env, db: { prepare: () => { throw new Error('D1 read unavailable'); } } };
		expect((await attService.findAdminAllowedKeyOwners(brokenDb, [privKey])).size).toBe(0);
		expect(await attService.isAdminAllowedAttachmentRead(brokenDb, privKey, 92)).toBe(false);
		expect((await emailService.allList(brokenDb, { size: 20 })).list).toEqual([]);
		expect(await emailService.allEmailLatest(brokenDb, { emailId: 0 })).toEqual([]);

		// System Telegram channel obeys authoritative D1 Mode 2 even when stale KV says Mode 1
		await env.db.prepare('UPDATE setting SET all_mail_mode = 2, tg_bot_status = 0').run();
		await env.kv.put('setting:', JSON.stringify({
			allMailMode: 1,
			tgBotStatus: 0,
			tgBotToken: 'stale-tg-token',
			tgChatId: 'stale-chat',
			ruleType: 0
		}));
		expect(await authorizeTelegramRead(c, 9001, 'system')).toBeNull();

		// Invalid mode fails closed in emailCryptoUtils.shouldEncryptEmail (forces encryption at rest)
		expect(emailCryptoUtils.shouldEncryptEmail(undefined, { isDel: 1, isSpam: 1, status: 7 })).toBe(true);
		expect(emailCryptoUtils.shouldEncryptEmail(null, { isDel: 1 })).toBe(true);
		expect(emailCryptoUtils.shouldEncryptEmail('', { isSpam: 1 })).toBe(true);
		expect(emailCryptoUtils.shouldEncryptEmail('invalid', { status: 7 })).toBe(true);
		expect(emailCryptoUtils.shouldEncryptEmail(0, { status: 7 })).toBe(false);
	});

	it('enforces bidirectional KV/D1 authority (KV=0/2 with D1=1), per-request D1 reuse without cross-request staleness, and unified list/latest/search/CID/attachment contract', async () => {
		const { privKey, nooneKey } = await seedStandardFixtures(1);
		const cidKey = 'attachments/s1-cid-inline.png';
		createdKeys.add(cidKey);
		await env.kv.put(cidKey, 'cid-png-bytes');
		await env.db.prepare(
			`INSERT OR REPLACE INTO email (email_id, user_id, account_id, subject, content, type, status, is_spam, is_del) VALUES (9009, 92, 920, 'victim-cid-secret', '<img src="{{domain}}attachments/s1-cid-inline.png">', 0, 0, 0, 0)`
		).run();
		await env.db.prepare(
			`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type, content_id) VALUES (92, 9009, 920, ?, 'cid.png', 13, 1, '<cid-1>')`
		).bind(cidKey).run();

		const adminUser = { userId: 91, email: 'admin@example.com', type: 1, status: 0, isDel: 0, authVersion: 2 };
		const cSetup = makeContext();
		await persistSessionRecord(cSetup, 91, { user: adminUser }, 'sess-bidir');
		const jwtAdmin = await jwtUtils.generateToken(cSetup, { userId: 91, token: 'sess-bidir', authVersion: 2 }, 3600);

		// Direction 1: KV=0 or KV=2 while authoritative D1=1 must allow Mode 1 access consistently
		for (const staleKvMode of [0, 2]) {
			await env.kv.put('setting:', JSON.stringify({ allMailMode: staleKvMode }));
			const cReq = makeContext();
			const listRes = await emailService.allList(cReq, { size: 20, subject: 'victim-cid-secret' });
			expect(listRes.list.map(r => r.emailId)).toContain(9009);
			const latestRes = await emailService.allEmailLatest(cReq, { emailId: 9008 });
			expect(latestRes.map(r => r.emailId)).toContain(9009);
			const owners = await attService.findAdminAllowedKeyOwners(cReq, [privKey, cidKey]);
			expect(owners.get(privKey)).toBe(92);
			expect(owners.get(cidKey)).toBe(92);
			expect(await attService.isAdminAllowedAttachmentRead(cReq, cidKey, 92)).toBe(true);

			const signRes = await SELF.fetch(`https://example.com/api/oss-url/${cidKey}`, { headers: { Authorization: jwtAdmin } });
			expect(signRes.status).toBe(200);
			const signedUrl = new URL((await signRes.json()).data.url, 'https://example.com');
			expect((await SELF.fetch(signedUrl.toString())).status).toBe(200);
		}

		// Unified contract across search/list/latest/CID/attachment under Mode 0 and Mode 2
		for (const restrictedMode of [0, 2]) {
			await settingService.set(makeContext(), { allMailMode: restrictedMode });
			const cCheck = makeContext();
			const searchRes = await emailService.allList(cCheck, { size: 20, subject: 'victim-cid-secret' });
			expect(searchRes.list).toEqual([]);
			const latestRes = await emailService.allEmailLatest(cCheck, { emailId: 9008 });
			expect(latestRes.map(r => r.emailId)).not.toContain(9009);
			const batchRes = await (await SELF.fetch('https://example.com/api/oss-url/batch', {
				method: 'POST',
				headers: { Authorization: jwtAdmin, 'Content-Type': 'application/json' },
				body: JSON.stringify({ keys: [cidKey, nooneKey] })
			})).json();
			expect(batchRes.data.urls[cidKey]).toBeUndefined();
			if (restrictedMode === 0) {
				expect(batchRes.data.urls[nooneKey]).toBeTruthy();
			} else {
				expect(batchRes.data.urls[nooneKey]).toBeUndefined();
			}
		}

		// Per-request memoization: repeated calls on same request context hit D1 once,
		// fresh context reads again, and settingService.set invalidates same-context cache.
		await settingService.set(makeContext(), { allMailMode: 1 });
		let policyQueryCount = 0;
		const countingDb = {
			prepare(sql) {
				const stmt = env.db.prepare(sql);
				if (String(sql).includes('all_mail_mode') && String(sql).includes('setting_ext')) {
					policyQueryCount++;
				}
				return stmt;
			}
		};
		const cMemo = makeContext();
		cMemo.env = { ...env, db: countingDb };
		const firstRead = await readAuthoritativePrivacyState(cMemo);
		const secondRead = await readAuthoritativePrivacyState(cMemo);
		expect(firstRead.mode).toBe(1);
		expect(secondRead.mode).toBe(1);
		expect(policyQueryCount).toBe(1);

		const cFresh = makeContext();
		cFresh.env = { ...env, db: countingDb };
		await readAuthoritativePrivacyState(cFresh);
		expect(policyQueryCount).toBe(2);

		await settingService.set(cMemo, { allMailMode: 2 });
		const afterSet = await readAuthoritativePrivacyState(cMemo);
		expect(afterSet.mode).toBe(2);

		// settingService.isTotpEnabled fails closed when allMailMode is missing/invalid even if KV sets setting_totp_status='0'
		await env.kv.put('setting_totp_status', '0');
		expect(await settingService.isTotpEnabled(makeContext(), { allMailMode: null })).toBe(true);
		expect(await settingService.isTotpEnabled(makeContext(), { allMailMode: undefined })).toBe(true);
		expect(await settingService.isTotpEnabled(makeContext(), { allMailMode: 'invalid' })).toBe(true);
		expect(await settingService.isTotpEnabled(makeContext(), { allMailMode: 1 })).toBe(false);
		await env.kv.delete('setting_totp_status');

		// Legacy v=1 and v=2 tokens without aid/av (both unassigned uid=0 and cross-user uid>0) are retired (404)
		const exp = Math.floor(Date.now() / 1000) + 120;
		const enc = new TextEncoder();
		const hmacKey = await crypto.subtle.importKey('raw', enc.encode(env.jwt_secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
		for (const ver of [1, 2]) {
			for (const [k, uid] of [[nooneKey, 0], [privKey, 92]]) {
				const sigBuf = await crypto.subtle.sign('HMAC', hmacKey, enc.encode(`epomail-object-v${ver}\n${k}\n${exp}\n${uid}`));
				const sig = btoa(String.fromCharCode(...new Uint8Array(sigBuf))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
				const legacyUrl = new URL(`https://example.com/oss/${k}?v=${ver}&exp=${exp}&uid=${uid}&sig=${sig}`);
				expect(await verifyObjectAccess({ env }, k, legacyUrl)).toBeNull();
				expect((await SELF.fetch(legacyUrl.toString())).status).toBe(404);
			}
		}
	});
});
