import { S3Client, PutObjectCommand, DeleteObjectsCommand, DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import settingService from './setting-service';
import domainUtils from '../utils/domain-uitls';
import { settingConst } from '../const/entity-const';
import s3Signer from '../utils/s3-signer';
import { isSafePublicUrl, assertSafePublicUrl } from '../utils/url-utils';
import safeLogger from '../utils/safe-logger.js';

const S3_TIMEOUT_MS = 15000;
const S3_PROBE_DEADLINE_MS = 55000;
const S3_PROBE_CLEANUP_RESERVE_MS = 5000;
const TRANSIENT_DELETE_CODES = new Set(['InternalError', 'ServiceUnavailable', 'SlowDown', 'RequestTimeout',
	'Throttling', 'ThrottlingException', 'TooManyRequestsException', 'RequestTimeoutException', 'InternalFailure', 'OperationAborted']);

function buildBoundedSignal(timeoutMs, parentSignal = null) {
	const bounded = AbortSignal.timeout(Math.max(1, Math.floor(timeoutMs)));
	if (!parentSignal) return bounded;
	if (typeof AbortSignal.any === 'function') {
		return AbortSignal.any([bounded, parentSignal]);
	}
	const ctrl = new AbortController();
	const abortWith = src => {
		if (!ctrl.signal.aborted) ctrl.abort(src.reason || new Error('Aborted'));
	};
	if (parentSignal.aborted) abortWith(parentSignal);
	else parentSignal.addEventListener('abort', () => abortWith(parentSignal), { once: true });
	bounded.addEventListener('abort', () => abortWith(bounded), { once: true });
	return ctrl.signal;
}

// One deadline covers SDK retries and streaming bodies, including GetObject.
function sendWithTimeout(client, command, { timeoutMs = S3_TIMEOUT_MS, signal = null } = {}) {
	return client.send(command, { abortSignal: buildBoundedSignal(timeoutMs, signal) });
}

function readBodyTextWithSignal(body, signal) {
	if (!body || typeof body.transformToString !== 'function') {
		return Promise.reject(new Error('Missing GetObject response body'));
	}
	const cancelStream = () => {
		try { body.destroy?.(); } catch (_) {}
		try { Promise.resolve(body.cancel?.()).catch(() => {}); } catch (_) {}
	};
	if (signal?.aborted) {
		cancelStream();
		return Promise.reject(signal.reason || new Error('S3 probe body read aborted'));
	}
	return new Promise((resolve, reject) => {
		let settled = false;
		const onAbort = () => {
			if (settled) return;
			settled = true;
			cancelStream();
			reject(signal.reason || new Error('S3 probe body read timed out'));
		};
		signal?.addEventListener('abort', onAbort, { once: true });
		Promise.resolve(body.transformToString()).then(
			text => {
				if (settled) return;
				settled = true;
				signal?.removeEventListener('abort', onAbort);
				resolve(text);
			},
			err => {
				if (settled) return;
				settled = true;
				signal?.removeEventListener('abort', onAbort);
				reject(err);
			}
		);
	});
}

const s3Service = {

	/**
	 * Build S3Client from custom config or system settings
	 */
	async client(c, customConfig = null) {
		let cfg = customConfig;
		if (!cfg) {
			cfg = await settingService.query(c);
		}

		const region = cfg.region || 'auto';
		const endpoint = s3Signer.normalizeEndpoint(cfg.endpoint);
		if (!isSafePublicUrl(endpoint)) {
			throw new Error('存储 Endpoint 不合法或属于受限内网地址 / Unsafe storage endpoint');
		}
		const forcePathStyle = cfg.forcePathStyle === settingConst.forcePathStyle.OPEN || cfg.forcePathStyle === 1 || cfg.forcePathStyle === true;
		const accessKeyId = cfg.s3AccessKey || cfg.accessKeyId || cfg.accessKey || '';
		const secretAccessKey = cfg.s3SecretKey || cfg.secretAccessKey || cfg.secretKey || '';

		return new S3Client({
			region,
			endpoint: domainUtils.toOssDomain(endpoint),
			forcePathStyle,
			requestHandler: { requestTimeout: S3_TIMEOUT_MS },
			credentials: {
				accessKeyId,
				secretAccessKey
			}
		});
	},

	/**
	 * Upload an object to S3 / Backblaze B2
	 */
	async putObj(c, key, content, metadata = {}, customConfig = null) {
		const client = await this.client(c, customConfig);
		const bucket = customConfig?.bucket || (await settingService.query(c)).bucket;

		const obj = {
			Bucket: bucket,
			Key: key,
			Body: content
		};

		if (metadata.cacheControl) {
			obj.CacheControl = metadata.cacheControl;
		}
		if (metadata.contentDisposition) {
			obj.ContentDisposition = metadata.contentDisposition;
		}
		if (metadata.contentType) {
			obj.ContentType = metadata.contentType;
		}

		await sendWithTimeout(client, new PutObjectCommand(obj));
	},

	/**
	 * Delete one or multiple objects from S3 / Backblaze B2
	 */
	async deleteObj(c, keys, customConfig = null) {
		if (typeof keys === 'string') {
			keys = [keys];
		}

		if (!keys || keys.length === 0) {
			return;
		}

		const client = await this.client(c, customConfig);
		const bucket = customConfig?.bucket || (await settingService.query(c)).bucket;

		// Single-object DELETE does not need Content-MD5 and works on every
		// S3-compatible provider. Reserve the batch API for real batches.
		if (keys.length === 1) {
			try {
				await sendWithTimeout(client, new DeleteObjectCommand({ Bucket: bucket, Key: keys[0] }));
			} catch (cause) {
				const status = cause?.$metadata?.httpStatusCode;
				const code = cause?.Code || cause?.name;
				if (status >= 400 && status < 500 && ![408, 429].includes(status) && !cause.$retryable && !TRANSIENT_DELETE_CODES.has(code)) {
					const error = new Error('S3 DeleteObject failed: ' + (code || status), { cause });
					error.permanentDeletionFailure = true;
					throw error;
				}
				throw cause;
			}
			return;
		}

		// Calculate Content-MD5 header for AWS/Backblaze batch delete compatibility
		client.middlewareStack.add(
			(next) => async (args) => {
				const body = args.request.body;
				const hashable = typeof body === 'string'
					|| body instanceof Uint8Array
					|| body instanceof ArrayBuffer
					|| (typeof Blob !== 'undefined' && body instanceof Blob);
				if (body && hashable) {
					const encoder = new TextEncoder();
					const data = typeof body === 'string' ? encoder.encode(body) : body;
					const hashBuffer = await crypto.subtle.digest('MD5', data);
					const hashArray = new Uint8Array(hashBuffer);
					const contentMD5 = btoa(String.fromCharCode.apply(null, hashArray));
					args.request.headers["Content-MD5"] = contentMD5;
				}
				return next(args);
			},
			{ step: "build", name: "inspectRequestMiddleware" }
		);

		const failures = [];
		let requestError;
		let pending = [...new Set(keys)];
		for (let attempt = 0; pending.length; attempt++) {
			let response;
			try {
				response = await sendWithTimeout(client, new DeleteObjectsCommand({
					Bucket: bucket, Delete: { Objects: pending.map(Key => ({ Key })) }
				}));
			} catch (cause) {
				if (!failures.length) throw cause;
				requestError = cause;
				for (const key of pending) failures.push({ key, code: cause.Code || cause.name || 'RequestFailed' });
				break;
			}
			const retry = new Set();
			for (const { Key, Code } of response.Errors || []) {
				if (attempt < 2 && pending.includes(Key) && TRANSIENT_DELETE_CODES.has(Code)) retry.add(Key);
				else failures.push({ key: Key, code: Code });
			}
			pending = [...retry];
			if (pending.length) await new Promise(resolve => setTimeout(resolve, 100 * 2 ** attempt));
		}
		if (failures.length) {
			const error = new Error('S3 DeleteObjects failed: ' + [...new Set(failures.map(item => item.code))].join(', '), { cause: requestError });
			error.failedObjects = failures;
			throw error;
		}
	},

	/**
	 * List object keys under a prefix (read-only; used by the orphan scan).
	 */
	async listObjKeys(c, prefix, customConfig = null, limit = 5000) {
		const client = await this.client(c, customConfig);
		const bucket = customConfig?.bucket || (await settingService.query(c)).bucket;
		const cap = Math.max(1, Math.min(Number(limit) || 5000, 10000));
		const objects = [];
		let continuationToken;

		do {
			const page = await sendWithTimeout(client, new ListObjectsV2Command({
				Bucket: bucket,
				Prefix: prefix,
				MaxKeys: Math.min(1000, cap - objects.length),
				ContinuationToken: continuationToken
			}));
			for (const item of page.Contents || []) {
				if (objects.length >= cap) break;
				objects.push({ key: item.Key, lastModified: item.LastModified || null, size: item.Size ?? null });
			}
			continuationToken = page.IsTruncated ? page.NextContinuationToken : null;
		} while (continuationToken && objects.length < cap);

		return { objects, truncated: objects.length >= cap };
	},

	/**
	 * Retrieve object as a streaming Response
	 */
	async getObj(c, key, customConfig = null) {
		const client = await this.client(c, customConfig);
		const bucket = customConfig?.bucket || (await settingService.query(c)).bucket;

		const result = await sendWithTimeout(client, new GetObjectCommand({
			Bucket: bucket,
			Key: key
		}));

		return new Response(result.Body, {
			headers: {
				'Content-Type': result.ContentType || 'application/octet-stream',
				'Content-Disposition': result.ContentDisposition || null,
				'Cache-Control': result.CacheControl || null
			}
		});
	},

	/**
	 * Get direct Presigned Download URL or CDN URL
	 */
	async getPresignedDownloadUrl(c, key, customConfig = null, filename = null, expiresIn = 3600) {
		const cfg = customConfig || (await settingService.query(c));
		const bucket = cfg.bucket;
		const endpoint = cfg.endpoint;
		if (!isSafePublicUrl(s3Signer.normalizeEndpoint(endpoint))) {
			throw new Error('存储 Endpoint 不合法或属于受限内网地址 / Unsafe storage endpoint');
		}
		const region = cfg.region || 'auto';
		const accessKeyId = cfg.s3AccessKey || cfg.accessKeyId || cfg.accessKey;
		const secretAccessKey = cfg.s3SecretKey || cfg.secretAccessKey || cfg.secretKey;
		const forcePathStyle = cfg.forcePathStyle === 1 || cfg.forcePathStyle === true || cfg.forcePathStyle === settingConst.forcePathStyle.OPEN;
		const customDomain = cfg.customDomain || cfg.cdnDomain || '';

		return await s3Signer.getPresignedUrl({
			bucket,
			endpoint,
			region,
			accessKeyId,
			secretAccessKey,
			key,
			forcePathStyle,
			expiresIn,
			customDomain
		});
	},

	/**
	 * Diagnostic Connection & Permissions Test
	 */
	async testConnection(config, options = {}) {
		const startTime = Date.now();
		const totalDeadlineMs = Math.max(50, Number(options?.deadlineMs) || S3_PROBE_DEADLINE_MS);
		const cleanupReserveMs = Math.max(25, Math.min(Math.floor(totalDeadlineMs / 2), Number(options?.cleanupReserveMs) || S3_PROBE_CLEANUP_RESERVE_MS));
		const mainDeadlineAt = startTime + totalDeadlineMs - cleanupReserveMs;
		const outerSignal = options?.signal || null;

		const remainingMainMs = () => Math.max(0, mainDeadlineAt - Date.now());
		const stepBudgetMs = () => Math.min(S3_TIMEOUT_MS, remainingMainMs());

		const bucket = (config.bucket || '').trim();
		const endpoint = s3Signer.normalizeEndpoint(config.endpoint || '');
		const region = (config.region || 'auto').trim();
		const accessKeyId = (config.s3AccessKey || config.accessKeyId || config.accessKey || '').trim();
		const secretAccessKey = (config.s3SecretKey || config.secretAccessKey || config.secretKey || '').trim();
		const forcePathStyle = config.forcePathStyle === 1 || config.forcePathStyle === true || config.forcePathStyle === '1';
		const customDomain = (config.customDomain || config.cdnDomain || '').trim();

		const steps = { write: 'skipped', read: 'skipped', delete: 'skipped', sign: 'skipped', cleanup: 'skipped' };
		if (!bucket || !endpoint || !accessKeyId || !secretAccessKey) {
			return {
				ok: false, steps, configurationError: true,
				message: '配置信息不完整，请提供 Bucket 名称、Endpoint 节点、Access Key 及 Secret Key。'
			};
		}

		if (!isSafePublicUrl(endpoint)) {
			return {
				ok: false, steps, configurationError: true,
				message: 'Endpoint 节点地址不合法或属于受限内网地址。'
			};
		}
		const dohBudgetMs = Math.min(3000, Math.max(1, remainingMainMs()));
		if (!await assertSafePublicUrl(endpoint, { timeoutMs: dohBudgetMs, signal: outerSignal })) {
			return {
				ok: false, steps, configurationError: true,
				message: 'Endpoint 域名解析到受限内网地址，请更换为公网可访问的存储节点。'
			};
		}

		const provider = s3Signer.detectProvider(endpoint);
		const probeKey = `epomail_probe_check_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.tmp`;

		let client;
		try {
			client = await this.client(null, { ...config, bucket, endpoint, region, accessKeyId, secretAccessKey, forcePathStyle });
		} catch (error) {
			safeLogger.warn('s3_probe_client_failed', { error });
			return { ok: false, steps, configurationError: true, provider, message: 'S3 client initialization failed' };
		}
		const object = { Bucket: bucket, Key: probeKey };
		const payload = JSON.stringify({ probe: probeKey });
		async function check(step, operation, { allowEmptyBudget = false, budgetMs = null, parentSignal = outerSignal } = {}) {
			const effectiveMs = budgetMs !== null ? budgetMs : stepBudgetMs();
			if (!allowEmptyBudget && (effectiveMs <= 0 || parentSignal?.aborted)) {
				return;
			}
			const stepSignal = buildBoundedSignal(Math.max(1, effectiveMs), parentSignal);
			try {
				await operation(stepSignal);
				steps[step] = 'passed';
			} catch (error) {
				steps[step] = 'failed';
				safeLogger.warn('s3_probe_step_failed', { step, error });
			}
		}
		let sampleDownloadUrl = null;
		try {
			await check('write', stepSignal => sendWithTimeout(client, new PutObjectCommand({ ...object, Body: payload }), {
				timeoutMs: Math.max(1, stepBudgetMs()),
				signal: stepSignal
			}));
			if (steps.write === 'passed') {
				await check('read', async (stepSignal) => {
					const response = await sendWithTimeout(client, new GetObjectCommand(object), {
						timeoutMs: Math.max(1, stepBudgetMs()),
						signal: stepSignal
					});
					const text = await readBodyTextWithSignal(response?.Body, stepSignal);
					if (text !== payload) throw new Error('Probe content mismatch');
				});
				await check('delete', stepSignal => sendWithTimeout(client, new DeleteObjectCommand(object), {
					timeoutMs: Math.max(1, stepBudgetMs()),
					signal: stepSignal
				}));
			}
			await check('sign', async () => {
				sampleDownloadUrl = await s3Signer.getPresignedUrl({ bucket, endpoint, region, accessKeyId, secretAccessKey,
					key: probeKey, forcePathStyle, expiresIn: 300, customDomain: '' });
				if (!sampleDownloadUrl) throw new Error('Probe signing failed');
			}, { allowEmptyBudget: true, budgetMs: Math.max(1, stepBudgetMs() || 500) });
		} finally {
			// A timed-out PUT may already have reached the bucket; always run bounded cleanup.
			if (steps.delete === 'passed') {
				steps.cleanup = 'passed';
			} else if (steps.write !== 'skipped') {
				await check(
					'cleanup',
					stepSignal => sendWithTimeout(client, new DeleteObjectCommand(object), {
						timeoutMs: cleanupReserveMs,
						signal: stepSignal
					}),
					{ allowEmptyBudget: true, budgetMs: cleanupReserveMs, parentSignal: null }
				);
			} else {
				steps.cleanup = 'passed';
			}
			client.destroy?.();
		}
		const ok = Object.values(steps).every(state => state === 'passed');
		return { ok, steps, provider, bucket, endpoint, customDomain: customDomain || null, latencyMs: Date.now() - startTime,
			sampleDownloadUrl, message: Object.entries(steps).map(([step, state]) => step + '=' + state).join(', ') };
	}
};

export default s3Service;
