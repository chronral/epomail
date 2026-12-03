import { env } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import worker from '../src/index.js';
import { dbInit } from '../src/init/init.js';
import cryptoUtils from '../src/utils/crypto-utils.js';

const UID_210K = 991210;
const EMAIL_210K = 'legacy-210k-user@example.com';
const TEST_PWD = ['Legacy210k', 'Verify', 'Pass#9'].join('-');

async function cleanup() {
	for (const table of ['user', 'account', 'email', 'rate_limit_counter', 'user_session', 'session_revocation']) {
		await env.db.prepare(`DELETE FROM ${table} WHERE user_id BETWEEN 991210 AND 991219`).run().catch(() => {});
	}
	await env.db.prepare("DELETE FROM user WHERE email LIKE 'legacy-210k-%@example.com'").run().catch(() => {});
	await env.db.prepare("DELETE FROM account WHERE email LIKE 'legacy-210k-%@example.com'").run().catch(() => {});
	await env.db.prepare("DELETE FROM rate_limit_counter WHERE subject LIKE '%legacy-210k-%@example.com%'").run().catch(() => {});
	let cursor;
	do {
		const page = await env.kv.list({ ...(cursor ? { cursor } : {}) });
		for (const key of page.keys) await env.kv.delete(key.name);
		cursor = page.list_complete ? null : page.cursor;
	} while (cursor);
}

beforeAll(async () => {
	const initCtx = {
		env: {
			...env,
			admin: 'pbkdf2-spec-admin@example.com',
			admin_initial_password: ['InitOnly', 'Pass#2026'].join('-'),
			PBKDF2_WRITER_ITERATIONS: '1000',
			ENVIRONMENT: 'test'
		},
		set: () => {}
	};
	const steps = [
		'intDB', 'v3_18DB', 'v1_1DB', 'v1_2DB', 'v1_3DB', 'v1_3_1DB', 'v1_4DB',
		'v1_5DB', 'v1_6DB', 'v1_7DB', 'v2DB', 'v2_3DB', 'v2_4DB', 'v2_5DB', 'v2_6DB',
		'v2_7DB', 'v2_8DB', 'v2_9DB', 'v3_0DB', 'v3_1DB', 'v3_2DB', 'v3_3DB', 'v3_4DB',
		'v3_5DB', 'v3_6DB', 'v3_7DB', 'v3_8DB', 'v3_9DB', 'v3_10DB', 'v3_11DB', 'v3_12DB',
		'v3_13DB', 'v3_14DB', 'v3_15DB', 'v3_16DB', 'v3_17DB', 'v3_19DB', 'v3_20DB',
		'v3_21DB', 'v3_22DB', 'v3_23DB', 'v3_24DB', 'v3_25DB'
	];
	for (const step of steps) {
		await dbInit[step](initCtx);
	}
	await env.db.prepare("DELETE FROM user WHERE email = 'pbkdf2-spec-admin@example.com'").run().catch(() => {});
});

beforeEach(async () => {
	await cleanup();
	await env.kv.put('setting:', JSON.stringify({
		allMailMode: 0,
		defaultStorageQuotaMb: 500,
		userByoStorage: 1
	}));
});

afterEach(async () => {
	await cleanup();
});

describe('PBKDF2 210k Wasm verification and convergent 100k migration', () => {
	it('verifies pbkdf2:210000 via compiled Wasm SHA-256 kernel, returns HTTP 200 JSON, and lazily migrates to pbkdf2:100000 only on valid password', async () => {
		const { salt: initialSalt, hash: initial210kHash } = await cryptoUtils.hashPassword(TEST_PWD, {
			PBKDF2_WRITER_ITERATIONS: '210000'
		});
		expect(initial210kHash.startsWith('pbkdf2:210000:')).toBe(true);

		await env.db.prepare(
			'INSERT INTO user (user_id, email, password, salt, status, is_del, type, auth_version) VALUES (?, ?, ?, ?, 0, 0, 1, 3)'
		).bind(UID_210K, EMAIL_210K, initial210kHash, initialSalt).run();
		await env.db.prepare(
			'INSERT INTO account (user_id, email, name, status, is_del) VALUES (?, ?, ?, 0, 0)'
		).bind(UID_210K, EMAIL_210K, 'legacy-210k-user').run();

		const prodLikeEnv = {
			...env,
			PBKDF2_WRITER_ITERATIONS: '100000',
			ENVIRONMENT: 'test'
		};

		// 1. Wrong password must return structured 400 JSON and NOT migrate the stored 210k hash.
		const wrongRes = await worker.fetch(new Request('https://example.com/api/login', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'Accept-Language': 'zh' },
			body: JSON.stringify({ email: EMAIL_210K, password: TEST_PWD + '-wrong' })
		}), prodLikeEnv, { waitUntil: () => {} });
		expect(wrongRes.status).toBe(400);
		expect(wrongRes.headers.get('content-type')).toMatch(/application\/json/i);
		const wrongJson = await wrongRes.json();
		expect(wrongJson.code).toBe(400);

		const afterWrong = await env.db.prepare('SELECT password, salt, auth_version FROM user WHERE user_id = ?')
			.bind(UID_210K).first();
		expect(afterWrong.password).toBe(initial210kHash);
		expect(afterWrong.salt).toBe(initialSalt);
		expect(afterWrong.auth_version).toBe(3);

		// 2. Valid password must return HTTP 200 JSON and migrate stored hash to pbkdf2:100000: without bumping auth_version.
		const okRes = await worker.fetch(new Request('https://example.com/api/login', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'Accept-Language': 'zh' },
			body: JSON.stringify({ email: EMAIL_210K, password: TEST_PWD })
		}), prodLikeEnv, { waitUntil: () => {} });
		expect(okRes.status).toBe(200);
		expect(okRes.headers.get('content-type')).toMatch(/application\/json/i);
		const okJson = await okRes.json();
		expect(okJson.code).toBe(200);
		expect(typeof okJson.data?.token).toBe('string');

		const afterValid = await env.db.prepare('SELECT password, salt, auth_version FROM user WHERE user_id = ?')
			.bind(UID_210K).first();
		expect(afterValid.password.startsWith('pbkdf2:100000:')).toBe(true);
		expect(afterValid.salt).not.toBe(initialSalt);
		expect(afterValid.auth_version).toBe(3);

		// 3. Subsequent login uses the migrated 100k WebCrypto hash and continues to succeed.
		const secondRes = await worker.fetch(new Request('https://example.com/api/login', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'Accept-Language': 'zh' },
			body: JSON.stringify({ email: EMAIL_210K, password: TEST_PWD })
		}), prodLikeEnv, { waitUntil: () => {} });
		expect(secondRes.status).toBe(200);
		const secondJson = await secondRes.json();
		expect(secondJson.code).toBe(200);
	});

	it('convergently migrates pbkdf2:210000 to pbkdf2:100000 even when TOTP 2FA challenge is triggered, without invalidating tempToken auth_version', async () => {
		const { salt: initialSalt, hash: initial210kHash } = await cryptoUtils.hashPassword(TEST_PWD, {
			PBKDF2_WRITER_ITERATIONS: '210000'
		});
		await env.kv.put('setting:', JSON.stringify({
			allMailMode: 0,
			defaultStorageQuotaMb: 500,
			userByoStorage: 1,
			totpEnabled: 1
		}));

		await env.db.prepare(
			'INSERT INTO user (user_id, email, password, salt, status, is_del, type, auth_version, totp_enabled, totp_secret) VALUES (?, ?, ?, ?, 0, 0, 1, 5, 1, ?)'
		).bind(UID_210K, EMAIL_210K, initial210kHash, initialSalt, 'JBSWY3DPEHPK3PXP').run();
		await env.db.prepare(
			'INSERT INTO account (user_id, email, name, status, is_del) VALUES (?, ?, ?, 0, 0)'
		).bind(UID_210K, EMAIL_210K, 'legacy-210k-user').run();

		const prodLikeEnv = {
			...env,
			PBKDF2_WRITER_ITERATIONS: '100000',
			ENVIRONMENT: 'test'
		};

		const mfaStepRes = await worker.fetch(new Request('https://example.com/api/login', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'Accept-Language': 'zh' },
			body: JSON.stringify({ email: EMAIL_210K, password: TEST_PWD })
		}), prodLikeEnv, { waitUntil: () => {} });
		expect(mfaStepRes.status).toBe(200);
		const mfaJson = await mfaStepRes.json();
		expect(mfaJson.code).toBe(200);
		expect(mfaJson.data?.mfaRequired).toBe(true);
		expect(typeof mfaJson.data?.tempToken).toBe('string');

		const migratedRow = await env.db.prepare('SELECT password, salt, auth_version FROM user WHERE user_id = ?')
			.bind(UID_210K).first();
		expect(migratedRow.password.startsWith('pbkdf2:100000:')).toBe(true);
		expect(migratedRow.salt).not.toBe(initialSalt);
		expect(migratedRow.auth_version).toBe(5);
	});

	it('serves 4-way concurrent 210k-iteration POST /api/login inside workerd with 0 errors', async () => {
		const users = [1, 2, 3, 4].map(n => ({
			userId: UID_210K + n,
			email: `legacy-210k-c${n}@example.com`
		}));
		const { salt, hash } = await cryptoUtils.hashPassword(TEST_PWD, { PBKDF2_WRITER_ITERATIONS: '210000' });
		for (const u of users) {
			await env.db.prepare(
				'INSERT INTO user (user_id, email, password, salt, status, is_del, type, auth_version) VALUES (?, ?, ?, ?, 0, 0, 1, 3)'
			).bind(u.userId, u.email, hash, salt).run();
			await env.db.prepare(
				'INSERT INTO account (user_id, email, name, status, is_del) VALUES (?, ?, ?, 0, 0)'
			).bind(u.userId, u.email, `u${u.userId}`).run();
		}

		const benchEnv = { ...env, PBKDF2_WRITER_ITERATIONS: '210000', ENVIRONMENT: 'test' };
		const responses = await Promise.all(users.map(u =>
			worker.fetch(new Request('https://example.com/api/login', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email: u.email, password: TEST_PWD })
			}), benchEnv, { waitUntil: () => {} })
		));
		for (const res of responses) {
			expect(res.status).toBe(200);
			const json = await res.json();
			expect(json.code).toBe(200);
			expect(typeof json.data?.token).toBe('string');
		}
	});
});
