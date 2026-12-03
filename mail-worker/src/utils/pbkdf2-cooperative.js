import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha256.js';

// Yields roughly every ~45ms in Wasm while avoiding inner-loop stalls.
const WASM_SLICE_ROUNDS = 65536;
const MAX_PBKDF2_ITERATIONS = 840000;
const MAX_PBKDF2_DK_LEN = 4096;

let wasmModulePromise = null;

function loadWasmModule() {
	if (!wasmModulePromise) {
		wasmModulePromise = import('./pbkdf2-sha256.wasm')
			.then(mod => mod.default ?? mod, () => null)
			.then(async candidate => {
				if (candidate instanceof WebAssembly.Module) return candidate;
				// workerd supplies a compiled Module. Node 24 imports an instance
				// namespace, whose shared memory cannot serve independent requests.
				try {
					const { readFile } = await import('node:fs/promises');
					const bytes = await readFile(new URL('./pbkdf2-sha256.wasm', import.meta.url));
					return await WebAssembly.compile(bytes);
				} catch {
					return null;
				}
			});
	}
	return wasmModulePromise;
}

export async function pbkdf2Backend() {
	return await loadWasmModule() ? 'wasm' : 'noble-fallback';
}

function writeChunked(memU8, ptr, cap, data, updateFn) {
	if (!data.length) return;
	for (let offset = 0; offset < data.length; offset += cap) {
		const chunk = data.subarray(offset, Math.min(offset + cap, data.length));
		memU8.set(chunk, ptr);
		const rc = updateFn(chunk.length);
		if (rc !== 0) {
			throw new Error(`WASM PBKDF2 update failed with code ${rc}`);
		}
	}
}

async function pbkdf2Sha256Wasm(wasmModule, password, salt, iterations, dkLen) {
	const inst = new WebAssembly.Instance(wasmModule);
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

	const scratchPtr = pbkdf2_state_ptr();
	const scratchCap = pbkdf2_scratch_cap();
	const memU8 = new Uint8Array(memory.buffer);
	const output = new Uint8Array(dkLen);

	try {
		pbkdf2_key_reset();
		writeChunked(memU8, scratchPtr, scratchCap, password, pbkdf2_key_update);
		pbkdf2_key_finish();

		pbkdf2_salt_reset();
		writeChunked(memU8, scratchPtr, scratchCap, salt, pbkdf2_salt_update);

		const blockCount = Math.ceil(dkLen / 32);
		let outOffset = 0;
		for (let blockIndex = 1; blockIndex <= blockCount; blockIndex += 1) {
			const rc = pbkdf2_start_block(blockIndex);
			if (rc !== 0) {
				throw new Error(`WASM PBKDF2 block init failed with code ${rc}`);
			}
			let remaining = iterations - 1;
			while (remaining > 0) {
				const slice = remaining > WASM_SLICE_ROUNDS ? WASM_SLICE_ROUNDS : remaining;
				pbkdf2_rounds(slice);
				remaining -= slice;
				if (remaining > 0) {
					await new Promise(resolve => setTimeout(resolve, 0));
				}
			}
			const tPtr = pbkdf2_finish_block();
			const copyLen = Math.min(32, dkLen - outOffset);
			output.set(memU8.subarray(tPtr, tPtr + copyLen), outOffset);
			outOffset += copyLen;
		}
		return output;
	} catch (error) {
		output.fill(0);
		throw error;
	} finally {
		pbkdf2_zeroize();
	}
}

async function pbkdf2Sha256NobleFallback(password, salt, iterations, dkLen) {
	const prf = hmac.create(sha256, password);
	const salted = prf.clone().update(salt);
	const block = new Uint8Array(4);
	const u = new Uint8Array(32);
	const t = new Uint8Array(32);
	const result = new Uint8Array(dkLen);
	let working;
	try {
		const blockCount = Math.ceil(dkLen / 32);
		let outOffset = 0;
		for (let blockIndex = 1; blockIndex <= blockCount; blockIndex += 1) {
			block[0] = (blockIndex >>> 24) & 0xff;
			block[1] = (blockIndex >>> 16) & 0xff;
			block[2] = (blockIndex >>> 8) & 0xff;
			block[3] = blockIndex & 0xff;

			working = salted.clone();
			working.update(block).digestInto(u);
			t.set(u);
			for (let i = 1; i < iterations; i++) {
				working = prf._cloneInto(working);
				working.update(u).digestInto(u);
				for (let j = 0; j < 32; j++) t[j] ^= u[j];
				if (i % 2048 === 0) await new Promise(resolve => setTimeout(resolve, 0));
			}
			const copyLen = Math.min(32, dkLen - outOffset);
			result.set(t.subarray(0, copyLen), outOffset);
			outOffset += copyLen;
		}
		return result;
	} catch (error) {
		result.fill(0);
		throw error;
	} finally {
		prf.destroy();
		salted.destroy();
		working?.destroy();
		u.fill(0);
		t.fill(0);
		block.fill(0);
	}
}

/** RFC 8018 PBKDF2-HMAC-SHA256, reproducible RustCrypto sha2 Wasm-accelerated with bounded cooperative slices. */
export async function pbkdf2Sha256Cooperative(password, salt, iterations, dkLen = 32) {
	if (!(password instanceof Uint8Array) || !(salt instanceof Uint8Array)
		|| !Number.isSafeInteger(iterations) || iterations < 1 || iterations > MAX_PBKDF2_ITERATIONS
		|| !Number.isSafeInteger(dkLen) || dkLen < 1 || dkLen > MAX_PBKDF2_DK_LEN) {
		throw new TypeError('Invalid PBKDF2 input');
	}
	const wasmModule = await loadWasmModule();
	if (wasmModule) {
		return pbkdf2Sha256Wasm(wasmModule, password, salt, iterations, dkLen);
	}
	return pbkdf2Sha256NobleFallback(password, salt, iterations, dkLen);
}
