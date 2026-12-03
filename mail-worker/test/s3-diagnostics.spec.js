import { describe, expect, it, vi } from 'vitest';
import { env } from 'cloudflare:test';
import s3 from '../src/service/s3-service.js';
import storageScanService from '../src/service/storage-scan-service.js';
import settingService from '../src/service/setting-service.js';
import r2Service from '../src/service/r2-service.js';
import userService from '../src/service/user-service.js';
import signer from '../src/utils/s3-signer.js';
import { fetchMock } from 'cloudflare:test';

const config = { endpoint: 'https://93.184.216.34', region: 'us-east-1', bucket: 'test', accessKeyId: 'fixture', secretAccessKey: 'fixture' };

describe('S3 per-object results', () => {
	it('deserializes a real SDK DeleteObjects XML response inside workerd', async () => {
		const endpoint = 'https://s3.us-east-1.amazonaws.com';
		const xml = '<DeleteResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">' +
			'<Deleted><Key>ok</Key></Deleted><Error><Key>denied</Key><Code>AccessDenied</Code></Error></DeleteResult>';
		fetchMock.get(endpoint).intercept({ path: /^\/test\/?\?delete/, method: 'POST' })
			.reply(200, xml, { headers: { 'content-type': 'application/xml' } });
		await expect(s3.deleteObj(null, ['ok', 'denied'], { ...config, endpoint, forcePathStyle: true }))
			.rejects.toMatchObject({ failedObjects: [{ key: 'denied', code: 'AccessDenied' }] });
	});

	it('retries transient keys only and surfaces permanent errors on a mixed HTTP 200', async () => {
		const send = vi.fn().mockResolvedValueOnce({ Deleted: [{ Key: 'ok' }], Errors: [
			{ Key: 'busy', Code: 'SlowDown' }, { Key: 'denied', Code: 'AccessDenied' }
		] }).mockResolvedValueOnce({ Deleted: [{ Key: 'busy' }] });
		const client = { middlewareStack: { add() {} }, send };
		await expect(s3.deleteObj.call({ client: async () => client }, {}, ['ok', 'busy', 'denied'], config))
			.rejects.toMatchObject({ failedObjects: [{ key: 'denied', code: 'AccessDenied' }] });
		expect(send.mock.calls.map(([cmd]) => cmd.input.Delete.Objects.map(row => row.Key))).toEqual([['ok', 'busy', 'denied'], ['busy']]);
	});
	it('retains earlier permanent errors when the retry request itself fails', async () => {
		const send = vi.fn().mockResolvedValueOnce({ Errors: [
			{ Key: 'denied', Code: 'AccessDenied' }, { Key: 'busy', Code: 'RequestTimeoutException' }
		] }).mockRejectedValueOnce(Object.assign(new Error('unavailable'), { name: 'ServiceUnavailable' }));
		const client = { middlewareStack: { add() {} }, send };
		await expect(s3.deleteObj.call({ client: async () => client }, {}, ['denied', 'busy'], config))
			.rejects.toMatchObject({ failedObjects: [
				{ key: 'denied', code: 'AccessDenied' }, { key: 'busy', code: 'ServiceUnavailable' }
			] });
		expect(send.mock.calls[1][0].input.Delete.Objects).toEqual([{ Key: 'busy' }]);
	});
	it('stops after two transient retries', async () => {
		const send = vi.fn().mockResolvedValue({ Errors: [{ Key: 'busy', Code: 'ServiceUnavailable' }] });
		await expect(s3.deleteObj.call({ client: async () => ({ middlewareStack: { add() {} }, send }) }, {}, ['ok', 'busy'], config))
			.rejects.toThrow('ServiceUnavailable');
		expect(send).toHaveBeenCalledTimes(3);
	});
	it.each(['passed','failed'])('reports delete failure even when cleanup is %s', async cleanup => {
		let body;
		let deletes = 0;
		const send = async cmd => {
			if (cmd.constructor.name === 'PutObjectCommand') { body = cmd.input.Body; return {}; }
			if (cmd.constructor.name === 'GetObjectCommand') return { Body: { transformToString: async () => body } };
			if (++deletes === 1 || cleanup === 'failed') throw new Error('AccessDenied');
			return {};
		};
		const result = await s3.testConnection.call({ client: async () => ({ send }) }, config);
		expect(result.ok).toBe(false);
		expect(result.steps).toEqual({ write: 'passed', read: 'passed', sign: 'passed', delete: 'failed', cleanup });
		expect(deletes).toBe(2);
	});
	it('cleans up when reading and signing fail', async () => {
		vi.spyOn(signer, 'getPresignedUrl').mockRejectedValue(new Error('signing failed'));
		try {
			const send = vi.fn().mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('read failed')).mockResolvedValueOnce({});
			const result = await s3.testConnection.call({ client: async () => ({ send }) }, config);
			expect(result.steps).toEqual({ write: 'passed', read: 'failed', sign: 'failed', delete: 'passed', cleanup: 'passed' });
			expect(result.ok).toBe(false);
		} finally { vi.restoreAllMocks(); }
	});

	it('enforces cumulative deadlineMs and reserves cleanup budget on stalled PutObject', async () => {
		let cleanupSawActiveSignal = false;
		const send = vi.fn().mockImplementation((cmd, opts) => {
			if (cmd.constructor.name === 'PutObjectCommand') {
				return new Promise((_, reject) => {
					opts.abortSignal?.addEventListener('abort', () => reject(opts.abortSignal.reason || new Error('aborted')), { once: true });
				});
			}
			if (cmd.constructor.name === 'DeleteObjectCommand') {
				cleanupSawActiveSignal = Boolean(opts.abortSignal && !opts.abortSignal.aborted);
				return Promise.resolve({});
			}
			return Promise.resolve({});
		});
		const startedAt = Date.now();
		const result = await s3.testConnection.call({ client: async () => ({ send }) }, config, {
			deadlineMs: 120,
			cleanupReserveMs: 40
		});
		const elapsedMs = Date.now() - startedAt;
		expect(result.ok).toBe(false);
		expect(result.steps.write).toBe('failed');
		expect(result.steps.cleanup).toBe('passed');
		expect(cleanupSawActiveSignal).toBe(true);
		expect(elapsedMs).toBeLessThan(2000);
	});

	it('aborts stalled GetObject streaming body via step deadline and destroys stream cleanly', async () => {
		let destroyed = false;
		const send = vi.fn().mockImplementation((cmd) => {
			if (cmd.constructor.name === 'PutObjectCommand') return Promise.resolve({});
			if (cmd.constructor.name === 'GetObjectCommand') {
				return Promise.resolve({
					Body: {
						transformToString: () => new Promise(() => {}),
						destroy: () => { destroyed = true; }
					}
				});
			}
			return Promise.resolve({});
		});
		const startedAt = Date.now();
		const result = await s3.testConnection.call({ client: async () => ({ send }) }, config, {
			deadlineMs: 150,
			cleanupReserveMs: 50
		});
		expect(Date.now() - startedAt).toBeLessThan(2000);
		expect(result.ok).toBe(false);
		expect(result.steps.write).toBe('passed');
		expect(result.steps.read).toBe('failed');
		expect(result.steps.cleanup).toBe('passed');
		expect(destroyed).toBe(true);
	});

	it('cancels timed-out storageScanService S3 probe cleanly via AbortSignal', async () => {
		let observedOptions = null;
		let abortedOnTimeout = false;
		vi.spyOn(settingService, 'query').mockResolvedValue({
			storageProvider: 's3',
			bucket: 'test',
			endpoint: 'https://93.184.216.34',
			region: 'us-east-1',
			s3AccessKey: 'fixture',
			s3SecretKey: 'fixture'
		});
		vi.spyOn(r2Service, 'resolveStorage').mockResolvedValue({ type: 'S3', config: { endpoint: 'https://93.184.216.34' } });
		vi.spyOn(r2Service, 'storageType').mockResolvedValue('Backblaze B2 (S3)');
		vi.spyOn(s3, 'testConnection').mockImplementation(async (_cfg, opts) => {
			observedOptions = opts;
			return await new Promise((_, reject) => {
				opts?.signal?.addEventListener('abort', () => {
					abortedOnTimeout = true;
					reject(new Error('aborted by scan timeout'));
				}, { once: true });
			});
		});

		const stubStmt = {
			bind: () => stubStmt,
			first: async () => ({}),
			all: async () => ({ results: [] })
		};
		const stubCtx = {
			env: {
				kv: { list: async () => ({ keys: [], list_complete: true }) },
				db: { prepare: () => stubStmt }
			}
		};
		try {
			const scanRes = await storageScanService.scan(stubCtx);
			expect(observedOptions?.signal).toBeInstanceOf(AbortSignal);
			expect(observedOptions?.deadlineMs).toBeLessThanOrEqual(3000);
			expect(abortedOnTimeout).toBe(true);
			expect(scanRes.storage.s3.ok).toBe(false);
		} finally {
			vi.restoreAllMocks();
		}
	});

	it('aborts stalled ReadableStream response body, surfaces cleanup failure without hiding it, and verifies probe object state', async () => {
		const bucketObjects = new Map();
		const runProbeWithCleanupBehavior = async (cleanupFails) => {
			let bodyCanceled = false;
			const send = vi.fn().mockImplementation(async (cmd) => {
				if (cmd.constructor.name === 'PutObjectCommand') {
					bucketObjects.set(cmd.input.Key, cmd.input.Body);
					return {};
				}
				if (cmd.constructor.name === 'GetObjectCommand') {
					const stream = new ReadableStream({
						start(controller) {
							controller.enqueue(new TextEncoder().encode('{"partial":'));
						},
						cancel() {
							bodyCanceled = true;
						}
					});
					const resp = new Response(stream, { status: 200 });
					return {
						Body: {
							transformToString: () => resp.text(),
							cancel: () => stream.cancel().catch(() => { bodyCanceled = true; })
						}
					};
				}
				if (cmd.constructor.name === 'DeleteObjectCommand') {
					if (cleanupFails) throw new Error('Bucket DeleteObject 403 AccessDenied');
					bucketObjects.delete(cmd.input.Key);
					return {};
				}
				return {};
			});
			const res = await s3.testConnection.call({ client: async () => ({ send }) }, config, {
				deadlineMs: 160,
				cleanupReserveMs: 50
			});
			return { res, bodyCanceled };
		};

		const cleanRun = await runProbeWithCleanupBehavior(false);
		expect(cleanRun.res.ok).toBe(false);
		expect(cleanRun.res.steps.write).toBe('passed');
		expect(cleanRun.res.steps.read).toBe('failed');
		expect(cleanRun.res.steps.cleanup).toBe('passed');
		expect(cleanRun.bodyCanceled).toBe(true);
		expect(bucketObjects.size).toBe(0);

		const dirtyRun = await runProbeWithCleanupBehavior(true);
		expect(dirtyRun.res.ok).toBe(false);
		expect(dirtyRun.res.steps.write).toBe('passed');
		expect(dirtyRun.res.steps.read).toBe('failed');
		expect(dirtyRun.res.steps.cleanup).toBe('failed');
		expect(dirtyRun.res.message).toContain('cleanup=failed');
		expect(bucketObjects.size).toBe(1);
	});

	it('updateUserStorage (PUT /my/storage path) rejects private endpoints and surfaces cleanup failure without persisting config', async () => {
		await env.db.batch([
			env.db.prepare(`CREATE TABLE IF NOT EXISTS user (
				user_id INTEGER PRIMARY KEY,
				email TEXT NOT NULL,
				type INTEGER NOT NULL DEFAULT 2,
				status INTEGER NOT NULL DEFAULT 0,
				is_del INTEGER NOT NULL DEFAULT 0,
				byo_storage_enabled INTEGER NOT NULL DEFAULT 0,
				byo_storage_config TEXT NOT NULL DEFAULT '{}'
			)`),
			env.db.prepare(`CREATE TABLE IF NOT EXISTS attachments (att_id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL)`),
			env.db.prepare(`CREATE TABLE IF NOT EXISTS email (email_id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL)`),
			env.db.prepare(`CREATE TABLE IF NOT EXISTS object_deletion_queue (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, status TEXT DEFAULT 'pending')`)
		]);
		await env.db.prepare(`INSERT OR REPLACE INTO user (user_id, email, type, status, is_del, byo_storage_enabled, byo_storage_config) VALUES (701, 'byo@example.com', 2, 0, 0, 0, '{}')`).run();
		vi.spyOn(settingService, 'query').mockResolvedValue({ userByoStorage: 1 });
		const ctx = { env };
		try {
			await expect(userService.updateUserStorage(ctx, 701, {
				bucket: 'test',
				endpoint: 'https://127.0.0.1:9000',
				region: 'us-east-1',
				s3AccessKey: 'ak',
				s3SecretKey: 'sk'
			})).rejects.toThrow(/内网地址/);

			vi.spyOn(s3, 'testConnection').mockResolvedValueOnce({
				ok: false,
				steps: { write: 'passed', read: 'failed', sign: 'passed', delete: 'skipped', cleanup: 'failed' },
				message: 'write=passed, read=failed, sign=passed, delete=skipped, cleanup=failed'
			});
			await expect(userService.updateUserStorage(ctx, 701, {
				bucket: 'test',
				endpoint: 'https://93.184.216.34',
				region: 'us-east-1',
				s3AccessKey: 'ak',
				s3SecretKey: 'sk'
			})).rejects.toThrow(/cleanup=failed/);

			const row = await env.db.prepare(`SELECT byo_storage_enabled, byo_storage_config FROM user WHERE user_id = 701`).first();
			expect(row.byo_storage_enabled).toBe(0);
			expect(row.byo_storage_config).toBe('{}');
		} finally {
			vi.restoreAllMocks();
			await env.db.prepare(`DELETE FROM user WHERE user_id = 701`).run();
		}
	});
});
