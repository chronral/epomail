import assert from 'node:assert/strict';
import { pbkdf2Sync } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';
import { pbkdf2Sha256Cooperative } from '../mail-worker/src/utils/pbkdf2-cooperative.js';

const require = createRequire(new URL('../mail-worker/package.json', import.meta.url));
const { pbkdf2 } = require('@noble/hashes/pbkdf2.js');
const { sha256 } = require('@noble/hashes/sha256.js');
const bytes = value => new TextEncoder().encode(value);

// RFC 6070 / RFC 7914 style official & edge vectors for PBKDF2-HMAC-SHA256
const VECTORS = [
	// Standard RFC 7914 section 11 / RFC 6070 pattern ported to HMAC-SHA256
	['passwd', 'salt', 1, 32, '55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc'],
	['password', 'salt', 1, 32, '120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b'],
	['password', 'salt', 2, 32, 'ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43'],
	['password', 'salt', 4096, 32, 'c5e478d59288c841aa530db6845c4c8d962893a001ce4e11a4963873aa98134a'],
	['passwordPASSWORDpassword', 'saltSALTsaltSALTsaltSALTsaltSALTsalt', 4096, 40,
		'348c89dbcbd32b2f32d814b8116e84cf2b17347ebc1800181c4e2a1fb8dd53e1c635518c7dac47e9'],
	['pass\0word', 'sa\0lt', 4096, 16, '89b69d0516f829893c696226650a8687'],
	// Empty, single-byte, 64-byte block boundary, >64-byte (>block hashed key), >2048-byte chunking
	['', '', 1, 32, null],
	['', 'nonempty-salt', 1000, 32, null],
	['a', 'b', 1, 20, null],
	['K'.repeat(64), 'S'.repeat(64), 3, 32, null],
	['L'.repeat(65), 'M'.repeat(65), 3, 64, null],
	['X'.repeat(4096), 'Y'.repeat(5000), 5, 48, null],
	['Pässwörd🔑測試', '鹽🧂', 100001, 32, null],
	['synthetic-secret', 'synthetic-salt', 210000, 32, null],
	['upper-bound', '', 840000, 32, null]
];

for (const [password, salt, iterations, dkLen, expectedHex] of VECTORS) {
	test(`cooperative PBKDF2 matches Node crypto & @noble/hashes (pwLen=${password.length}, saltLen=${salt.length}, c=${iterations}, dkLen=${dkLen})`, async () => {
		const pwBytes = bytes(password);
		const saltBytes = bytes(salt);
		const actual = await pbkdf2Sha256Cooperative(pwBytes, saltBytes, iterations, dkLen);
		const nodeExpected = pbkdf2Sync(pwBytes, saltBytes, iterations, dkLen, 'sha256');
		const nobleExpected = pbkdf2(sha256, pwBytes, saltBytes, { c: iterations, dkLen });
		assert.deepEqual(Buffer.from(actual), nodeExpected);
		assert.deepEqual(actual, nobleExpected);
		if (expectedHex) {
			assert.equal(Buffer.from(actual).toString('hex'), expectedHex);
		}
	});
}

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
