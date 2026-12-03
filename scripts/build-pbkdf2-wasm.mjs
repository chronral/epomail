#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CRATE_DIR = path.join(ROOT_DIR, 'mail-worker', 'wasm', 'pbkdf2-sha256');
const DEFAULT_OUT = path.join(ROOT_DIR, 'mail-worker', 'src', 'utils', 'pbkdf2-sha256.wasm');
const EXPECTED_RUST_VERSION = '1.96.0';
const EXPECTED_RUST_COMMIT = 'ac68faa20c58cbccd01ee7208bf3b6e93a7d7f96';
const PINNED_RUSTC_SHA256 = Object.freeze({
	'x86_64-unknown-linux-gnu': 'ba4b837efb6612dfa8d941c5a72b8a50d1d03a0f36216743b173949aa8d9eb75'
});
const EXPECTED_EXPORTS = [
	'memory',
	'pbkdf2_state_ptr',
	'pbkdf2_scratch_cap',
	'pbkdf2_t_ptr',
	'pbkdf2_key_reset',
	'pbkdf2_key_update',
	'pbkdf2_key_finish',
	'pbkdf2_salt_reset',
	'pbkdf2_salt_update',
	'pbkdf2_start_block',
	'pbkdf2_rounds',
	'pbkdf2_finish_block',
	'pbkdf2_zeroize'
];

function parseArgs(argv) {
	let check = false;
	let out = DEFAULT_OUT;
	let offline = true;
	for (let i = 0; i < argv.length; i += 1) {
		const arg = argv[i];
		if (arg === '--check') {
			check = true;
		} else if (arg === '--out') {
			out = path.resolve(argv[++i] || '');
		} else if (arg === '--allow-online') {
			offline = false;
		} else {
			throw new Error(`Unknown argument: ${arg}`);
		}
	}
	return { check, out, offline };
}

function runOrThrow(cmd, args, options = {}) {
	const res = spawnSync(cmd, args, { encoding: 'utf8', ...options });
	if (res.status !== 0) {
		const detail = [res.stdout, res.stderr].filter(Boolean).join('\n');
		throw new Error(`Command failed (${cmd} ${args.join(' ')}):\n${detail}`);
	}
	return res.stdout;
}

function resolvePinnedRustToolchain() {
	if (process.env.RUSTUP_TOOLCHAIN) {
		const ver = runOrThrow('rustc', ['--version', '--verbose'], { env: process.env });
		if (!ver.includes(`release: ${EXPECTED_RUST_VERSION}`)) {
			throw new Error(`RUSTUP_TOOLCHAIN=${process.env.RUSTUP_TOOLCHAIN} is not Rust ${EXPECTED_RUST_VERSION}:\n${ver}`);
		}
		return process.env.RUSTUP_TOOLCHAIN;
	}

	const list = spawnSync('rustup', ['toolchain', 'list'], { encoding: 'utf8' });
	if (list.status === 0) {
		const lines = list.stdout.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
		const exactNamed = lines.find(line => line.startsWith(`${EXPECTED_RUST_VERSION}-`) || line === EXPECTED_RUST_VERSION);
		if (exactNamed) {
			const ver = runOrThrow('rustc', ['--version', '--verbose'], {
				env: { ...process.env, RUSTUP_TOOLCHAIN: EXPECTED_RUST_VERSION }
			});
			if (ver.includes(`release: ${EXPECTED_RUST_VERSION}`)) {
				return EXPECTED_RUST_VERSION;
			}
		}
		for (const line of lines) {
			const candidate = line.split(/\s+/)[0];
			const probe = spawnSync('rustc', ['--version', '--verbose'], {
				encoding: 'utf8',
				env: { ...process.env, RUSTUP_TOOLCHAIN: candidate }
			});
			if (probe.status === 0 && probe.stdout.includes(`release: ${EXPECTED_RUST_VERSION}`)) {
				return candidate;
			}
		}
	}

	const ver = runOrThrow('rustc', ['--version', '--verbose']);
	if (!ver.includes(`release: ${EXPECTED_RUST_VERSION}`)) {
		throw new Error(`Expected Rust ${EXPECTED_RUST_VERSION}, found:\n${ver}`);
	}
	return null;
}

function readVarU32(bytes, offset) {
	let result = 0;
	let shift = 0;
	let pos = offset;
	while (pos < bytes.length) {
		const byte = bytes[pos++];
		result |= (byte & 0x7f) << shift;
		if ((byte & 0x80) === 0) return [result >>> 0, pos];
		shift += 7;
	}
	throw new Error('Truncated LEB128 integer in WASM');
}

function stripCustomSectionsAndValidate(rawBytes) {
	if (rawBytes.length < 8 ||
		rawBytes[0] !== 0x00 || rawBytes[1] !== 0x61 || rawBytes[2] !== 0x73 || rawBytes[3] !== 0x6d ||
		rawBytes[4] !== 0x01 || rawBytes[5] !== 0x00 || rawBytes[6] !== 0x00 || rawBytes[7] !== 0x00) {
		throw new Error('Invalid WASM magic/version header');
	}

	const outChunks = [rawBytes.subarray(0, 8)];
	let pos = 8;
	const foundExports = new Set();
	const foundSectionIds = [];

	while (pos < rawBytes.length) {
		const id = rawBytes[pos++];
		const [size, payloadStart] = readVarU32(rawBytes, pos);
		const payloadEnd = payloadStart + size;
		if (payloadEnd > rawBytes.length) {
			throw new Error(`WASM section ${id} overflows binary`);
		}
		const payload = rawBytes.subarray(payloadStart, payloadEnd);
		foundSectionIds.push(id);

		if (id === 0) {
			// Strip custom sections (name, producers, target_features, debug metadata) for determinism.
			pos = payloadEnd;
			continue;
		}
		if (id === 2) {
			const [importCount] = readVarU32(payload, 0);
			if (importCount > 0) {
				throw new Error(`WASM must have zero imports; found ${importCount}`);
			}
		}
		if (id === 4 || id === 9) {
			const [count] = readVarU32(payload, 0);
			if (count > 0) {
				throw new Error(`WASM must not define table/elem section (id=${id}, count=${count})`);
			}
		}
		if (id === 5) {
			let p = 0;
			const [memCount, p1] = readVarU32(payload, p);
			p = p1;
			if (memCount !== 1) throw new Error(`Expected exactly 1 WASM memory, found ${memCount}`);
			const flags = payload[p++];
			const [initial, p2] = readVarU32(payload, p);
			p = p2;
			const [maximum] = (flags & 0x01) ? readVarU32(payload, p) : [null];
			if ((flags & 0x01) === 0 || initial !== 1 || maximum !== 1) {
				throw new Error(`Expected fixed 64KiB WASM memory (min=1,max=1); got flags=${flags}, min=${initial}, max=${maximum}`);
			}
		}
		if (id === 7) {
			let p = 0;
			const [expCount, p1] = readVarU32(payload, p);
			p = p1;
			for (let i = 0; i < expCount; i += 1) {
				const [nameLen, nameStart] = readVarU32(payload, p);
				const nameEnd = nameStart + nameLen;
				const name = Buffer.from(payload.subarray(nameStart, nameEnd)).toString('utf8');
				foundExports.add(name);
				p = nameEnd + 1; // kind
				const [, nextPos] = readVarU32(payload, p);
				p = nextPos;
			}
		}

		// Preserve section byte slice (id + varuint size + payload).
		outChunks.push(rawBytes.subarray(pos - 1, payloadEnd));
		pos = payloadEnd;
	}

	for (const expected of EXPECTED_EXPORTS) {
		if (!foundExports.has(expected)) {
			throw new Error(`Missing required WASM export: ${expected}`);
		}
	}

	const stripped = Buffer.concat(outChunks);
	const mod = new WebAssembly.Module(stripped);
	const modImports = WebAssembly.Module.imports(mod);
	if (modImports.length !== 0) {
		throw new Error(`WebAssembly.Module.imports non-empty: ${JSON.stringify(modImports)}`);
	}
	const modCustom = [
		...WebAssembly.Module.customSections(mod, 'name'),
		...WebAssembly.Module.customSections(mod, 'producers'),
		...WebAssembly.Module.customSections(mod, 'target_features')
	];
	if (modCustom.length !== 0) {
		throw new Error('Custom sections unexpectedly present after strip');
	}
	return { stripped, exports: [...foundExports].sort(), sectionIds: foundSectionIds };
}

function buildIsolated(toolchain, { offline, saltTag }) {
	const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), `epomail-pbkdf2-wasm-${saltTag}-`));
	try {
		const copyCrate = path.join(tmpRoot, 'crate-src');
		const targetDir = path.join(tmpRoot, 'target-out');
		fs.mkdirSync(path.join(copyCrate, 'src'), { recursive: true });
		for (const rel of ['Cargo.toml', 'Cargo.lock', 'src/lib.rs']) {
			fs.copyFileSync(path.join(CRATE_DIR, rel), path.join(copyCrate, rel));
		}

		const cargoHome = process.env.CARGO_HOME || path.join(os.homedir(), '.cargo');
		const rustVerInfo = runOrThrow('rustc', ['--version', '--verbose'], {
			env: { ...process.env, ...(toolchain ? { RUSTUP_TOOLCHAIN: toolchain } : {}) }
		});
		const commitHash = (/^commit-hash:\s*(\S+)/m.exec(rustVerInfo) || [])[1] || '';
		const remaps = [
			`--remap-path-prefix=${copyCrate}=/epomail-src`,
			`--remap-path-prefix=${cargoHome}=/cargo-home`,
			commitHash ? `--remap-path-prefix=/rustc/${commitHash}=/rustc` : '',
			'-C link-arg=-z',
			'-C link-arg=stack-size=32768',
			'-C link-arg=--initial-memory=65536',
			'-C link-arg=--max-memory=65536',
			'-C linker-plugin-lto=no'
		].filter(Boolean).join(' ');

		const envVars = {
			...process.env,
			...(toolchain ? { RUSTUP_TOOLCHAIN: toolchain } : {}),
			CARGO_INCREMENTAL: '0',
			RUSTFLAGS: remaps
		};

		const cargoArgs = [
			'build',
			'--release',
			'--target',
			'wasm32-unknown-unknown',
			'--locked',
			...(offline ? ['--offline'] : []),
			'--target-dir',
			targetDir
		];
		runOrThrow('cargo', cargoArgs, { cwd: copyCrate, env: envVars });

		const builtPath = path.join(targetDir, 'wasm32-unknown-unknown', 'release', 'epomail_pbkdf2_sha256.wasm');
		const rawBytes = fs.readFileSync(builtPath);
		const parsed = stripCustomSectionsAndValidate(rawBytes);
		const sha256 = createHash('sha256').update(parsed.stripped).digest('hex');
		return { ...parsed, sha256 };
	} finally {
		fs.rmSync(tmpRoot, { recursive: true, force: true });
	}
}

function verifyPinnedToolchainIntegrity(toolchain) {
	const env = { ...process.env, ...(toolchain ? { RUSTUP_TOOLCHAIN: toolchain } : {}) };
	const ver = runOrThrow('rustc', ['--version', '--verbose'], { env });
	if (!ver.includes(`release: ${EXPECTED_RUST_VERSION}`)) {
		throw new Error(`Expected Rust ${EXPECTED_RUST_VERSION}, got:\n${ver}`);
	}
	const commitHash = (/^commit-hash:\s*(\S+)/m.exec(ver) || [])[1] || '';
	if (commitHash !== EXPECTED_RUST_COMMIT) {
		throw new Error(`Expected rustc commit-hash ${EXPECTED_RUST_COMMIT}, got ${commitHash || '(missing)'}`);
	}
	const host = (/^host:\s*(\S+)/m.exec(ver) || [])[1] || '';
	let rustcBin = '';
	const rustupWhich = spawnSync('rustup', ['which', 'rustc'], { encoding: 'utf8', env });
	if (rustupWhich.status === 0 && rustupWhich.stdout.trim()) {
		rustcBin = rustupWhich.stdout.trim();
	} else {
		const sysWhich = runOrThrow('which', ['rustc'], { env }).trim();
		rustcBin = fs.realpathSync(sysWhich);
	}
	const rustcSha256 = createHash('sha256').update(fs.readFileSync(rustcBin)).digest('hex');
	const expectedBinarySha = PINNED_RUSTC_SHA256[host];
	if (expectedBinarySha && rustcSha256 !== expectedBinarySha) {
		throw new Error(`rustc binary SHA-256 mismatch for ${host}: expected ${expectedBinarySha}, got ${rustcSha256}`);
	}
	return { host, commitHash, rustcSha256 };
}

function verifyCargoLockChecksums() {
	const lockRaw = fs.readFileSync(path.join(CRATE_DIR, 'Cargo.lock'), 'utf8');
	const packages = lockRaw.split('[[package]]').slice(1);
	let externalCount = 0;
	for (const block of packages) {
		const name = (/^name\s*=\s*"([^"]+)"/m.exec(block) || [])[1];
		if (!name || name === 'epomail-pbkdf2-sha256') continue;
		const checksum = (/^checksum\s*=\s*"([0-9a-f]{64})"/m.exec(block) || [])[1];
		if (!checksum) {
			throw new Error(`Cargo.lock package ${name} is missing a 64-hex SHA-256 checksum`);
		}
		externalCount++;
	}
	return externalCount;
}

const args = parseArgs(process.argv.slice(2));
const toolchain = resolvePinnedRustToolchain();
const toolchainInfo = verifyPinnedToolchainIntegrity(toolchain);
const cargoLockCrates = verifyCargoLockChecksums();
const firstBuild = buildIsolated(toolchain, { offline: args.offline, saltTag: 'a' });

if (args.check) {
	const secondBuild = buildIsolated(toolchain, { offline: args.offline, saltTag: 'b-repro' });
	if (!firstBuild.stripped.equals(secondBuild.stripped)) {
		throw new Error(`Non-deterministic WASM rebuild detected: ${firstBuild.sha256} !== ${secondBuild.sha256}`);
	}
	if (!fs.existsSync(args.out)) {
		throw new Error(`Committed WASM missing at ${args.out}`);
	}
	const committed = fs.readFileSync(args.out);
	stripCustomSectionsAndValidate(committed);
	const committedHash = createHash('sha256').update(committed).digest('hex');
	if (!committed.equals(firstBuild.stripped)) {
		throw new Error(
			`Committed WASM does not match deterministic Rust ${EXPECTED_RUST_VERSION} build!\n` +
			`  committed: ${committedHash} (${committed.length} bytes)\n` +
			`  rebuilt:   ${firstBuild.sha256} (${firstBuild.stripped.length} bytes)`
		);
	}
	console.log(JSON.stringify({
		ok: true,
		mode: 'check',
		rustc: EXPECTED_RUST_VERSION,
		toolchain: toolchain || 'default',
		host: toolchainInfo.host,
		commitHash: toolchainInfo.commitHash,
		rustcSha256: toolchainInfo.rustcSha256,
		cargoLockCrates,
		sizeBytes: committed.length,
		sha256: committedHash,
		exports: firstBuild.exports
	}, null, 2));
} else {
	fs.mkdirSync(path.dirname(args.out), { recursive: true });
	fs.writeFileSync(args.out, firstBuild.stripped);
	console.log(JSON.stringify({
		ok: true,
		mode: 'build',
		out: args.out,
		rustc: EXPECTED_RUST_VERSION,
		toolchain: toolchain || 'default',
		host: toolchainInfo.host,
		commitHash: toolchainInfo.commitHash,
		rustcSha256: toolchainInfo.rustcSha256,
		cargoLockCrates,
		sizeBytes: firstBuild.stripped.length,
		sha256: firstBuild.sha256,
		exports: firstBuild.exports
	}, null, 2));
}
