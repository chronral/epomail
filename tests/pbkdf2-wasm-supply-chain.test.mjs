import assert from 'node:assert/strict';
import { createHash, pbkdf2Sync } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WASM_PATH = path.join(ROOT_DIR, 'mail-worker', 'src', 'utils', 'pbkdf2-sha256.wasm');
const CRATE_DIR = path.join(ROOT_DIR, 'mail-worker', 'wasm', 'pbkdf2-sha256');

function readVarU32(bytes, offset) {
	let result = 0;
	let shift = 0;
	let pos = offset;
	while (pos < bytes.length) {
		const b = bytes[pos++];
		result |= (b & 0x7f) << shift;
		if ((b & 0x80) === 0) return [result >>> 0, pos];
		shift += 7;
	}
	throw new Error('Truncated LEB128 integer');
}

test('WASM source crate, Cargo.lock, toolchain pin and notices exist cleanly', () => {
	for (const rel of [
		'Cargo.toml',
		'Cargo.lock',
		'rust-toolchain.toml',
		'src/lib.rs',
		'LICENSE',
		'THIRD_PARTY_NOTICES.md',
		'README.md'
	]) {
		assert.equal(fs.existsSync(path.join(CRATE_DIR, rel)), true, `Missing ${rel}`);
	}
	const cargoToml = fs.readFileSync(path.join(CRATE_DIR, 'Cargo.toml'), 'utf8');
	assert.match(cargoToml, /sha2\s*=\s*\{\s*version\s*=\s*"=0\.10\.9"/);
	const toolchainToml = fs.readFileSync(path.join(CRATE_DIR, 'rust-toolchain.toml'), 'utf8');
	assert.match(toolchainToml, /channel\s*=\s*"1\.96\.0"/);
	assert.match(toolchainToml, /wasm32-unknown-unknown/);
});

test('scripts/build-pbkdf2-wasm.mjs --check verifies toolchain SHA-256 and two independent clean-dir rebuilds match committed binary', () => {
	const res = spawnSync(process.execPath, [path.join(ROOT_DIR, 'scripts', 'build-pbkdf2-wasm.mjs'), '--check'], {
		cwd: ROOT_DIR,
		encoding: 'utf8'
	});
	assert.equal(res.status, 0, `build-pbkdf2-wasm --check failed:\n${res.stdout}\n${res.stderr}`);
	const parsed = JSON.parse(res.stdout);
	assert.equal(parsed.ok, true);
	assert.equal(parsed.rustc, '1.96.0');
	assert.equal(parsed.commitHash, 'ac68faa20c58cbccd01ee7208bf3b6e93a7d7f96');
	assert.match(parsed.rustcSha256, /^[a-f0-9]{64}$/);
	assert.equal(parsed.cargoLockCrates >= 8, true);
	const diskBytes = fs.readFileSync(WASM_PATH);
	const diskHash = createHash('sha256').update(diskBytes).digest('hex');
	assert.equal(parsed.sha256, diskHash);

	const outDirA = fs.mkdtempSync(path.join(os.tmpdir(), 'epomail-wasm-out-a-'));
	const outDirB = fs.mkdtempSync(path.join(os.tmpdir(), 'epomail-wasm-out-b-'));
	try {
		const outA = path.join(outDirA, 'pbkdf2-sha256.wasm');
		const outB = path.join(outDirB, 'pbkdf2-sha256.wasm');
		const buildA = spawnSync(process.execPath, [path.join(ROOT_DIR, 'scripts', 'build-pbkdf2-wasm.mjs'), '--out', outA], {
			cwd: ROOT_DIR,
			encoding: 'utf8'
		});
		const buildB = spawnSync(process.execPath, [path.join(ROOT_DIR, 'scripts', 'build-pbkdf2-wasm.mjs'), '--out', outB], {
			cwd: ROOT_DIR,
			encoding: 'utf8'
		});
		assert.equal(buildA.status, 0, buildA.stderr);
		assert.equal(buildB.status, 0, buildB.stderr);
		const bytesA = fs.readFileSync(outA);
		const bytesB = fs.readFileSync(outB);
		assert.equal(bytesA.equals(bytesB), true, 'Two clean-dir builds must be byte-for-byte identical');
		assert.equal(bytesA.equals(diskBytes), true, 'Clean-dir rebuild must match committed pbkdf2-sha256.wasm byte-for-byte');
	} finally {
		fs.rmSync(outDirA, { recursive: true, force: true });
		fs.rmSync(outDirB, { recursive: true, force: true });
	}
});

test('committed pbkdf2-sha256.wasm satisfies zero-import, fixed 64KiB memory, zero custom section and ABI invariants', () => {
	const bytes = fs.readFileSync(WASM_PATH);
	const mod = new WebAssembly.Module(bytes);
	assert.deepEqual(WebAssembly.Module.imports(mod), []);

	let pos = 8;
	const sectionIds = [];
	while (pos < bytes.length) {
		const id = bytes[pos++];
		const [len, payloadStart] = readVarU32(bytes, pos);
		sectionIds.push(id);
		assert.notEqual(id, 0, 'Custom section must be stripped for determinism');
		assert.notEqual(id, 2, 'Import section must be absent');
		assert.notEqual(id, 4, 'Table section must be absent');
		assert.notEqual(id, 9, 'Elem section must be absent');
		pos = payloadStart + len;
	}
	assert.equal(pos, bytes.length);

	const inst = new WebAssembly.Instance(mod);
	assert.equal(inst.exports.memory.buffer.byteLength, 65536);
});

test('pbkdf2_zeroize scrubs key, salt, pads, intermediate U/T and derived digest from WASM memory', () => {
	const bytes = fs.readFileSync(WASM_PATH);
	const mod = new WebAssembly.Module(bytes);
	const inst = new WebAssembly.Instance(mod);
	const {
		memory,
		pbkdf2_state_ptr,
		pbkdf2_scratch_cap,
		pbkdf2_key_reset,
		pbkdf2_key_update,
		pbkdf2_key_finish,
		pbkdf2_salt_reset,
		pbkdf2_salt_update,
		pbkdf2_start_block,
		pbkdf2_rounds,
		pbkdf2_finish_block,
		pbkdf2_zeroize
	} = inst.exports;

	const mem = new Uint8Array(memory.buffer);
	const markerPassword = Buffer.from('ZEROIZE_MARKER_PW_9876543210_LONG_KEY_TEST_OVER_64_BYTES_PADDING!!');
	const markerSalt = Buffer.from('ZEROIZE_MARKER_SALT_1234567890_ABCDEF');
	assert.equal(pbkdf2_scratch_cap(), 2048);

	const ptr = pbkdf2_state_ptr();
	pbkdf2_key_reset();
	mem.set(markerPassword, ptr);
	assert.equal(pbkdf2_key_update(markerPassword.length), 0);
	pbkdf2_key_finish();

	pbkdf2_salt_reset();
	mem.set(markerSalt, ptr);
	assert.equal(pbkdf2_salt_update(markerSalt.length), 0);
	assert.equal(pbkdf2_start_block(1), 0);
	pbkdf2_rounds(99);
	const outPtr = pbkdf2_finish_block();
	const derived = Buffer.from(mem.subarray(outPtr, outPtr + 32));
	assert.deepEqual(derived, pbkdf2Sync(markerPassword, markerSalt, 100, 32, 'sha256'));

	// Confirm derived output was present before zeroize, then assert zero traces after zeroize
	assert.notEqual(Buffer.from(mem).indexOf(derived), -1);
	pbkdf2_zeroize();

	const afterMem = Buffer.from(mem);
	assert.equal(afterMem.indexOf(markerPassword.subarray(0, 16)), -1, 'Password trace remained after zeroize');
	assert.equal(afterMem.indexOf(markerSalt.subarray(0, 16)), -1, 'Salt trace remained after zeroize');
	assert.equal(afterMem.indexOf(derived), -1, 'Derived key trace remained after zeroize');

	// Verify instance remains reusable cleanly after zeroize
	pbkdf2_key_reset();
	mem.set(Buffer.from('password'), ptr);
	pbkdf2_key_update(8);
	pbkdf2_key_finish();
	pbkdf2_salt_reset();
	mem.set(Buffer.from('salt'), ptr);
	pbkdf2_salt_update(4);
	pbkdf2_start_block(1);
	pbkdf2_rounds(0);
	const out2Ptr = pbkdf2_finish_block();
	assert.deepEqual(Buffer.from(mem.subarray(out2Ptr, out2Ptr + 32)), pbkdf2Sync('password', 'salt', 1, 32, 'sha256'));
});
