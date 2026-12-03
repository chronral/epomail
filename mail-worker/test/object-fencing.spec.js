import { env } from 'cloudflare:test';
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import attService from '../src/service/att-service.js';
import { buildOutboundTaskFallbackKey } from '../src/service/email-service.js';
import r2Service from '../src/service/r2-service.js';
import settingService from '../src/service/setting-service.js';
import storageQuotaService from '../src/service/storage-quota-service.js';

function createDeferred() {
	let resolve;
	let reject;
	const promise = new Promise((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

describe('S3 OBJECT-FENCING reproduction & closure', () => {
	const createdKvKeys = new Set();

	function makeCtx() {
		return { env, waitUntil: p => p };
	}

	beforeAll(async () => {
		await env.db.batch([
			env.db.prepare(`CREATE TABLE IF NOT EXISTS user (
				user_id INTEGER PRIMARY KEY,
				email TEXT NOT NULL,
				type INTEGER NOT NULL DEFAULT 2,
				status INTEGER NOT NULL DEFAULT 0,
				is_del INTEGER NOT NULL DEFAULT 0,
				storage_quota_mb INTEGER NOT NULL DEFAULT 500,
				byo_storage_enabled INTEGER NOT NULL DEFAULT 0,
				byo_storage_config TEXT NOT NULL DEFAULT '{}'
			)`),
			env.db.prepare(`CREATE TABLE IF NOT EXISTS role (
				role_id INTEGER PRIMARY KEY,
				storage_quota_mb INTEGER NOT NULL DEFAULT 500,
				allow_attachment INTEGER NOT NULL DEFAULT 1
			)`),
			env.db.prepare(`CREATE TABLE IF NOT EXISTS attachments (
				att_id INTEGER PRIMARY KEY AUTOINCREMENT,
				user_id INTEGER NOT NULL,
				email_id INTEGER NOT NULL,
				account_id INTEGER NOT NULL,
				key TEXT NOT NULL,
				filename TEXT,
				mime_type TEXT,
				size INTEGER,
				status TEXT NOT NULL DEFAULT '0',
				type INTEGER NOT NULL DEFAULT 0,
				disposition TEXT,
				related TEXT,
				content_id TEXT,
				encoding TEXT,
				create_time TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
			)`),
			env.db.prepare(`CREATE TABLE IF NOT EXISTS object_deletion_queue (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				object_key TEXT NOT NULL,
				user_id INTEGER NOT NULL DEFAULT 0,
				status TEXT NOT NULL DEFAULT 'pending',
				attempts INTEGER NOT NULL DEFAULT 0,
				last_error TEXT,
				lease_token TEXT,
				next_retry_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
				created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
				UNIQUE(object_key, user_id)
			)`),
			env.db.prepare(`CREATE TABLE IF NOT EXISTS mail_outbound_task (
				task_id TEXT PRIMARY KEY,
				user_id INTEGER NOT NULL,
				account_id INTEGER NOT NULL,
				idempotency_key TEXT NOT NULL DEFAULT '',
				content_hash TEXT NOT NULL DEFAULT '',
				state TEXT NOT NULL,
				provider TEXT NOT NULL DEFAULT '',
				payload_json TEXT NOT NULL DEFAULT '{}',
				lease_token TEXT,
				lease_until INTEGER NOT NULL DEFAULT 0,
				email_id INTEGER,
				provider_id TEXT,
				quota_reconciled INTEGER NOT NULL DEFAULT 0,
				counted_day TEXT,
				counted_recipients INTEGER NOT NULL DEFAULT 0,
				reserved_bytes INTEGER NOT NULL DEFAULT 0,
				reserved_count INTEGER NOT NULL DEFAULT 0,
				last_error TEXT,
				created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
				updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
			)`),
			env.db.prepare(`CREATE TABLE IF NOT EXISTS mail_receive_claim (
				claim_key TEXT PRIMARY KEY,
				state TEXT NOT NULL,
				lease_until INTEGER NOT NULL DEFAULT 0
			)`)
		]);
	});

	beforeEach(async () => {
		await env.db.batch([
			env.db.prepare('DELETE FROM attachments'),
			env.db.prepare('DELETE FROM object_deletion_queue'),
			env.db.prepare('DELETE FROM mail_outbound_task'),
			env.db.prepare('DELETE FROM user'),
			env.db.prepare('DELETE FROM role')
		]);
		await env.db.prepare(`INSERT OR REPLACE INTO role (role_id, storage_quota_mb, allow_attachment) VALUES (2, 500, 1)`).run();
		await env.db.prepare(`INSERT OR REPLACE INTO user (user_id, email, type, status, is_del) VALUES (10, 'sender@example.com', 2, 0, 0)`).run();
		await env.db.prepare(`INSERT OR REPLACE INTO user (user_id, email, type, status, is_del) VALUES (11, 'other@example.com', 2, 0, 0)`).run();
		vi.spyOn(settingService, 'query').mockResolvedValue({
			userByoStorage: 1,
			defaultStorageQuotaMb: 500,
			attachmentMaxSizeMb: 25,
			storageProvider: 'kv'
		});
	});

	afterEach(async () => {
		vi.restoreAllMocks();
		for (const k of createdKvKeys) {
			await env.kv.delete(k);
		}
		createdKvKeys.clear();
		await env.db.batch([
			env.db.prepare('DELETE FROM attachments'),
			env.db.prepare('DELETE FROM object_deletion_queue'),
			env.db.prepare('DELETE FROM mail_outbound_task')
		]);
	});

	it('Repro 1: toImageUrlHtml assigns distinct immutable inline keys so paused delete cannot wipe concurrent re-upload', async () => {
		const c = makeCtx();
		const pngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
		const html = `<img src="data:image/png;base64,${pngB64}">`;

		const first = await attService.toImageUrlHtml(c, html, 10);
		const key1 = first.imageDataList[0].key;
		createdKvKeys.add(key1);
		await env.kv.put(key1, first.imageDataList[0].buff);
		await env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (10, 1001, 1, ?, 'inline.png', ?, 1)`)
			.bind(key1, first.imageDataList[0].size).run();

		// Delete Email 1 row & enqueue deletion BEFORE draining so we can pause right inside r2Service.delete
		await env.db.prepare(`DELETE FROM attachments WHERE email_id = 1001`).run();
		await attService.enqueueObjectDeletions(c, [{ key: key1, userId: 10 }]);

		const deleteStarted = createDeferred();
		const allowDeleteFinish = createDeferred();
		const realDelete = r2Service.delete.bind(r2Service);
		vi.spyOn(r2Service, 'delete').mockImplementation(async (ctx, targetKey, uid) => {
			if (targetKey === key1) {
				deleteStarted.resolve();
				await allowDeleteFinish.promise;
			}
			return await realDelete(ctx, targetKey, uid);
		});

		const drainPromise = attService.drainObjectDeletionQueue(c, [{ key: key1, userId: 10 }]);
		await deleteStarted.promise;

		// While delete of key1 is paused in flight, re-upload identical image bytes for Email 2.
		const second = await attService.toImageUrlHtml(c, html, 10);
		const key2 = second.imageDataList[0].key;
		createdKvKeys.add(key2);
		await env.kv.put(key2, second.imageDataList[0].buff);
		await env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (10, 1002, 1, ?, 'inline.png', ?, 1)`)
			.bind(key2, second.imageDataList[0].size).run();

		allowDeleteFinish.resolve();
		await drainPromise;

		expect(key2).not.toBe(key1);
		expect(key2).toMatch(/^attachments\/inline-[a-f0-9]{32}-[a-f0-9]+\.png$/);
		expect(await env.kv.get(key2, { type: 'arrayBuffer' })).not.toBeNull();
	});

	it('Repro 2: saveSendAtt assigns unique send-* keys so identical attachment upload is fenced from prior deletion', async () => {
		const c = makeCtx();
		vi.spyOn(storageQuotaService, 'checkAttachmentSizeLimit').mockResolvedValue({ allowed: true });
		vi.spyOn(storageQuotaService, 'checkQuotaAvailable').mockResolvedValue({ allowed: true });
		const contentB64 = btoa('identical-send-payload');
		const list1 = [{ filename: 'doc.txt', content: contentB64, mimeType: 'text/plain', type: 'text/plain' }];
		await attService.saveSendAtt(c, list1, 10, 1, 2001);
		const key1 = list1[0].key;
		createdKvKeys.add(key1);

		await env.db.prepare(`DELETE FROM attachments WHERE email_id = 2001`).run();
		await attService.enqueueObjectDeletions(c, [{ key: key1, userId: 10 }]);

		const deleteStarted = createDeferred();
		const allowDeleteFinish = createDeferred();
		const realDelete = r2Service.delete.bind(r2Service);
		vi.spyOn(r2Service, 'delete').mockImplementation(async (ctx, targetKey, uid) => {
			if (targetKey === key1) {
				deleteStarted.resolve();
				await allowDeleteFinish.promise;
			}
			return await realDelete(ctx, targetKey, uid);
		});

		const drainPromise = attService.drainObjectDeletionQueue(c, [{ key: key1, userId: 10 }]);
		await deleteStarted.promise;

		const list2 = [{ filename: 'doc.txt', content: contentB64, mimeType: 'text/plain', type: 'text/plain' }];
		await attService.saveSendAtt(c, list2, 10, 1, 2002);
		const key2 = list2[0].key;
		createdKvKeys.add(key2);

		allowDeleteFinish.resolve();
		await drainPromise;

		expect(key2).not.toBe(key1);
		expect(key2).toMatch(/^attachments\/send-[a-f0-9]{32}-[a-f0-9]+\.txt$/);
		expect(await env.kv.get(key2)).toBe('identical-send-payload');
	});

	it('Repro 3: enqueueObjectDeletions revives failed queue entries and fences active leases instead of INSERT OR IGNORE', async () => {
		const c = makeCtx();
		const failedKey = 'attachments/send-failed-retry.txt';
		const leasedKey = 'attachments/send-active-lease.txt';

		await env.db.prepare(`INSERT INTO object_deletion_queue (object_key, user_id, status, attempts, last_error, next_retry_at)
			VALUES (?, 10, 'failed', 12, '429 Too Many Requests', datetime('now', '+2 hours'))`).bind(failedKey).run();
		await env.db.prepare(`INSERT INTO object_deletion_queue (object_key, user_id, status, attempts, lease_token, next_retry_at)
			VALUES (?, 10, 'pending', 1, 'worker-lease-1', datetime('now', '+5 minutes'))`).bind(leasedKey).run();

		await attService.enqueueObjectDeletions(c, [
			{ key: failedKey, userId: 10 },
			{ key: leasedKey, userId: 10 }
		]);

		const failedRow = await env.db.prepare(`SELECT status, attempts, last_error FROM object_deletion_queue WHERE object_key = ?`).bind(failedKey).first();
		expect(failedRow.status).toBe('pending');
		expect(failedRow.attempts).toBe(0);
		expect(failedRow.last_error).toBeNull();

		const leasedRow = await env.db.prepare(`SELECT lease_token, status FROM object_deletion_queue WHERE object_key = ?`).bind(leasedKey).first();
		expect(leasedRow.status).toBe('pending');
		expect(leasedRow.lease_token).toBe('requeued');
	});

	it('fences active outbound PREPARED/SENDING/UNKNOWN tasks and deletes after transition to FAILED', async () => {
		const c = makeCtx();
		const taskId = '11111111-2222-3333-4444-555555555555';
		const outKey = `attachments/out-${taskId}--abcdef0123456789abcdef0123456789-0123456789abcdef.pdf`;
		createdKvKeys.add(outKey);
		await env.kv.put(outKey, 'outbound-bytes');
		await attService.enqueueObjectDeletions(c, [{ key: outKey, userId: 10 }]);

		for (const state of ['PREPARED', 'SENDING', 'UNKNOWN']) {
			await env.db.prepare(`INSERT OR REPLACE INTO mail_outbound_task (task_id, user_id, account_id, state, lease_until) VALUES (?, 10, 1, ?, unixepoch() + 60)`)
				.bind(taskId, state).run();
			const res = await attService.drainObjectDeletionQueue(c, [{ key: outKey, userId: 10 }]);
			expect(res.skipped).toBe(1);
			expect(res.deleted).toBe(0);
			expect(await env.kv.get(outKey)).toBe('outbound-bytes');
		}

		await env.db.prepare(`UPDATE mail_outbound_task SET state = 'FAILED' WHERE task_id = ?`).bind(taskId).run();
		const finalRes = await attService.drainObjectDeletionQueue(c, [{ key: outKey, userId: 10 }]);
		expect(finalRes.deleted).toBe(1);
		expect(await env.kv.get(outKey)).toBeNull();
	});

	it('preserves legacy content-addressed keys across multi-row refs and active uncommitted legacy tasks', async () => {
		const c = makeCtx();
		const legacyKey = 'attachments/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png';
		createdKvKeys.add(legacyKey);
		await env.kv.put(legacyKey, 'legacy-img');
		await env.db.batch([
			env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (10, 3001, 1, ?, 'a.png', 10, 0)`).bind(legacyKey),
			env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (10, 3002, 1, ?, 'a.png', 10, 0)`).bind(legacyKey)
		]);

		// Deleting email 3001 leaves email 3002 referencing legacyKey; drain keeps blob alive.
		await attService.removeByEmailIds(c, [3001]);
		expect(await env.kv.get(legacyKey)).toBe('legacy-img');

		// While user 10 has an active uncommitted outbound task, legacyKey cannot be wiped prematurely.
		await env.db.prepare(`DELETE FROM attachments WHERE email_id = 3002`).run();
		await attService.enqueueObjectDeletions(c, [{ key: legacyKey, userId: 10 }]);
		await env.db.prepare(`INSERT INTO mail_outbound_task (task_id, user_id, account_id, state, lease_until, email_id) VALUES ('legacy-task', 10, 1, 'SENDING', unixepoch() + 120, NULL)`).run();
		const fencedRes = await attService.drainObjectDeletionQueue(c, [{ key: legacyKey, userId: 10 }]);
		expect(fencedRes.skipped).toBe(1);
		expect(await env.kv.get(legacyKey)).toBe('legacy-img');

		await env.db.prepare(`UPDATE mail_outbound_task SET state = 'FAILED' WHERE task_id = 'legacy-task'`).run();
		const cleanupRes = await attService.drainObjectDeletionQueue(c, [{ key: legacyKey, userId: 10 }]);
		expect(cleanupRes.deleted).toBe(1);
		expect(await env.kv.get(legacyKey)).toBeNull();
	});

	it('cleanupUnreferencedObjects enforces BYO cross-owner refusal and queues failed deletes', async () => {
		const c = makeCtx();
		const byoKey = 'attachments/byo-shared-key.bin';
		const failKey = 'attachments/cleanup-fail-retry.bin';

		await env.db.prepare(`INSERT INTO attachments (user_id, email_id, account_id, key, filename, size, type) VALUES (11, 4001, 2, ?, 'other.bin', 10, 0)`)
			.bind(byoKey).run();
		vi.spyOn(r2Service, 'resolveStorage').mockResolvedValue({ type: 'USER_S3', config: {} });
		const deleteSpy = vi.spyOn(r2Service, 'delete').mockImplementation(async (_ctx, targetKey) => {
			if (targetKey === failKey) throw new Error('503 Service Unavailable');
		});

		await attService.cleanupUnreferencedObjects(c, [
			{ key: byoKey, userId: 10 },
			{ key: failKey, userId: 10 }
		]);

		// Must NEVER delete user 11's BYO object on behalf of user 10's failed upload; queues for review.
		expect(deleteSpy).not.toHaveBeenCalledWith(expect.anything(), byoKey, expect.anything());
		const byoQueue = await env.db.prepare(`SELECT status, object_key FROM object_deletion_queue WHERE object_key = ? AND user_id = 10`).bind(byoKey).first();
		expect(byoQueue.status).toBe('pending');

		const failQueue = await env.db.prepare(`SELECT status, object_key FROM object_deletion_queue WHERE object_key = ? AND user_id = 10`).bind(failKey).first();
		expect(failQueue.status).toBe('pending');
	});

	it('classifies permanent 403 vs transient 429/503/timeout failures and fences concurrent lease requeue', async () => {
		const c = makeCtx();
		const permKey = 'attachments/s3-perm-403.bin';
		const transientKey = 'attachments/s3-transient-429.bin';
		const leasedRaceKey = 'attachments/s3-lease-requeue-race.bin';

		await attService.enqueueObjectDeletions(c, [
			{ key: permKey, userId: 10 },
			{ key: transientKey, userId: 10 },
			{ key: leasedRaceKey, userId: 10 }
		]);

		const started = createDeferred();
		const release = createDeferred();
		vi.spyOn(r2Service, 'delete').mockImplementation(async (_ctx, targetKey) => {
			if (targetKey === permKey) {
				const err = new Error('S3 DeleteObject failed: AccessDenied');
				err.permanentDeletionFailure = true;
				throw err;
			}
			if (targetKey === transientKey) {
				throw new Error('429 Too Many Requests');
			}
			if (targetKey === leasedRaceKey) {
				started.resolve();
				await release.promise;
			}
		});

		const firstRes = await attService.drainObjectDeletionQueue(c, [
			{ key: permKey, userId: 10 },
			{ key: transientKey, userId: 10 }
		]);
		expect(firstRes.failed).toBe(2);

		const permRow = await env.db.prepare(`SELECT status, attempts, last_error FROM object_deletion_queue WHERE object_key = ?`).bind(permKey).first();
		expect(permRow.status).toBe('failed');
		expect(permRow.attempts).toBe(1);
		expect(permRow.last_error).toContain('AccessDenied');

		const transRow = await env.db.prepare(`SELECT status, attempts, lease_token, last_error FROM object_deletion_queue WHERE object_key = ?`).bind(transientKey).first();
		expect(transRow.status).toBe('pending');
		expect(transRow.attempts).toBe(1);
		expect(transRow.lease_token).toBeNull();
		expect(transRow.last_error).toContain('429');

		// While Worker A holds the lease on leasedRaceKey mid-delete, concurrent requeue sets lease_token='requeued'
		const drainRace = attService.drainObjectDeletionQueue(c, [{ key: leasedRaceKey, userId: 10 }]);
		await started.promise;
		await attService.enqueueObjectDeletions(c, [{ key: leasedRaceKey, userId: 10 }]);
		release.resolve();
		await drainRace;

		// Worker A's stale acknowledge MUST NOT delete the newly requeued queue entry
		const raceRow = await env.db.prepare(`SELECT status, lease_token FROM object_deletion_queue WHERE object_key = ?`).bind(leasedRaceKey).first();
		expect(raceRow).not.toBeNull();
		expect(raceRow.status).toBe('pending');
		expect(raceRow.lease_token).toBe('requeued');
	});

	it('handles lease-expiry takeover, stale worker late error/success fencing, and idempotent duplicate delete', async () => {
		const c = makeCtx();
		const takeoverKey = 'attachments/send-lease-takeover.bin';
		const duplicateKey = 'attachments/send-duplicate-delete.bin';
		createdKvKeys.add(takeoverKey);
		createdKvKeys.add(duplicateKey);
		await env.kv.put(takeoverKey, 'takeover-bytes');
		await env.kv.put(duplicateKey, 'dup-bytes');
		await attService.enqueueObjectDeletions(c, [
			{ key: takeoverKey, userId: 10 },
			{ key: duplicateKey, userId: 10 }
		]);

		const workerAStarted = createDeferred();
		const allowWorkerAFinish = createDeferred();
		const realDelete = r2Service.delete.bind(r2Service);
		let deleteCallsForTakeover = 0;
		const deleteSpy = vi.spyOn(r2Service, 'delete').mockImplementation(async (ctx, targetKey, uid) => {
			if (targetKey === takeoverKey) {
				deleteCallsForTakeover++;
				if (deleteCallsForTakeover === 1) {
					workerAStarted.resolve();
					await allowWorkerAFinish.promise;
					throw new Error('late timeout from stale Worker A');
				}
			}
			return await realDelete(ctx, targetKey, uid);
		});

		// Worker A starts immediate drain and pauses inside delete
		const workerAPromise = attService.drainObjectDeletionQueue(c, [{ key: takeoverKey, userId: 10 }]);
		await workerAStarted.promise;

		// Simulate Worker A lease expiry
		await env.db.prepare(`UPDATE object_deletion_queue SET next_retry_at = datetime('now', '-1 minute') WHERE object_key = ?`)
			.bind(takeoverKey).run();

		// Worker B takes over via cron drain (no explicit entries), deletes object and duplicateKey
		const workerBRes = await attService.drainObjectDeletionQueue(c);
		expect(workerBRes.deleted).toBe(2);
		expect(await env.kv.get(takeoverKey)).toBeNull();
		expect(await env.kv.get(duplicateKey)).toBeNull();
		expect(await env.db.prepare(`SELECT 1 FROM object_deletion_queue WHERE object_key IN (?, ?)`).bind(takeoverKey, duplicateKey).first()).toBeNull();

		// Worker A wakes up with late failure — stale identity MUST NOT re-insert/corrupt queue
		allowWorkerAFinish.resolve();
		const workerARes = await workerAPromise;
		expect(workerARes.failed).toBe(1);
		expect(await env.db.prepare(`SELECT 1 FROM object_deletion_queue WHERE object_key = ?`).bind(takeoverKey).first()).toBeNull();

		// Duplicate delete enqueue + drain of an already-deleted object is cleanly idempotent
		await attService.enqueueObjectDeletions(c, [{ key: duplicateKey, userId: 10 }]);
		const dupRes = await attService.drainObjectDeletionQueue(c, [{ key: duplicateKey, userId: 10 }]);
		expect(dupRes.deleted).toBe(1);
		expect(dupRes.failed).toBe(0);

		// Late-success takeover: Worker A resolves after Worker B took over and deleted, without corrupting a newly requeued entry
		deleteSpy.mockRestore();
		const lateSuccessKey = 'attachments/send-late-success-takeover.bin';
		createdKvKeys.add(lateSuccessKey);
		await env.kv.put(lateSuccessKey, 'late-success-bytes');
		await attService.enqueueObjectDeletions(c, [{ key: lateSuccessKey, userId: 10 }]);

		const lateStart = createDeferred();
		const lateRelease = createDeferred();
		let lateCalls = 0;
		vi.spyOn(r2Service, 'delete').mockImplementation(async (ctx, targetKey, uid) => {
			if (targetKey === lateSuccessKey) {
				lateCalls++;
				if (lateCalls === 1) {
					lateStart.resolve();
					await lateRelease.promise;
					return;
				}
			}
			return await realDelete(ctx, targetKey, uid);
		});

		const lateAPromise = attService.drainObjectDeletionQueue(c, [{ key: lateSuccessKey, userId: 10 }]);
		await lateStart.promise;
		await env.db.prepare(`UPDATE object_deletion_queue SET next_retry_at = datetime('now', '-1 minute') WHERE object_key = ?`)
			.bind(lateSuccessKey).run();
		const lateBRes = await attService.drainObjectDeletionQueue(c);
		expect(lateBRes.deleted).toBe(1);
		// Re-enqueue same key before stale Worker A resolves; Worker A's stale acknowledge MUST NOT delete it
		await attService.enqueueObjectDeletions(c, [{ key: lateSuccessKey, userId: 10 }]);
		lateRelease.resolve();
		await lateAPromise;
		const survived = await env.db.prepare(`SELECT status, lease_token FROM object_deletion_queue WHERE object_key = ?`).bind(lateSuccessKey).first();
		expect(survived?.status).toBe('pending');
		expect(survived?.lease_token).toBeNull();
	});

	it('generates task-idempotent outbound fallback keys without retry orphans across same task_id', () => {
		const taskIdA = 'aaaaaaaa-1111-2222-3333-444444444444';
		const taskIdB = 'bbbbbbbb-1111-2222-3333-444444444444';
		const digest = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

		const attempt1 = buildOutboundTaskFallbackKey(taskIdA, 0, digest, '.pdf');
		const attempt2 = buildOutboundTaskFallbackKey(taskIdA, 0, digest, '.pdf');
		const otherTask = buildOutboundTaskFallbackKey(taskIdB, 0, digest, '.pdf');
		const secondAtt = buildOutboundTaskFallbackKey(taskIdA, 1, digest, '.pdf');

		expect(attempt1).toBe(attempt2);
		expect(attempt1).toMatch(/^attachments\/out-aaaaaaaa-1111-2222-3333-444444444444--0-[a-f0-9]+\.pdf$/);
		expect(otherTask).not.toBe(attempt1);
		expect(secondAtt).not.toBe(attempt1);
	});
});
