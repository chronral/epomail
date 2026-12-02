import { env, SELF } from 'cloudflare:test';
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import { parseHTML } from 'linkedom';
import jwtUtils from '../src/utils/jwt-utils.js';
import attService from '../src/service/att-service.js';
import settingService from '../src/service/setting-service.js';
import { buildSignedObjectUrl } from '../src/utils/object-token.js';

const CREATE_ATTACHMENTS = `
CREATE TABLE IF NOT EXISTS attachments (
	att_id INTEGER PRIMARY KEY AUTOINCREMENT,
	user_id INTEGER NOT NULL,
	email_id INTEGER NOT NULL,
	account_id INTEGER NOT NULL,
	key TEXT NOT NULL,
	filename TEXT,
	mime_type TEXT,
	size INTEGER,
	status TEXT DEFAULT '0' NOT NULL,
	type INTEGER DEFAULT 0 NOT NULL,
	disposition TEXT,
	related TEXT,
	content_id TEXT,
	encoding TEXT,
	create_time TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
)`;

const CREATE_USERS = `
CREATE TABLE IF NOT EXISTS user (
	user_id INTEGER PRIMARY KEY,
	email TEXT NOT NULL,
	type INTEGER NOT NULL DEFAULT 2,
	is_del INTEGER NOT NULL DEFAULT 0,
	status INTEGER NOT NULL DEFAULT 0,
	auth_version INTEGER NOT NULL DEFAULT 0,
	byo_storage_enabled INTEGER NOT NULL DEFAULT 0,
	byo_storage_config TEXT NOT NULL DEFAULT '{}'
)`;

async function seedUser(userId, email) {
	await env.db.prepare(`INSERT OR REPLACE INTO user (user_id, email, type, is_del, status)
		VALUES (?, ?, ?, 0, 0)`).bind(userId, email, userId === 1 ? 1 : 2).run();
}

async function seedAuth(userId, email, sessionToken) {
	await seedUser(userId, email);
	const token = await jwtUtils.generateToken({ env }, { userId, token: sessionToken, authVersion: 0 }, 3600);
	await env.kv.put(`auth-uid:${userId}`, JSON.stringify({
		user: { userId, email, isDel: 0, status: 0, authVersion: 0, type: userId === 1 ? 1 : 2 },
		tokens: [sessionToken],
		refreshTime: new Date().toISOString()
	}), { expirationTtl: 3600 });
	return token;
}

async function cleanup() {
	await env.db.prepare('DELETE FROM attachments').run();
	await env.db.prepare('DELETE FROM email WHERE email_id IN (10, 11, 99, 301, 302, 303, 304)').run().catch(() => {});
	await env.db.prepare('DELETE FROM user WHERE user_id IN (1, 2, 3)').run();
	await env.db.prepare('DELETE FROM setting').run().catch(() => {});
	await env.db.prepare('DELETE FROM setting_ext').run().catch(() => {});
	for (const key of ['auth-uid:1', 'auth-uid:2', 'auth-uid:3', 'setting:', 'attachments/owned-by-2.txt', 'attachments/owned-by-3.txt', 'attachments/unassigned-inbound.pdf']) {
		await env.kv.delete(key);
	}
}

async function setAuthoritativeMode(mode, epoch = null) {
	await env.db.prepare('DELETE FROM setting').run();
	await env.db.prepare('INSERT INTO setting (all_mail_mode) VALUES (?)').bind(mode).run();
	if (epoch !== null) {
		await env.db.prepare(`INSERT OR REPLACE INTO setting_ext (key, value) VALUES ('allMailPrivacyEpoch', ?)`).bind(String(epoch)).run();
	}
}

describe('Object ownership and capability signing', () => {
	beforeAll(async () => {
		await env.db.prepare(CREATE_ATTACHMENTS).run();
		await env.db.prepare(CREATE_USERS).run();
		await env.db.prepare(`CREATE TABLE IF NOT EXISTS setting (all_mail_mode INTEGER NOT NULL DEFAULT 0)`).run();
		await env.db.prepare(`CREATE TABLE IF NOT EXISTS setting_ext (key TEXT PRIMARY KEY, value TEXT NOT NULL)`).run();
		await env.db.prepare(`CREATE TABLE IF NOT EXISTS email (
			email_id INTEGER PRIMARY KEY,
			user_id INTEGER NOT NULL,
			account_id INTEGER NOT NULL,
			is_spam INTEGER NOT NULL DEFAULT 0,
			is_del INTEGER NOT NULL DEFAULT 0,
			status INTEGER NOT NULL DEFAULT 0
		)`).run();
		await env.db.prepare(`CREATE TABLE IF NOT EXISTS user_session (
			seq INTEGER PRIMARY KEY AUTOINCREMENT,
			user_id INTEGER NOT NULL,
			token TEXT NOT NULL,
			token_hash TEXT,
			payload TEXT NOT NULL DEFAULT '{}',
			expires_at INTEGER NOT NULL DEFAULT 0,
			created_at TEXT DEFAULT CURRENT_TIMESTAMP
		)`).run();
		await env.db.prepare(`CREATE TABLE IF NOT EXISTS session_revocation (
			token_hash TEXT PRIMARY KEY,
			user_id INTEGER NOT NULL,
			expires_at INTEGER NOT NULL DEFAULT 0,
			revoked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
		)`).run();
	});

	afterAll(async () => {
		await cleanup();
	});

	beforeEach(async () => {
		await cleanup();
		await seedUser(2, 'user2@example.com');
		await seedUser(3, 'user3@example.com');
		await setAuthoritativeMode(1, 0);
		// Explicit settings fixture; keep real BYO lookup, ownership and KV reads.
		vi.spyOn(settingService, 'query').mockResolvedValue({
			userByoStorage: 1, allMailMode: 1, r2Domain: '', bucket: '', endpoint: '', s3AccessKey: '', s3SecretKey: ''
		});
	});

	afterEach(async () => {
		try {
			await cleanup();
		} finally {
			vi.restoreAllMocks();
		}
	});

	it('only signs keys owned by the caller and never another user key', async () => {
		await env.db.prepare('INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (?, ?, ?, ?, ?, ?, ?)')
			.bind(2, 10, 20, 'attachments/owned-by-2.txt', 'owned-by-2.txt', 10, 0).run();
		await env.db.prepare('INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (?, ?, ?, ?, ?, ?, ?)')
			.bind(3, 11, 21, 'attachments/owned-by-3.txt', 'owned-by-3.txt', 10, 0).run();
		await env.kv.put('attachments/owned-by-2.txt', 'user-two-file');
		await env.kv.put('attachments/owned-by-3.txt', 'user-three-file');

		const user2Token = await seedAuth(2, 'user2@example.com', 'session-user-2');
		const response = await SELF.fetch('http://example.com/api/oss-url/batch', {
			method: 'POST',
			headers: { Authorization: user2Token, 'Content-Type': 'application/json' },
			body: JSON.stringify({ keys: ['attachments/owned-by-2.txt', 'attachments/owned-by-3.txt', 'attachments/absent.txt'] })
		});
		const body = await response.json();
		expect(body.data.unavailable).toEqual(['attachments/owned-by-3.txt', 'attachments/absent.txt']);
		const keys = Array.from({length: 201}, (_, i) => 'attachments/key-' + i);
		const sign = keys => SELF.fetch('http://example.com/api/oss-url/batch', {
			method: 'POST', headers: { Authorization: user2Token, 'Content-Type': 'application/json' }, body: JSON.stringify({keys})
		});
		expect((await sign(keys)).status).toBe(400);
		expect((await sign([...keys.slice(0, 200), keys[0]])).status).toBe(200);
		expect(body.code).toBe(200);
		expect(body.data.urls['attachments/owned-by-2.txt']).toBeTruthy();
		expect(body.data.urls['attachments/owned-by-3.txt']).toBeUndefined();

		const ownDownload = await SELF.fetch(`http://example.com/api${body.data.urls['attachments/owned-by-2.txt']}`);
		expect(ownDownload.status).toBe(200);
		expect(await ownDownload.text()).toBe('user-two-file');

		const crossRequest = await SELF.fetch('http://example.com/api/oss-url/attachments/owned-by-3.txt', {
			headers: { Authorization: user2Token }
		});
		const crossBody = await crossRequest.json();
		expect(crossRequest.status).toBe(404);
		expect(crossBody.code).toBe(404);
		expect(crossBody.data?.url).toBeUndefined();
	});

	it.each(['auth-uid:2', 'attachments/missing.txt', 'static/avatar/3/private.png'])(
		'returns HTTP 404 without a URL when signing rejects %s', async key => {
			const token = await seedAuth(2, 'user2@example.com', 'session-rejected-object');
			const response = await SELF.fetch(`http://example.com/api/oss-url/${key}`, { headers: { token } });
			expect(response.status).toBe(404);
			expect(await response.json()).toEqual({ code: 404, message: 'Object Not Found' });
		}
	);

	it('allows an administrator to sign existing attachment keys for mailbox audit views', async () => {
		await env.db.prepare('INSERT OR REPLACE INTO email (email_id, user_id, account_id, is_spam, is_del, status) VALUES (11, 3, 21, 0, 0, 0)').run();
		await env.db.prepare('INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (?, ?, ?, ?, ?, ?, ?)')
			.bind(3, 11, 21, 'attachments/owned-by-3.txt', 'owned-by-3.txt', 10, 0).run();
		await env.kv.put('attachments/owned-by-3.txt', 'user-three-file');

		const adminToken = await seedAuth(1, 'admin@example.com', 'session-admin');
		const response = await SELF.fetch('http://example.com/api/oss-url/batch', {
			method: 'POST',
			headers: { Authorization: adminToken, 'Content-Type': 'application/json' },
			body: JSON.stringify({ keys: ['attachments/owned-by-3.txt'] })
		});
		const body = await response.json();
		expect(body.code).toBe(200);
		expect(body.data.urls['attachments/owned-by-3.txt']).toBeTruthy();

		const download = await SELF.fetch(`http://example.com/api${body.data.urls['attachments/owned-by-3.txt']}`);
		expect(download.status).toBe(200);
		expect(await download.text()).toBe('user-three-file');
	});

	it('rejects a signed attachment URL after the owner is banned or deleted', async () => {
		await env.db.prepare('INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (?, ?, ?, ?, ?, ?, ?)')
			.bind(2, 10, 20, 'attachments/owned-by-2.txt', 'owned-by-2.txt', 10, 0).run();
		await env.kv.put('attachments/owned-by-2.txt', 'user-two-file');
		const token = await seedAuth(2, 'user2@example.com', 'session-user-2');
		const signed = await SELF.fetch('http://example.com/api/oss-url/batch', {
			method: 'POST',
			headers: { Authorization: token, 'Content-Type': 'application/json' },
			body: JSON.stringify({ keys: ['attachments/owned-by-2.txt'] })
		});
		const signedBody = await signed.json();
		const url = signedBody.data.urls['attachments/owned-by-2.txt'];
		expect(url).toBeTruthy();
		expect((await SELF.fetch(`http://example.com/api${url}`)).status).toBe(200);

		await env.db.prepare('UPDATE user SET status = 1 WHERE user_id = 2').run();
		expect((await SELF.fetch(`http://example.com/api${url}`)).status).toBe(404);

		await env.db.prepare('UPDATE user SET status = 0, is_del = 1 WHERE user_id = 2').run();
		expect((await SELF.fetch(`http://example.com/api${url}`)).status).toBe(404);
	});

	it('rejects anonymous batch signing', async () => {
		const response = await SELF.fetch('http://example.com/api/oss-url/batch', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ keys: ['attachments/owned-by-2.txt'] })
		});
		const body = await response.json();
		expect(body.code).toBe(401);
	});

	it('keeps attachments private with r2Domain set, including all legacy read aliases', async () => {
		settingService.query.mockResolvedValue({ userByoStorage: 1, r2Domain: 'https://cdn.example.test' });
		const key = 'attachments/owned-by-2.txt';
		try {
			await env.db.prepare('INSERT INTO attachments (user_id, email_id, account_id, key, filename) VALUES (2, 10, 20, ?, ?)')
				.bind(key, 'private.txt').run();
			await env.kv.put(key, 'private-body');
			const token = await seedAuth(2, 'user2@example.com', 'session-private');
			const otherToken = await seedAuth(3, 'user3@example.com', 'session-other');
			const batch = await SELF.fetch('https://example.com/api/oss-url/batch', {
				method: 'POST', headers: { token, 'Content-Type': 'application/json' }, body: JSON.stringify({ keys: [key] })
			});
			const signed = new URL((await batch.json()).data.urls[key], 'https://example.com');
			expect(signed.pathname).toBe(`/oss/${key}`);
			expect(signed.searchParams.get('uid')).toBe('2');
			expect(Number(signed.searchParams.get('exp')) - Math.floor(Date.now() / 1000)).toBeLessThanOrEqual(3600);
			const single = await SELF.fetch(`https://example.com/api/oss-url/${key}`, { headers: { token } });
			expect(single.status).toBe(200);
			expect((await single.json()).data.url).toMatch(/^\/oss\/attachments\/.*sig=/);
			const foreign = await SELF.fetch(`https://example.com/api/oss-url/${key}`, { headers: { token: otherToken } });
			expect(foreign.status).toBe(404);
			expect((await foreign.json()).code).toBe(404);
			await expect(buildSignedObjectUrl({ env }, key)).rejects.toThrow();
			const unownedSearch = `?v=3&exp=${Math.floor(Date.now() / 1000) + 300}&uid=0&sig=forged`;
			for (const prefix of ['/oss/', '/api/oss/', '/']) {
				const base = `https://example.com${prefix}${key}`;
				expect((await SELF.fetch(base)).status).toBe(404);
				expect((await SELF.fetch(base + unownedSearch)).status).toBe(404);
				const response = await SELF.fetch(base + signed.search);
				expect(response.status).toBe(200);
				expect(await response.text()).toBe('private-body');
			}
		} finally { await cleanup(); }
	});

	it('preserves the HTML serializer bytes for plain text and simple paragraphs', async () => {
		const lookup = vi.spyOn(attService, 'selectOneByKeys');
		for (const text of ['', 'plain text', '中文\r\n第二行 😀', 'quotes " and apostrophes\'']) {
			for (const html of [text, '<p>' + text + '</p>']) {
				expect(await attService.toImageUrlHtml({ env }, html, 2)).toEqual({
					html: parseHTML(html).document.toString(), imageDataList: []
				});
			}
		}
		expect(lookup).not.toHaveBeenCalled();
		for (const html of ['1 < 2', 'a > b & c', 'non\u00a0breaking', '<p>&amp;</p>',
			'<P>upper</P>', '<p class=x>style</p>', '<p>nested <b>markup</b></p>', '<p>unclosed']) {
			expect((await attService.toImageUrlHtml({ env }, html, 2)).html).toBe(parseHTML(html).document.toString());
		}
	});

	it('never embeds another mailbox inline image while preparing a send', async () => {
		await env.db.prepare('INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (?, ?, ?, ?, ?, ?, ?)')
			.bind(2, 10, 20, 'attachments/owned-by-2.txt', 'owned-by-2.txt', 13, 2).run();
		await env.db.prepare('INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (?, ?, ?, ?, ?, ?, ?)')
			.bind(3, 11, 21, 'attachments/owned-by-3.txt', 'owned-by-3.txt', 15, 2).run();
		await env.kv.put('attachments/owned-by-2.txt', 'user-two-file');
		await env.kv.put('attachments/owned-by-3.txt', 'user-three-file');

		const foreign = await attService.toImageUrlHtml(
			{ env },
			'<img src="{{domain}}attachments/owned-by-3.txt">',
			2
		);
		expect(foreign.imageDataList.some(item => item.key === 'attachments/owned-by-3.txt')).toBe(false);

		const own = await attService.toImageUrlHtml(
			{ env },
			'<img src="{{domain}}attachments/owned-by-2.txt">',
			2
		);
		expect(own.imageDataList.some(item => item.key === 'attachments/owned-by-2.txt')).toBe(true);
	});

	it('allows administrators to download unassigned All Mail attachments while keeping legacy ownerless links rejected and revocable', async () => {
		const key = 'attachments/unassigned-inbound.pdf';
		await env.db.prepare('INSERT OR REPLACE INTO email (email_id, user_id, account_id, is_spam, is_del, status) VALUES (99, 0, 0, 0, 0, 7)').run();
		await env.db.prepare('INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (0, 99, 0, ?, ?, 14, 0)')
			.bind(key, 'unassigned-report.pdf').run();
		await env.kv.put(key, 'unassigned-pdf');

		const user2Token = await seedAuth(2, 'user2@example.com', 'session-user-2');
		await env.db.prepare('INSERT OR REPLACE INTO user (user_id, email, type, is_del, status, auth_version) VALUES (1, ?, 1, 0, 0, 3)')
			.bind('admin@example.com').run();
		const adminToken = await jwtUtils.generateToken({ env }, { userId: 1, token: 'session-admin', authVersion: 3 }, 3600);
		await env.kv.put('auth-uid:1', JSON.stringify({
			user: { userId: 1, email: 'admin@example.com', isDel: 0, status: 0, authVersion: 3, type: 1 },
			tokens: ['session-admin'],
			refreshTime: new Date().toISOString()
		}), { expirationTtl: 3600 });

		// Non-administrators cannot sign unassigned attachments.
		const deniedSingle = await SELF.fetch(`https://example.com/api/oss-url/${key}`, {
			headers: { Authorization: user2Token }
		});
		expect(deniedSingle.status).toBe(404);
		const deniedBatch = await SELF.fetch('https://example.com/api/oss-url/batch', {
			method: 'POST',
			headers: { Authorization: user2Token, 'Content-Type': 'application/json' },
			body: JSON.stringify({ keys: [key] })
		});
		expect((await deniedBatch.json()).data.unavailable).toEqual([key]);

		// Historical ownerless uid=0 capability without explicit administrator scope remains rejected.
		const forgedOwnerlessExp = Math.floor(Date.now() / 1000) + 300;
		expect((await SELF.fetch(`https://example.com/oss/${key}?v=3&exp=${forgedOwnerlessExp}&uid=0&sig=forged`)).status).toBe(404);

		// Mixed uid>0 + aid query parameters are rejected.
		const ownedWithExtraParams = new URL(await buildSignedObjectUrl({ env }, key, { userId: 2 }), 'https://example.com');
		ownedWithExtraParams.searchParams.set('aid', '1');
		ownedWithExtraParams.searchParams.set('av', '3');
		expect((await SELF.fetch(`https://example.com/oss/${key}${ownedWithExtraParams.search}`)).status).toBe(404);

		// Administrator batch + single signing issue working, revocable capabilities bound to auth_version=3.
		const batchRes = await SELF.fetch('https://example.com/api/oss-url/batch', {
			method: 'POST',
			headers: { Authorization: adminToken, 'Content-Type': 'application/json' },
			body: JSON.stringify({ keys: [key] })
		});
		const batchUrl = new URL((await batchRes.json()).data.urls[key], 'https://example.com');
		expect(batchUrl.searchParams.get('uid')).toBe('0');
		expect(batchUrl.searchParams.get('aid')).toBe('1');
		expect(batchUrl.searchParams.get('av')).toBe('3');

		const singleRes = await SELF.fetch(`https://example.com/api/oss-url/${key}`, {
			headers: { Authorization: adminToken }
		});
		expect(singleRes.status).toBe(200);
		const singleUrl = new URL((await singleRes.json()).data.url, 'https://example.com');
		expect(singleUrl.searchParams.get('av')).toBe('3');

		for (const candidate of [batchUrl, singleUrl]) {
			const res = await SELF.fetch(`https://example.com${candidate.pathname}${candidate.search}`);
			expect(res.status).toBe(200);
			expect(res.headers.get('Content-Disposition')).toContain('unassigned-report.pdf');
			expect(await res.text()).toBe('unassigned-pdf');
		}

		// Rotating admin auth_version, banning/deleting admin, or removing the unassigned row revokes access.
		await env.db.prepare('UPDATE user SET auth_version = 4 WHERE user_id = 1').run();
		expect((await SELF.fetch(`https://example.com${batchUrl.pathname}${batchUrl.search}`)).status).toBe(404);

		await env.db.prepare('UPDATE user SET auth_version = 3, status = 1 WHERE user_id = 1').run();
		expect((await SELF.fetch(`https://example.com${batchUrl.pathname}${batchUrl.search}`)).status).toBe(404);

		await env.db.prepare('UPDATE user SET status = 0, is_del = 1 WHERE user_id = 1').run();
		expect((await SELF.fetch(`https://example.com${batchUrl.pathname}${batchUrl.search}`)).status).toBe(404);

		await env.db.prepare('UPDATE user SET is_del = 0 WHERE user_id = 1').run();
		expect((await SELF.fetch(`https://example.com${batchUrl.pathname}${batchUrl.search}`)).status).toBe(200);

		await env.db.prepare('DELETE FROM attachments WHERE key = ? AND user_id = 0').bind(key).run();
		expect((await SELF.fetch(`https://example.com${batchUrl.pathname}${batchUrl.search}`)).status).toBe(404);
	});

	it('converts quoted data:image/bmp inline images into outgoing CID attachment parts', async () => {
		const bmpB64 = 'Qk06AAAAAAAAADYAAAAoAAAAAQAAAAEAAAABABgAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAA/wAA';
		const quotedHtml = `<blockquote><img src="data:image/bmp;base64,${bmpB64}"></blockquote>`;
		const prepared = await attService.toImageUrlHtml({ env }, quotedHtml, 2);
		expect(prepared.imageDataList).toHaveLength(1);
		expect(prepared.imageDataList[0].mimeType).toBe('image/bmp');
		expect(prepared.imageDataList[0].key).toMatch(/^attachments\/inline-[0-9a-f]{32}-[0-9a-f]+\.bmp$/);
		expect(prepared.html).toContain(`src="cid:${prepared.imageDataList[0].contentId}"`);
	});

	it('enforces allMailMode (0/1/2) and admin revocation on cross-user and unassigned attachment capabilities while keeping self-owned mail accessible', async () => {
		const privateKey = 'attachments/private-inbox-u3.pdf';
		const spamKey = 'attachments/spam-u3.pdf';
		const unassignedKey = 'attachments/unassigned-mode.pdf';
		const adminOwnKey = 'attachments/admin-own.pdf';
		await env.db.prepare(`CREATE TABLE IF NOT EXISTS email (
			email_id INTEGER PRIMARY KEY,
			user_id INTEGER NOT NULL,
			account_id INTEGER NOT NULL,
			is_spam INTEGER NOT NULL DEFAULT 0,
			is_del INTEGER NOT NULL DEFAULT 0,
			status INTEGER NOT NULL DEFAULT 0
		)`).run();
		try {
			await env.db.batch([
				env.db.prepare('INSERT OR REPLACE INTO email (email_id, user_id, account_id, is_spam, is_del, status) VALUES (301, 3, 30, 0, 0, 0)'),
				env.db.prepare('INSERT OR REPLACE INTO email (email_id, user_id, account_id, is_spam, is_del, status) VALUES (302, 3, 30, 1, 0, 0)'),
				env.db.prepare('INSERT OR REPLACE INTO email (email_id, user_id, account_id, is_spam, is_del, status) VALUES (303, 0, 0, 0, 0, 7)'),
				env.db.prepare('INSERT OR REPLACE INTO email (email_id, user_id, account_id, is_spam, is_del, status) VALUES (304, 1, 10, 0, 0, 0)'),
				env.db.prepare('INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (3, 301, 30, ?, ?, 12, 0)').bind(privateKey, 'private.pdf'),
				env.db.prepare('INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (3, 302, 30, ?, ?, 12, 0)').bind(spamKey, 'spam.pdf'),
				env.db.prepare('INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (0, 303, 0, ?, ?, 12, 0)').bind(unassignedKey, 'unassigned.pdf'),
				env.db.prepare('INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (1, 304, 10, ?, ?, 12, 0)').bind(adminOwnKey, 'admin-own.pdf')
			]);
			for (const [k, v] of [[privateKey, 'u3-private'], [spamKey, 'u3-spam'], [unassignedKey, 'u0-body'], [adminOwnKey, 'admin-self']]) {
				await env.kv.put(k, v);
			}
			await env.db.prepare('INSERT OR REPLACE INTO user (user_id, email, type, is_del, status, auth_version) VALUES (1, ?, 1, 0, 0, 5)')
				.bind('admin@example.com').run();
			const adminToken = await jwtUtils.generateToken({ env }, { userId: 1, token: 'session-admin-mode', authVersion: 5 }, 3600);
			await env.kv.put('auth-uid:1', JSON.stringify({
				user: { userId: 1, email: 'admin@example.com', isDel: 0, status: 0, authVersion: 5, type: 1 },
				tokens: ['session-admin-mode'],
				refreshTime: new Date().toISOString()
			}), { expirationTtl: 3600 });

			let currentMode = 2;
			let currentEpoch = 0;
			const switchMode = async (nextMode) => {
				if (nextMode !== currentMode) currentEpoch += 1;
				currentMode = nextMode;
				await setAuthoritativeMode(currentMode, currentEpoch);
			};
			await setAuthoritativeMode(currentMode, currentEpoch);
			settingService.query.mockImplementation(async () => ({
				userByoStorage: 1, allMailMode: currentMode, r2Domain: '', bucket: '', endpoint: '', s3AccessKey: '', s3SecretKey: ''
			}));

			// Mode 2 (Encrypted Mail Mode): Admin cannot sign cross-user or unassigned keys, but CAN sign own mailbox key.
			const mode2Batch = await (await SELF.fetch('https://example.com/api/oss-url/batch', {
				method: 'POST',
				headers: { Authorization: adminToken, 'Content-Type': 'application/json' },
				body: JSON.stringify({ keys: [privateKey, spamKey, unassignedKey, adminOwnKey] })
			})).json();
			expect(Object.keys(mode2Batch.data.urls)).toEqual([adminOwnKey]);
			expect(mode2Batch.data.unavailable.sort()).toEqual([privateKey, spamKey, unassignedKey].sort());
			expect((await SELF.fetch(`https://example.com/api/oss-url/${privateKey}`, { headers: { Authorization: adminToken } })).status).toBe(404);
			expect((await SELF.fetch(`https://example.com/api/oss-url/${unassignedKey}`, { headers: { Authorization: adminToken } })).status).toBe(404);

			// Mode 0 (Privacy Mail Mode): Admin cannot sign ordinary private user mail, CAN sign spam/deleted/unassigned + own mail.
			await switchMode(0);
			const mode0Batch = await (await SELF.fetch('https://example.com/api/oss-url/batch', {
				method: 'POST',
				headers: { Authorization: adminToken, 'Content-Type': 'application/json' },
				body: JSON.stringify({ keys: [privateKey, spamKey, unassignedKey, adminOwnKey] })
			})).json();
			expect(mode0Batch.data.urls[privateKey]).toBeUndefined();
			expect(mode0Batch.data.unavailable).toEqual([privateKey]);
			expect(mode0Batch.data.urls[spamKey]).toBeTruthy();
			expect(mode0Batch.data.urls[unassignedKey]).toBeTruthy();
			expect(mode0Batch.data.urls[adminOwnKey]).toBeTruthy();
			expect((await SELF.fetch(`https://example.com/api/oss-url/${privateKey}`, { headers: { Authorization: adminToken } })).status).toBe(404);

			// Mode 1 (All Mail Mode): Admin can sign private user mail, bound to admin identity + auth_version + privacy epoch.
			await switchMode(1);
			const mode1Res = await SELF.fetch(`https://example.com/api/oss-url/${privateKey}`, { headers: { Authorization: adminToken } });
			expect(mode1Res.status).toBe(200);
			const adminCrossUrl = new URL((await mode1Res.json()).data.url, 'https://example.com');
			expect(adminCrossUrl.searchParams.get('uid')).toBe('3');
			expect(adminCrossUrl.searchParams.get('aid')).toBe('1');
			expect(adminCrossUrl.searchParams.get('av')).toBe('5');
			expect((await SELF.fetch(`https://example.com${adminCrossUrl.pathname}${adminCrossUrl.search}`)).status).toBe(200);

			// Switching privacy mode to 0 or 2 immediately revokes already-minted admin cross-user capability on private mail.
			await switchMode(0);
			expect((await SELF.fetch(`https://example.com${adminCrossUrl.pathname}${adminCrossUrl.search}`)).status).toBe(404);
			await switchMode(2);
			expect((await SELF.fetch(`https://example.com${adminCrossUrl.pathname}${adminCrossUrl.search}`)).status).toBe(404);
			const unassignedUrl = new URL(mode0Batch.data.urls[unassignedKey], 'https://example.com');
			expect((await SELF.fetch(`https://example.com${unassignedUrl.pathname}${unassignedUrl.search}`)).status).toBe(404);

			// Switching back to Mode 1 bumps privacy epoch so prior Mode 1 URL stays revoked; newly minted Mode 1 URL revokes on auth_version bump.
			await switchMode(1);
			expect((await SELF.fetch(`https://example.com${adminCrossUrl.pathname}${adminCrossUrl.search}`)).status).toBe(404);
			const freshMode1Res = await SELF.fetch(`https://example.com/api/oss-url/${privateKey}`, { headers: { Authorization: adminToken } });
			expect(freshMode1Res.status).toBe(200);
			const freshAdminCrossUrl = new URL((await freshMode1Res.json()).data.url, 'https://example.com');
			expect((await SELF.fetch(`https://example.com${freshAdminCrossUrl.pathname}${freshAdminCrossUrl.search}`)).status).toBe(200);
			const user3OwnUrl = new URL(await buildSignedObjectUrl({ env }, privateKey, { userId: 3, ttlSeconds: 300 }), 'https://example.com');
			await env.db.prepare('UPDATE user SET auth_version = 6 WHERE user_id = 1').run();
			expect((await SELF.fetch(`https://example.com${freshAdminCrossUrl.pathname}${freshAdminCrossUrl.search}`)).status).toBe(404);
			expect((await SELF.fetch(`https://example.com${user3OwnUrl.pathname}${user3OwnUrl.search}`)).status).toBe(200);
		} finally {
			await env.db.prepare('DELETE FROM email WHERE email_id IN (301, 302, 303, 304)').run();
			for (const k of [privateKey, spamKey, unassignedKey, adminOwnKey]) await env.kv.delete(k);
		}
	});
});
