import { env } from 'cloudflare:test';
import { beforeAll, expect, it } from 'vitest';
import worker from '../src/index.js';
import KvConst from '../src/const/kv-const.js';
import settingService from '../src/service/setting-service.js';

const email = 'privacy-policy-spec@example.test';
const password = ['Local', 'Privacy', 'Policy', '2026!'].join('-');
const bindings = {
	...env,
	admin: email,
	domain: ['example.test'],
	admin_initial_password: password,
	PBKDF2_WRITER_ITERATIONS: '1000',
	ENVIRONMENT: 'test'
};

function request(route, init, config = bindings) {
	return worker.fetch(new Request('https://example.test/api/' + route, init), config, { waitUntil() {} });
}

let token;
let settings;
beforeAll(async () => {
	const initial = await request('init', { method: 'POST', headers: { 'x-init-secret': env.jwt_secret } });
	expect(initial.status).toBe(200);
	const login = await request('login', {
		method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password })
	});
	token = (await login.json()).data?.token;
	expect(token).toBeTruthy();
	settings = await env.kv.get(KvConst.SETTING, 'json');
	expect(settings).toBeTruthy();
});

it.each([
	[0, 0], [1, 1], [2, 2],
	[0, 1], [2, 1], [1, 0], [1, 2],
	[0, undefined], [0, null], [0, ''], [0, 'invalid']
])('uses D1 mode %s for site TOTP and body search when KV mode is %s', async (mode, cachedMode) => {
	await env.db.prepare('UPDATE setting SET all_mail_mode = ?').bind(mode).run();
	await env.db.prepare("INSERT OR REPLACE INTO setting_ext (key, value) VALUES ('totpEnabled', '0')").run();
	await env.kv.put(KvConst.SETTING, JSON.stringify({ ...settings, allMailMode: cachedMode }));
	// Simulate a stale legacy switch independently of the cached mode.
	await env.kv.put('setting_totp_status', '0');

	const sql = [];
	const measured = { ...bindings, db: {
		prepare(query) { sql.push(query); return env.db.prepare(query); },
		batch: statements => env.db.batch(statements)
	} };
	const publicRes = await request('setting/websiteConfig', {}, measured);
	expect(publicRes.status).toBe(200);
	const publicJson = await publicRes.json();
	const publicPolicyReads = sql.filter(query => /AS privacyEpoch/.test(query)).length;

	sql.length = 0;
	const search = await request('email/list?keyword=body:synthetic', {
		headers: { authorization: token }
	}, measured);
	expect(search.status).toBe(200);
	expect((await search.json()).code).toBe(200);
	const plainBody = sql.some(query => /"email"\."text" like/i.test(query));
	const searchPolicyReads = sql.filter(query => /AS privacyEpoch/.test(query)).length;
	expect(publicJson.code).toBe(200);
	expect([publicJson.data.totp, publicJson.data.forceTotp, plainBody])
		.toEqual([Number(mode !== 1), Number(mode !== 1), mode === 1]);
	expect([publicPolicyReads, searchPolicyReads]).toEqual([1, 1]);
});

it('keeps the switch enabled without a D1 value and invalidates the memo after a durable change', async () => {
	await env.db.prepare('UPDATE setting SET all_mail_mode=1').run();
	await env.db.prepare("DELETE FROM setting_ext WHERE key='totpEnabled'").run();
	await env.kv.put('setting_totp_status', '0');
	const values = new Map();
	const c = { env: bindings, get: name => values.get(name), set: (name, value) => values.set(name, value) };
	expect(await settingService.isTotpEnabled(c)).toBe(true);

	await settingService.set(c, { totp: 0 });
	await env.kv.put('setting_totp_status', '1');
	expect(await settingService.isTotpEnabled(c)).toBe(false);

	await settingService.set(c, { allMailMode: 2, totp: 0 });
	expect(await settingService.isTotpEnabled(c)).toBe(true);
});
