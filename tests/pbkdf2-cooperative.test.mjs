import assert from 'node:assert/strict';
import { pbkdf2Sync, webcrypto } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';
import { pbkdf2Backend, pbkdf2Sha256Cooperative } from '../mail-worker/src/utils/pbkdf2-cooperative.js';

const require = createRequire(new URL('../mail-worker/package.json', import.meta.url));
const { pbkdf2 } = require('@noble/hashes/pbkdf2.js');
const { sha256 } = require('@noble/hashes/sha256.js');
const enc = new TextEncoder();
const toBytes = value => value instanceof Uint8Array ? value : enc.encode(value);

test('loads the compiled Wasm backend in Node, including instance namespace imports', async () => {
	assert.equal(await pbkdf2Backend(), 'wasm');
});

async function deriveWebCrypto(pwBytes, saltBytes, iterations, dkLen) {
	const key = await webcrypto.subtle.importKey('raw', pwBytes, 'PBKDF2', false, ['deriveBits']);
	const bits = await webcrypto.subtle.deriveBits(
		{ name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256' },
		key,
		dkLen * 8
	);
	return new Uint8Array(bits);
}

// 54 cross-implementation PBKDF2-HMAC-SHA256 test vectors verified across:
//   1. pbkdf2Sha256Cooperative (deterministic RustCrypto WASM kernel)
//   2. Node WebCrypto (crypto.subtle.deriveBits)
//   3. @noble/hashes (pbkdf2 / sha256)
//   4. Node OpenSSL (crypto.pbkdf2Sync)
const VECTORS = [
	// 1-6: RFC 6070 / RFC 7914 known-answer & NUL-byte vectors
	['passwd', 'salt', 1, 32, '55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc'],
	['password', 'salt', 1, 32, '120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b'],
	['password', 'salt', 2, 32, 'ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43'],
	['password', 'salt', 4096, 32, 'c5e478d59288c841aa530db6845c4c8d962893a001ce4e11a4963873aa98134a'],
	['passwordPASSWORDpassword', 'saltSALTsaltSALTsaltSALTsaltSALTsalt', 4096, 40,
		'348c89dbcbd32b2f32d814b8116e84cf2b17347ebc1800181c4e2a1fb8dd53e1c635518c7dac47e9'],
	['pass\0word', 'sa\0lt', 4096, 16, '89b69d0516f829893c696226650a8687'],
	// 7-10: RFC 7914 multi-block & empty/long inputs
	['Password', 'NaCl', 80000, 64,
		'4ddcd8f60b98be21830cee5ef22701f9641a4418d04c0414aeff08876b34ab56a1d425a1225833549adb841b51c9b3176a272bdebba1d078478f62b397f33c8d'],
	['', '', 1, 32, null],
	['', 'nonempty-salt', 1000, 32, null],
	['nonempty-password', '', 1000, 32, null],
	// 11-22: Password HMAC block-size boundaries (1, 16, 31, 32, 33, 55, 56, 63, 64, 65, 127, 128)
	['a', 'b', 1, 20, null],
	['P'.repeat(16), 'S'.repeat(16), 3, 32, null],
	['P'.repeat(31), 'S'.repeat(16), 3, 32, null],
	['P'.repeat(32), 'S'.repeat(16), 3, 32, null],
	['P'.repeat(33), 'S'.repeat(16), 3, 32, null],
	['P'.repeat(55), 'S'.repeat(16), 3, 32, null],
	['P'.repeat(56), 'S'.repeat(16), 3, 32, null],
	['P'.repeat(63), 'S'.repeat(63), 3, 32, null],
	['K'.repeat(64), 'S'.repeat(64), 3, 32, null],
	['L'.repeat(65), 'M'.repeat(65), 3, 64, null],
	['Q'.repeat(127), 'R'.repeat(64), 3, 32, null],
	['Q'.repeat(128), 'R'.repeat(65), 3, 32, null],
	// 23-30: Large chunked password/salt (>2048 WASM scratch boundary)
	['A'.repeat(256), 'B'.repeat(256), 5, 32, null],
	['A'.repeat(2047), 'B'.repeat(32), 5, 32, null],
	['A'.repeat(2048), 'B'.repeat(2048), 5, 32, null],
	['A'.repeat(2049), 'B'.repeat(2049), 5, 32, null],
	['X'.repeat(4096), 'Y'.repeat(5000), 5, 48, null],
	['Z'.repeat(32), 'W'.repeat(2047), 7, 32, null],
	['Z'.repeat(32), 'W'.repeat(2048), 7, 32, null],
	['Z'.repeat(32), 'W'.repeat(2049), 7, 32, null],
	// 31-38: Multi-block & unaligned dkLen (1, 15, 20, 31, 33, 64, 96, 128)
	['dk-test', 'dk-salt', 100, 1, null],
	['dk-test', 'dk-salt', 100, 15, null],
	['dk-test', 'dk-salt', 100, 20, null],
	['dk-test', 'dk-salt', 100, 31, null],
	['dk-test', 'dk-salt', 100, 33, null],
	['dk-test', 'dk-salt', 100, 64, null],
	['dk-test', 'dk-salt', 100, 96, null],
	['dk-test', 'dk-salt', 100, 128, null],
	// 39-44: Unicode UTF-8 (CJK, emoji, combining diacritics, base64 literal salt)
	['Pässwörd🔑測試', '鹽🧂', 10000, 32, null],
	['e\u0301clair', 's\u0327alt', 1000, 32, null],
	['中文密码测试-2026', 'ZmUlWbNgsFel3E0oxnPHcA==', 4096, 32, null],
	['español-contraseña-ñ', 'sal-única', 4096, 32, null],
	['français-mot-de-passe-€', 'sel-aléatoire', 4096, 32, null],
	['nederlands-wachtwoord-ij', 'zout-waarde', 4096, 32, null],
	// 45-48: Raw non-UTF-8 binary byte sequences
	[new Uint8Array([0x00, 0xff, 0x80, 0x7f, 0x01, 0xfe]), new Uint8Array([0xff, 0x00, 0xaa, 0x55]), 1, 32, null],
	[new Uint8Array(70).fill(0xab), new Uint8Array(70).fill(0xcd), 3, 64, null],
	[new Uint8Array([0xde, 0xad, 0xbe, 0xef]), new Uint8Array(0), 1000, 32, null],
	[new Uint8Array(0), new Uint8Array([0xca, 0xfe, 0xba, 0xbe]), 1000, 32, null],
	// 49-54: Production & migration iteration boundaries (1000, 65536, 100000, 100001, 210000, 840000)
	['boundary-1k', 'salt-1k', 1000, 32, null],
	['boundary-64k', 'salt-64k', 65536, 32, null],
	['boundary-100k', 'salt-100k', 100000, 32, null],
	['boundary-100k-plus-1', 'salt-100k1', 100001, 32, null],
	['synthetic-secret', 'synthetic-salt', 210000, 32, null],
	['upper-bound', '', 840000, 32, null]
];

test('cross-implementation vector suite covers all 54 vectors', () => {
	assert.equal(VECTORS.length, 54);
});

for (const [idx, [password, salt, iterations, dkLen, expectedHex]] of VECTORS.entries()) {
	const pwBytes = toBytes(password);
	const saltBytes = toBytes(salt);
	test(`vector #${idx + 1}/54 matches WebCrypto, @noble/hashes & Node OpenSSL (pwLen=${pwBytes.length}, saltLen=${saltBytes.length}, c=${iterations}, dkLen=${dkLen})`, async () => {
		const actual = await pbkdf2Sha256Cooperative(pwBytes, saltBytes, iterations, dkLen);
		const webcryptoExpected = await deriveWebCrypto(pwBytes, saltBytes, iterations, dkLen);
		const nodeExpected = pbkdf2Sync(pwBytes, saltBytes, iterations, dkLen, 'sha256');
		const nobleExpected = pbkdf2(sha256, pwBytes, saltBytes, { c: iterations, dkLen });
		assert.deepEqual(actual, webcryptoExpected);
		assert.deepEqual(Buffer.from(actual), nodeExpected);
		assert.deepEqual(actual, nobleExpected);
		if (expectedHex) {
			assert.equal(Buffer.from(actual).toString('hex'), expectedHex);
		}
	});
}

const bytes = value => enc.encode(value);

test('high-iteration derivation releases the event loop without changing inputs', async () => {
	const password = bytes('local-only-secret');
	const salt = bytes('local-only-salt');
	const originalPassword = password.slice();
	const originalSalt = salt.slice();
	let yielded = false;
	const timer = setTimeout(() => { yielded = true; }, 0);
	try {
		await pbkdf2Sha256Cooperative(password, salt, 100001);
		assert.equal(yielded, true);
		assert.deepEqual(password, originalPassword);
		assert.deepEqual(salt, originalSalt);
	} finally { clearTimeout(timer); }
});

test('concurrent PBKDF2 derivations produce isolated deterministic outputs without state cross-talk', async () => {
	const jobs = [
		[bytes('alice-secret-pw-1'), bytes('alice-salt-1'), 10000, 32],
		[bytes('bob-secret-pw-over-64-bytes-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'), bytes('bob-salt-2'), 10001, 64],
		[bytes('carol-secret-pw-3'), bytes('carol-salt-3'), 10002, 20],
		[bytes('dave-secret-pw-4'), bytes('dave-salt-4'), 10003, 32]
	];
	const results = await Promise.all(jobs.map(([pw, salt, c, dk]) => pbkdf2Sha256Cooperative(pw, salt, c, dk)));
	jobs.forEach(([pw, salt, c, dk], idx) => {
		assert.deepEqual(Buffer.from(results[idx]), pbkdf2Sync(pw, salt, c, dk, 'sha256'));
	});
});

test('invalid input is rejected before derivation', async () => {
	for (const iterations of [0, -1, 840001, NaN, 1.5]) {
		await assert.rejects(pbkdf2Sha256Cooperative(bytes('x'), bytes('y'), iterations), TypeError);
	}
	for (const dkLen of [0, -1, 4097, NaN, 1.5]) {
		await assert.rejects(pbkdf2Sha256Cooperative(bytes('x'), bytes('y'), 1, dkLen), TypeError);
	}
	await assert.rejects(pbkdf2Sha256Cooperative('not-bytes', bytes('y'), 1), TypeError);
	await assert.rejects(pbkdf2Sha256Cooperative(bytes('x'), 'not-bytes', 1), TypeError);
});
