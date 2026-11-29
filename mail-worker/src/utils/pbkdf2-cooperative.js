import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha256.js';

const SHA256_K = new Int32Array([
	0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
	0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
	0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
	0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
	0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
	0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
	0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
	0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

const SHA256_IV = new Int32Array([
	0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
	0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
]);

const WASM_SLICE_ROUNDS = 65536;

let wasmModulePromise = null;

function loadWasmModule() {
	if (!wasmModulePromise) {
		wasmModulePromise = import('./pbkdf2-sha256.wasm')
			.then((mod) => {
				const candidate = mod?.default ?? mod;
				return candidate instanceof WebAssembly.Module ? candidate : null;
			})
			.catch(async () => {
				try {
					const { readFileSync } = await import('node:fs');
					const bytes = readFileSync(new URL('./pbkdf2-sha256.wasm', import.meta.url));
					return new WebAssembly.Module(bytes);
				} catch {
					return null;
				}
			});
	}
	return wasmModulePromise;
}

function compressPadBlock64(block64, outState8) {
	const W = new Int32Array(64);
	const dv = new DataView(block64.buffer, block64.byteOffset, 64);
	for (let i = 0; i < 16; i++) W[i] = dv.getInt32(i * 4, false);
	for (let i = 16; i < 64; i++) {
		const w15 = W[i - 15];
		const w2 = W[i - 2];
		const s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3);
		const s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10);
		W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
	}
	let a = SHA256_IV[0], b = SHA256_IV[1], c = SHA256_IV[2], d = SHA256_IV[3];
	let e = SHA256_IV[4], f = SHA256_IV[5], g = SHA256_IV[6], h = SHA256_IV[7];
	for (let i = 0; i < 64; i++) {
		const s1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
		const ch = g ^ (e & (f ^ g));
		const t1 = (h + s1 + ch + SHA256_K[i] + W[i]) | 0;
		const s0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
		const maj = (a & b) | (c & (a | b));
		const t2 = (s0 + maj) | 0;
		h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
	}
	outState8[0] = (SHA256_IV[0] + a) | 0;
	outState8[1] = (SHA256_IV[1] + b) | 0;
	outState8[2] = (SHA256_IV[2] + c) | 0;
	outState8[3] = (SHA256_IV[3] + d) | 0;
	outState8[4] = (SHA256_IV[4] + e) | 0;
	outState8[5] = (SHA256_IV[5] + f) | 0;
	outState8[6] = (SHA256_IV[6] + g) | 0;
	outState8[7] = (SHA256_IV[7] + h) | 0;
	W.fill(0);
}

async function pbkdf2Sha256Wasm(wasmModule, password, salt, iterations) {
	const inst = new WebAssembly.Instance(wasmModule);
	const mem = new Int32Array(inst.exports.memory.buffer);
	const keyBlock = new Uint8Array(64);
	const ipad = new Uint8Array(64);
	const opad = new Uint8Array(64);
	const saltBlock = new Uint8Array(salt.length + 4);
	const result = new Uint8Array(32);

	try {
		if (password.length > 64) {
			keyBlock.set(new Uint8Array(await crypto.subtle.digest('SHA-256', password)));
		} else {
			keyBlock.set(password);
		}
		for (let i = 0; i < 64; i++) {
			ipad[i] = keyBlock[i] ^ 0x36;
			opad[i] = keyBlock[i] ^ 0x5c;
		}
		compressPadBlock64(ipad, mem.subarray(0, 8));
		compressPadBlock64(opad, mem.subarray(8, 16));

		const hmacKey = await crypto.subtle.importKey(
			'raw',
			keyBlock,
			{ name: 'HMAC', hash: 'SHA-256' },
			false,
			['sign']
		);
		saltBlock.set(salt);
		saltBlock[salt.length + 3] = 1;
		const u1Buf = await crypto.subtle.sign('HMAC', hmacKey, saltBlock);
		const u1Dv = new DataView(u1Buf);
		for (let k = 0; k < 8; k++) {
			const w = u1Dv.getInt32(k * 4, false);
			mem[16 + k] = w;
			mem[24 + k] = w;
		}
		new Uint8Array(u1Buf).fill(0);

		let remaining = iterations - 1;
		while (remaining > 0) {
			const slice = Math.min(remaining, WASM_SLICE_ROUNDS);
			inst.exports.pbkdf2_rounds(slice);
			remaining -= slice;
			if (remaining > 0) {
				await new Promise(resolve => setTimeout(resolve, 0));
			}
		}

		const outDv = new DataView(result.buffer);
		for (let k = 0; k < 8; k++) {
			outDv.setInt32(k * 4, mem[24 + k], false);
		}
		return result;
	} catch (err) {
		result.fill(0);
		throw err;
	} finally {
		mem.fill(0, 0, 48);
		keyBlock.fill(0);
		ipad.fill(0);
		opad.fill(0);
		saltBlock.fill(0);
	}
}

async function pbkdf2Sha256NobleFallback(password, salt, iterations) {
	const prf = hmac.create(sha256, password);
	const salted = prf.clone().update(salt);
	const block = new Uint8Array([0, 0, 0, 1]);
	const u = new Uint8Array(32);
	const result = new Uint8Array(32);
	let working;
	try {
		working = salted.clone();
		working.update(block).digestInto(u);
		result.set(u);
		for (let i = 1; i < iterations; i++) {
			working = prf._cloneInto(working);
			working.update(u).digestInto(u);
			for (let j = 0; j < result.length; j++) result[j] ^= u[j];
			if (i % 2048 === 0) await new Promise(resolve => setTimeout(resolve, 0));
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
		block.fill(0);
	}
}

/** RFC 8018 PBKDF2-HMAC-SHA256, one 32-byte block, Wasm-accelerated with bounded cooperative slices. */
export async function pbkdf2Sha256Cooperative(password, salt, iterations) {
	if (!(password instanceof Uint8Array) || !(salt instanceof Uint8Array)
		|| !Number.isSafeInteger(iterations) || iterations < 1 || iterations > 840000) {
		throw new TypeError('Invalid PBKDF2 input');
	}
	const wasmModule = await loadWasmModule();
	if (wasmModule) {
		return pbkdf2Sha256Wasm(wasmModule, password, salt, iterations);
	}
	return pbkdf2Sha256NobleFallback(password, salt, iterations);
}
