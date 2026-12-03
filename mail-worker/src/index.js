import { drainIgnoredBody } from './utils/request-body.js';
import app from './hono/webs';
import { email } from './email/email';
import userService from './service/user-service';
import verifyRecordService from './service/verify-record-service';
import emailService from './service/email-service';
import attService from './service/att-service';
import { readObjectForRequest } from './service/object-serve-service';
import oauthService from "./service/oauth-service";
import analysisService from './service/analysis-service';
import decisionNoticeService from './service/decision-notice-service';
import jwtUtils from './utils/jwt-utils';
import { isAdminUser } from './utils/admin-utils';
import permService from './service/perm-service';
import KvConst from './const/kv-const';
import { getUserDb } from './utils/db-accessor.js';
import { authVersionOf } from './utils/one-time-credential.js';
import { purgeAiBudgets } from './utils/ai-budget.js';
import { cleanupExpiredInboundClaims } from './service/mail-reliability-service.js';
import { maintainOutboundTasks } from './service/mail-outbound-service.js';
import { clearNoOne } from './service/mail-lifecycle-service.js';
import forwardService from './service/mail-forward-service.js';
import { readAuthorizedSession } from './utils/session-auth-store.js';

function scheduledTimingSafeEqual(a, b) {
	if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}

const DEFAULT_SECURITY_HEADERS = {
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'DENY',
	'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
	'Content-Security-Policy': [
		"default-src 'self'",
		"base-uri 'self'",
		"object-src 'none'",
		"frame-ancestors 'none'",
		"form-action 'self'",
		"img-src 'self' data: blob: https:",
		"style-src 'self' 'unsafe-inline'",
		"script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com",
		"frame-src 'self' https://challenges.cloudflare.com",
		"font-src 'self' data: https:",
		"connect-src 'self' https: wss:"
	].join('; ')
};

function withSecurityHeaders(response, request) {
	const headers = new Headers(response?.headers);
	for (const [name, value] of Object.entries(DEFAULT_SECURITY_HEADERS)) {
		if (!headers.has(name)) headers.set(name, value);
	}
	const protocol = new URL(request.url).protocol;
	if (protocol === 'https:') {
		headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
	}
	return new Response(response?.body, {
		status: response?.status ?? 500,
		statusText: response?.statusText,
		headers
	});
}

function redirectHttpToHttps(request, env) {
	const url = new URL(request.url);
	if (url.protocol !== 'http:' || !['staging', 'production'].includes(env?.ENVIRONMENT)) return null;
	url.protocol = 'https:';
	return Response.redirect(url.toString(), 308);
}

export async function checkScheduledAuth(req, env) {
	if (req.method !== 'POST') {
		return { ok: false, status: 405, message: 'Method Not Allowed: Scheduled trigger requires POST' };
	}

	// 1. x-admin-secret 历史兼容入口必须坚决废弃
	if (req.headers.get('x-admin-secret')) {
		return { ok: false, status: 401, message: 'x-admin-secret is deprecated and forbidden' };
	}

	// 2. 系统内部安全头校验 (独立 scheduled_secret 专用校验，与管理员 JWT 严格分离)
	const secretHeader = req.headers.get('x-scheduled-secret');
	if (secretHeader !== null && secretHeader !== undefined) {
		if (typeof secretHeader !== 'string' || secretHeader.length === 0 || secretHeader.trim() !== secretHeader) {
			return { ok: false, status: 401, message: 'Invalid scheduled secret format' };
		}

		const isProdOrStaging = env?.ENVIRONMENT === 'staging' || env?.ENVIRONMENT === 'production' || (!env?.dev && !env?.DEV && env?.ENVIRONMENT !== 'development');
		const expected = env?.scheduled_secret;

		if (isProdOrStaging) {
			// Staging 与 Production 必须配置独立的 scheduled_secret，严禁回退至 jwt_secret
			if (!expected) {
				return { ok: false, status: 500, message: 'scheduled_secret is not configured' };
			}

			// 强物理隔离：scheduled_secret 严禁与其他机密发生碰撞
			if (
				(env?.jwt_secret && expected === env.jwt_secret) ||
				(env?.init_secret && expected === env.init_secret) ||
				(env?.totp_enc_key && expected === env.totp_enc_key) ||
				(env?.email_enc_key && expected === env.email_enc_key)
			) {
				return { ok: false, status: 500, message: 'scheduled_secret must be isolated from other secrets' };
			}

			if (scheduledTimingSafeEqual(secretHeader, expected)) {
				return { ok: true };
			}
			return { ok: false, status: 401, message: 'Invalid scheduled secret' };
		}

		// 本地开发环境仅在显式开发模式下允许降级
		if (expected) {
			if (scheduledTimingSafeEqual(secretHeader, expected)) return { ok: true };
			return { ok: false, status: 401, message: 'Invalid scheduled secret' };
		}
		if (env?.jwt_secret && scheduledTimingSafeEqual(secretHeader, env.jwt_secret)) {
			return { ok: true };
		}
		return { ok: false, status: 500, message: 'scheduled_secret is not configured' };
	}

	// 3. 真实管理员凭据校验 (JWT + KV 真实会话 + 封禁状态 + RBAC 真实角色判权)
	const authHeader = req.headers.get('Authorization') || req.headers.get('authorization') || req.headers.get('token');
	if (!authHeader) {
		return { ok: false, status: 401, message: '未授权的调度触发请求 (Unauthorized scheduled trigger)' };
	}

	try {
		const payload = await jwtUtils.verifyToken({ env }, authHeader);
		if (!payload) {
			return { ok: false, status: 401, message: '凭证无效或已过期 (Invalid or expired token)' };
		}

		// 明确拒绝受限通知凭证执行任何管理任务
		if (payload.purpose === 'restricted_notice') {
			return { ok: false, status: 403, message: '受限通知凭证无权访问管理调度接口 (Restricted token cannot access scheduled tasks)' };
		}

		if (!payload.userId) {
			return { ok: false, status: 401, message: '凭证缺少用户身份信息 (Missing userId)' };
		}

		if (!env?.kv) {
			return { ok: false, status: 500, message: '系统 KV 服务不可用 (KV storage unavailable)' };
		}

		const authInfo = await readAuthorizedSession({ env }, payload.userId, payload.token);
		if (!authInfo || !Array.isArray(authInfo.tokens) || !authInfo.tokens.includes(payload.token)) {
			return { ok: false, status: 401, message: '会话已过期或已被注销 (Session expired or revoked)' };
		}

		const current = await getUserDb({ env }).prepare(
			'SELECT user_id, email, type, auth_version, status, is_del FROM user WHERE user_id = ?'
		).bind(payload.userId).first();
		if (!current || current.is_del !== 0 || current.status !== 0 || payload.purpose
			|| authVersionOf(payload) !== authVersionOf(current)) {
			return { ok: false, status: 401, message: 'Session expired or revoked' };
		}
		authInfo.user = { userId: current.user_id, email: current.email, type: current.type, status: current.status, isDel: current.is_del };

		if (authInfo.user && authInfo.user.status === 1) {
			return { ok: false, status: 403, message: '该账号已被封禁 (Banned user cannot trigger scheduled tasks)' };
		}

		// 绝不使用 email.includes('admin') 等不安全猜测，通过系统既有 RBAC 与站长判定执行安全鉴权
		const isAdmin = isAdminUser({ env }, authInfo.user);
		let hasPerm = false;
		if (isAdmin) {
			hasPerm = true;
		} else {
			try {
				const permKeys = await permService.userPermKeys({ env }, authInfo.user.userId);
				hasPerm = permKeys.includes('*') || permKeys.includes('setting:set') || permKeys.includes('admin:*');
			} catch (_) {}
		}

		if (!hasPerm) {
			return { ok: false, status: 403, message: '权限不足：仅系统管理员有权手动触发后台调度 (Forbidden: Admin role required)' };
		}

		return { ok: true, user: authInfo.user };
		} catch (_) {
			return { ok: false, status: 401, message: 'Authentication verification failed' };
		}
}

export default {
	 async fetch(req, env, ctx) {

		const url = new URL(req.url)
		const httpsRedirect = redirectHttpToHttps(req, env);
		if (httpsRedirect) return withSecurityHeaders(httpsRedirect, req);

		if (url.pathname === '/api/version' && req.method === 'GET') {
			const version = env.CF_VERSION_METADATA;
			const sha = version?.tag;
			const versionId = version?.id;
			const identified = typeof sha === 'string' && /^[0-9a-f]{40}$/.test(sha)
				&& typeof versionId === 'string' && versionId.length > 0;
			return withSecurityHeaders(Response.json(identified
				? { sha, versionId }
				: { errorCode: 'release_identity_unavailable' }, {
				status: identified ? 200 : 503,
				headers: { 'Cache-Control': 'no-store' }
			}), req);
		}

		if (url.pathname === '/api/scheduled' || url.pathname.startsWith('/api/scheduled')) {
			const auth = await checkScheduledAuth(req, env);
			if (!auth.ok) {
				return withSecurityHeaders(new Response(JSON.stringify({ code: auth.status, message: auth.message }), {
					status: auth.status,
					headers: { 'Content-Type': 'application/json' }
				}), req);
			}

			if (!await drainIgnoredBody(req)) {
				return withSecurityHeaders(Response.json({ code: 413, message: 'Request body too large' }, { status: 413 }), req);
			}
			const cronParam = url.searchParams.get('cron') || '*/5 * * * *';
			await this.scheduled({ cron: cronParam, type: 'scheduled', scheduledTime: Date.now() }, env, ctx);
			return withSecurityHeaders(new Response(JSON.stringify({ success: true, ran: cronParam }), {
				status: 200,
				headers: { 'Content-Type': 'application/json' }
			}), req);
		}

		if (url.pathname.startsWith('/api/')) {
			url.pathname = url.pathname.replace('/api', '')
			req = new Request(url.toString(), req)
			return withSecurityHeaders(await app.fetch(req, env, ctx), req);
		}

		if (
			url.pathname === '/webhooks' ||
			url.pathname.startsWith('/webhooks/') ||
			url.pathname.startsWith('/.well-known/') ||
			url.pathname === '/oauth/token' ||
			url.pathname === '/oauth/userinfo' ||
			url.pathname === '/oauth/authorize/info' ||
			(url.pathname === '/oauth/authorize' && req.method === 'POST')
		) {
			return withSecurityHeaders(await app.fetch(req, env, ctx), req);
		}

		if (url.pathname.startsWith('/cdn-cgi/handler/scheduled')) {
			const auth = await checkScheduledAuth(req, env);
			if (!auth.ok) {
				return withSecurityHeaders(new Response(auth.message, { status: auth.status }), req);
			}
			if (!await drainIgnoredBody(req)) {
				return withSecurityHeaders(Response.json({ code: 413, message: 'Request body too large' }, { status: 413 }), req);
			}
			const cronParam = url.searchParams.get('cron') || '*/5 * * * *';
			await this.scheduled({ cron: cronParam, type: 'scheduled', scheduledTime: Date.now() }, env, ctx);
			return withSecurityHeaders(new Response('Ran scheduled event: ' + cronParam, { status: 200 }), req);
		}

		 // Avatars and backgrounds are public by policy. This route reads through
		 // the same storage resolver as the write path (KV, R2, S3/B2), so public
		 // assets keep loading when the operator switches engine. A key that
		 // fails the allowlist returns an empty response rather than null: the
		 // handler's return value is a Response, and handing back null makes
		 // workerd throw an uncaught exception for a merely malformed URL.
		 if (url.pathname.startsWith('/static/')) {
			 const response = await readObjectForRequest({ env }, url.pathname.substring(1), url);
				 return withSecurityHeaders(response || new Response('Object Not Found', { status: 404 }), req);
		 }

		 // Signed attachment capabilities are minted as origin-relative
		 // `/oss/<key>?...` URLs and consumed directly by the browser (inline
		 // images, download links, Telegram share pages). Without this route
		 // they fell through to the SPA asset handler and no signed URL could
		 // ever be served.
		 if (url.pathname.startsWith('/oss/')) {
			 const response = await readObjectForRequest({ env }, url.pathname.slice('/oss/'.length), url);
				 return withSecurityHeaders(response || new Response('Object Not Found', { status: 404 }), req);
		 }

		 // Legacy alias kept for previously issued links. The path prefix here
		 // *is* the object namespace, so the key is the path minus the leading
		 // slash (`attachments/<name>`) — not the text after `/attachments/`.
		 if (url.pathname.startsWith('/attachments/')) {
			 const response = await readObjectForRequest({ env }, url.pathname.substring(1), url);
				 return withSecurityHeaders(response || new Response('Object Not Found', { status: 404 }), req);
		 }

		if (url.pathname.startsWith('/login/challenge/')) {
			const loginReq = new Request(new URL('/login/' + url.search, req.url), req);
			return withSecurityHeaders(await env.assets.fetch(loginReq), req);
		}

		const assetRes = await env.assets.fetch(req);
		if (
			(url.pathname.startsWith('/assets/') || url.pathname.startsWith('/login/assets/')) &&
			!/\.html?$/i.test(url.pathname) &&
			/\btext\/html\b/i.test(assetRes?.headers?.get('Content-Type') || '')
		) {
			return withSecurityHeaders(new Response('Asset Not Found', {
				status: 404,
				headers: {
					'Content-Type': 'text/plain; charset=utf-8',
					'Cache-Control': 'no-store'
				}
			}), req);
		}

		return withSecurityHeaders(assetRes, req);
	},
	email: email,
	async scheduled(c, env, ctx) {
		const failures = [];
		const run = async (name, task) => {
			try {
				await task();
			} catch (_) {
				failures.push(name);
				console.error(JSON.stringify({ event: 'maintenance_failed', task: name }));
			}
		};
		await run('object_deletion', () => attService.drainObjectDeletionQueue({ env }, null, { limit: 200 }));
		await run('ai_budget_cleanup', () => purgeAiBudgets({ env }));
		await run('inbound_raw_cleanup', () => cleanupExpiredInboundClaims({ env }, { limit: 100 }));
		await run('outbound_tasks', () => maintainOutboundTasks({ env }, { limit: 100 }));
		await run('outbound_reconcile', () => emailService.reconcileUnknownOutbound({ env }, { limit: 20 }));
		await run('forward_tasks', () => forwardService.processForwardTasks({ env }, { limit: 20 }));
		await run('security_operation_cleanup', async () => {
			const db = getUserDb({ env });
			const tables = [
				{ name: 'auth_security_operation', sql: 'DELETE FROM auth_security_operation WHERE rowid IN (SELECT rowid FROM auth_security_operation WHERE expires_at < unixepoch() LIMIT 500)' },
				{ name: 'auth_totp_replay', sql: 'DELETE FROM auth_totp_replay WHERE rowid IN (SELECT rowid FROM auth_totp_replay WHERE expires_at < unixepoch() LIMIT 500)' }
			];
			for (const t of tables) {
				for (let round = 0; round < 10; round++) {
					const r = await db.prepare(t.sql).run();
					if (!r.meta?.changes) break;
				}
			}
		});
		// Keep this separate: a pre-migration database without the new table must
		// not roll back the auth-table cleanup above.
		await run('session_revocation_cleanup', async () => {
			const db = getUserDb({ env });
			await db.prepare(`DELETE FROM session_revocation WHERE rowid IN
				(SELECT rowid FROM session_revocation WHERE expires_at < unixepoch() LIMIT 500)`).run();
			await db.prepare(`DELETE FROM session_capacity WHERE user_id IN
				(SELECT user_id FROM session_capacity WHERE expires_at < unixepoch() LIMIT 500)`).run();
		});
		await run('rate_limit_cleanup', async () => {
			const db = getUserDb({ env });
			for (let round = 0; round < 10; round++) {
				const r = await db.prepare(
					'DELETE FROM rate_limit_counter WHERE rowid IN (SELECT rowid FROM rate_limit_counter WHERE expires_at < unixepoch() LIMIT 500)'
				).run();
				if (!r.meta?.changes) break;
			}
		});
		if (c?.cron === '*/30 * * * *') {
			await run('analytics', () => analysisService.refreshEchartsCache({ env }));
		} else {
			await run('notification_outbox', () => decisionNoticeService.processOutboxBatch({ env }));
			if (c?.cron !== '*/5 * * * *' && c?.cron !== '* * * * *') {
				await run('verification_records', () => verifyRecordService.clearRecord({ env }));
				await run('daily_send_counts', () => userService.resetDaySendCount({ env }));
				await run('unbound_identities', () => oauthService.clearNoBindOathUser({ env }));
				await run('analytics', () => analysisService.refreshEchartsCache({ env }));
			}
		}
		// Run the bounded retention sweep on every scheduled invocation. A daily
		// 50-per-phase budget cannot drain a mailbox receiving more than 50
		// spam/trash items per day.
		await run('trash_retention', () => emailService.clearTrashAndSpam({ env }));
		await run('noone_retention', () => clearNoOne({ env }));
		if (failures.length) throw new Error(`Maintenance tasks failed: ${failures.join(', ')}`);
	},
};
