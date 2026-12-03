#!/usr/bin/env node
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { withLocalStack } from '../tests/helpers/local-stack.mjs';
import { pbkdf2Sha256Cooperative } from '../mail-worker/src/utils/pbkdf2-cooperative.js';

const require = createRequire(new URL('../mail-worker/package.json', import.meta.url));
const { pbkdf2 } = require('@noble/hashes/pbkdf2.js');
const { sha256 } = require('@noble/hashes/sha256.js');

const CONCURRENCY = Number(process.env.BENCH_CONCURRENCY || 4);
const SAMPLES = Number(process.env.BENCH_SAMPLES || 20);
const ITERATIONS = 210000;

function percentile(sorted, p) {
	if (!sorted.length) return 0;
	const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
	return Number(sorted[idx].toFixed(2));
}

async function runConcurrentBench(total, concurrency, fn) {
	const latencies = [];
	let errors = 0;
	for (let offset = 0; offset < total; offset += concurrency) {
		const batchSize = Math.min(concurrency, total - offset);
		await Promise.all(Array.from({ length: batchSize }, async (_, i) => {
			const idx = offset + i;
			const start = performance.now();
			try {
				await fn(idx);
				latencies.push(performance.now() - start);
			} catch (_) {
				errors++;
			}
		}));
	}
	latencies.sort((a, b) => a - b);
	return {
		concurrency,
		samples: total,
		p50Ms: percentile(latencies, 50),
		p95Ms: percentile(latencies, 95),
		minMs: latencies.length ? Number(latencies[0].toFixed(2)) : 0,
		maxMs: latencies.length ? Number(latencies[latencies.length - 1].toFixed(2)) : 0,
		errors
	};
}

async function callJson(base, path, options = {}) {
	const res = await fetch(base + path, {
		...options,
		headers: {
			...(options.body ? { 'content-type': 'application/json' } : {}),
			...(options.headers || {})
		},
		signal: AbortSignal.timeout(30000)
	});
	const text = await res.text();
	let json = null;
	try { json = JSON.parse(text); } catch (_) {}
	return { status: res.status, text, json };
}

const workerdLoginStats = await withLocalStack(async ({ base, jwtSecret }) => {
	const initRes = await callJson(base, '/api/init', {
		method: 'POST',
		headers: { 'x-init-secret': jwtSecret }
	});
	if (initRes.status !== 200) {
		throw new Error(`Init failed (${initRes.status}): ${initRes.text.slice(0, 200)}`);
	}
	const pwdMatch = initRes.text.match(/Initial admin password:\s*(\S+)/);
	if (!pwdMatch) {
		throw new Error(`Missing initial admin password in init output`);
	}
	const adminLogin = await callJson(base, '/api/login', {
		method: 'POST',
		body: JSON.stringify({ email: 'admin@example.com', password: pwdMatch[1] })
	});
	const adminToken = adminLogin.json?.data?.token;
	if (!adminToken) {
		throw new Error(`Admin login failed: ${adminLogin.text.slice(0, 200)}`);
	}

	const rolesRes = await callJson(base, '/api/role/list', {
		headers: { token: adminToken }
	});
	const ordinaryRole = (rolesRes.json?.data || []).find(r => r.roleCode === 'user_base') || rolesRes.json?.data?.[0];
	if (!ordinaryRole?.roleId) {
		throw new Error(`Failed to resolve ordinary roleId`);
	}

	const benchUsers = [];
	for (let i = 0; i < CONCURRENCY; i++) {
		const email = `bench-210k-${i}-${randomUUID().slice(0, 8)}@example.com`;
		const password = `Bench210k-${randomUUID()}`;
		const addRes = await callJson(base, '/api/user/add', {
			method: 'POST',
			headers: { token: adminToken },
			body: JSON.stringify({ email, password, type: ordinaryRole.roleId, name: `bench-${i}` })
		});
		if (addRes.json?.code !== 200) {
			throw new Error(`Failed to seed bench user ${email}: ${addRes.text.slice(0, 200)}`);
		}
		benchUsers.push({ email, password });
	}

	// Warm-up one login per worker path
	await callJson(base, '/api/login', {
		method: 'POST',
		body: JSON.stringify(benchUsers[0])
	});

	return await runConcurrentBench(SAMPLES, CONCURRENCY, async (idx) => {
		const u = benchUsers[idx % benchUsers.length];
		const res = await callJson(base, '/api/login', {
			method: 'POST',
			body: JSON.stringify({ email: u.email, password: u.password })
		});
		if (res.status !== 200 || res.json?.code !== 200 || !res.json?.data?.token) {
			throw new Error(`Login failed (${res.status}): ${res.text.slice(0, 200)}`);
		}
	});
});

const enc = new TextEncoder();
const pwBytes = enc.encode('Bench210k-Sample-Password-01');
const saltBytes = enc.encode('ZmUlWbNgsFel3E0oxnPHcA==');

const wasmKernelStats = await runConcurrentBench(SAMPLES, CONCURRENCY, async () => {
	await pbkdf2Sha256Cooperative(pwBytes, saltBytes, ITERATIONS, 32);
});

const nobleControlStats = await runConcurrentBench(SAMPLES, CONCURRENCY, async () => {
	pbkdf2(sha256, pwBytes, saltBytes, { c: ITERATIONS, dkLen: 32 });
});

const report = {
	ok: workerdLoginStats.errors === 0 && wasmKernelStats.errors === 0 && nobleControlStats.errors === 0,
	runtime: 'local-workerd-http',
	iterations: ITERATIONS,
	concurrency: CONCURRENCY,
	samples: SAMPLES,
	controlImpl: '@noble/hashes pbkdf2-sha256',
	results: {
		workerdPostApiLogin210k: workerdLoginStats,
		wasmCooperative210k: wasmKernelStats,
		nobleHashes210kControl: nobleControlStats
	}
};

console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
