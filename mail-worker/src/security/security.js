import BizError from '../error/biz-error';
import constant from '../const/constant';
import dayjs from 'dayjs';
import userService from '../service/user-service';
import { t } from '../i18n/i18n'
import app from '../hono/hono';
import { isAdminUser } from '../utils/admin-utils';
import { authVersionOf } from '../utils/one-time-credential.js';
import { refreshSessionAuthInfo, readVerifiedBearerSession, revokeAllUserSessions } from '../utils/session-auth-store.js';

const exclude = [
	'/login',
	'/register',
	'/oss/',
	'/setting/websiteConfig',
	'/webhooks',
	'/init',
	'/public/genToken',
	'/public/profile',
	'/telegram',
	'/oauth',
	'/api/oauth',
	'/.well-known',
	'/notice/restricted'
];

const requirePerms = [
	'/email/send',
	'/email/delete',
	'/account/list',
	'/account/delete',
	'/account/add',
	'/analysis/echarts',
	'/role/add',
	'/role/list',
	'/role/delete',
	'/role/tree',
	'/role/set',
	'/role/setDefault',
	'/allEmail/list',
	'/allEmail/delete',
	'/allEmail/batchDelete',
	'/allEmail/latest',
	'/allEmail/outbound/unknown',
	'/allEmail/outbound/resolve',
	'/setting/setBackground',
	'/setting/deleteBackground',
	'/setting/set',
	'/setting/query',
	'/setting/setBlacklist',
	'/admin/oauthApp/list',
	'/admin/oauthApp/add',
	'/admin/oauthApp/update',
	'/admin/oauthApp/resetSecret',
	'/admin/oauthApp/status',
	'/admin/oauthApp/delete',
	'/user/delete',
	'/user/setPwd',
	'/user/setStatus',
	'/user/setType',
	'/user/list',
	'/user/restore',
	'/user/resetSendCount',
	'/user/resetTotp',
	'/user/add',
	'/user/deleteAccount',
	'/user/allAccount',
	'/user/purgeEmails',
	'/user/sendWelcomeEmail',
	'/regKey/add',
	'/regKey/list',
	'/regKey/delete',
	'/regKey/clearNotUse',
	'/regKey/history',
	'/setting/db/status',
	'/setting/globalEmailConfig',
	'/setting/sendWelcomeEmail',
	'/setting/sendGlobalEmail',
	'/setting/ai/test',
	'/setting/ai/models',
	'/setting/s3/test',
	'/setting/db/test',
	'/setting/storage/scan',
	'/setting/storage/cleanup',
	'/setting/storage/orphans/cleanup',
	'/setting/security/encryption-status',
	'/setting/security/email-key/migrate',
	'/setting/security/email-key/rollback',
	'/setting/security/byo-storage/migrate',
	'/setting/security/byo-storage/rollback',
	'/setting/security/oauth-apps/migrate',
	'/oauth/verify',
	'/my/delete',
	'/audit/list',
	'/audit/action',
	'/audit/adjudicate',
	'/audit/purge',
	'/audit/circuit-breaker',
	'/audit/outbox/list',
	'/audit/outbox/retry',
	'/audit/outbox/process'
];

const premKey = {
	'email:delete': ['/email/delete'],
	'email:send': ['/email/send'],
	'account:add': ['/account/add'],
	'account:query': ['/account/list'],
	'account:delete': ['/account/delete'],
	'my:delete': ['/my/delete'],
	'role:add': ['/role/add'],
	'role:set': ['/role/set','/role/setDefault'],
	'role:query': ['/role/list', '/role/tree'],
	'role:delete': ['/role/delete'],
	'user:query': ['/user/list','/user/allAccount'],
	'user:add': ['/user/add', '/user/sendWelcomeEmail'],
	'user:reset-send': ['/user/resetSendCount'],
	'user:set-pwd': ['/user/setPwd'],
	'user:set-status': ['/user/setStatus', '/user/restore', '/user/resetTotp'],
	'user:set-type': ['/user/setType'],
	'user:delete': ['/user/delete','/user/deleteAccount', '/user/purgeEmails'],
	'all-email:query': ['/allEmail/list','/allEmail/latest','/allEmail/outbound/unknown'],
	'all-email:delete': ['/allEmail/delete','/allEmail/batchDelete','/allEmail/outbound/resolve'],
	'setting:query': ['/setting/query', '/admin/oauthApp/list', '/setting/db/status', '/setting/globalEmailConfig', '/setting/security/encryption-status', '/audit/list', '/audit/circuit-breaker', '/audit/outbox/list'],
	'setting:set': [
		'/setting/set', '/setting/setBackground','/setting/deleteBackground','/setting/setBlacklist',
		'/admin/oauthApp/add', '/admin/oauthApp/update', '/admin/oauthApp/resetSecret', '/admin/oauthApp/status', '/admin/oauthApp/delete',
		'/setting/sendWelcomeEmail', '/setting/sendGlobalEmail', '/setting/globalEmailConfig',
		'/setting/ai/test', '/setting/ai/models', '/setting/s3/test', '/setting/db/test', '/setting/storage/scan', '/setting/storage/cleanup', '/setting/storage/orphans/cleanup',
		'/setting/security/email-key/migrate', '/setting/security/email-key/rollback',
		'/setting/security/byo-storage/migrate', '/setting/security/byo-storage/rollback',
		'/setting/security/oauth-apps/migrate',
		'/oauth/verify',
		'/audit/action', '/audit/adjudicate', '/audit/purge', '/audit/circuit-breaker',
		'/audit/outbox/list', '/audit/outbox/retry', '/audit/outbox/process'
	],
	'audit:Manage': ['/audit/outbox/list', '/audit/outbox/retry', '/audit/outbox/process'],
	'analysis:query': ['/analysis/echarts'],
	'reg-key:add': ['/regKey/add'],
	'reg-key:query': ['/regKey/list','/regKey/history'],
	'reg-key:delete': ['/regKey/delete','/regKey/clearNotUse'],
};

/**
 * Segment-aware prefix matching. `path.startsWith('/login')` would also match
 * `/login-evil`; every exemption and permission lookup must use this helper.
 */
export function pathMatches(path, prefix) {
	if (typeof path !== 'string' || typeof prefix !== 'string' || !prefix) return false;
	if (prefix.endsWith('/')) return path.startsWith(prefix);
	return path === prefix || path.startsWith(prefix + '/');
}

app.use('*', async (c, next) => {

	const path = c.req.path;

	const isOauthVerify = pathMatches(path, '/oauth/verify');
	const excluded = exclude.some(item => pathMatches(path, item));

	if (excluded && !isOauthVerify) {
		return await next();
	}

	if (pathMatches(path, '/public')) {

		// The legacy global bearer has no owner/session/version metadata. Disable
		// the entire legacy API rather than let old tokens survive factor changes.
		throw new BizError(t('publicTokenFail'), 403, 'legacy_public_api_disabled');
	}

	const jwt = c.req.header(constant.TOKEN_HEADER) || c.req.header('token');

	const permissionKeys = requirePerms.some(prefix => pathMatches(path, prefix))
		? Object.keys(premKey).filter(key => premKey[key].some(prefix => pathMatches(path, prefix)))
		: null;
	const { claims: result, session, currentUser } = await readVerifiedBearerSession(c, jwt, permissionKeys);

	if (!result) {
		throw new BizError(t('authExpired'), 401);
	}

	// 严防凭据混用：受限处置通知专用凭据绝不可用于访问常规邮箱业务接口
	if (result.purpose === 'restricted_notice') {
		throw new BizError('受限通知凭证无权访问常规邮箱接口 (Restricted token cannot access regular APIs)', 403);
	}

	const { userId, token, loginEmail } = result;
	if (loginEmail) {
		c.set('loginEmail', loginEmail);
	}
	let authInfo = session;

	if (!authInfo || !authInfo.user || !Array.isArray(authInfo.tokens)) {
		throw new BizError(t('authExpired'), 401);
	}

	if (!authInfo.tokens.includes(token)) {
		throw new BizError(t('authExpired'), 401);
	}

	if (currentUser?.user_id == null || Number(currentUser.is_del) !== 0) {
		await revokeAllUserSessions(c, userId, { ignoreKvError: true });
		throw new BizError(t('authExpired'), 401);
	}

	if (authVersionOf(result) !== authVersionOf(currentUser)) {
		throw new BizError(t('authExpired'), 401);
	}

	if (Number(currentUser.status) !== 0) {
		await revokeAllUserSessions(c, userId, { ignoreKvError: true });
		throw new BizError(t('isBanUser'), 403);
	}

	const currentIdentity = {
		userId: currentUser.user_id,
		email: currentUser.email,
		type: currentUser.type,
		isDel: currentUser.is_del,
		status: currentUser.status,
		authVersion: currentUser.auth_version
	};

	if (permissionKeys !== null && !currentUser.allowed && !isAdminUser(c, currentIdentity)) {
		throw new BizError(t('unauthorized'), 403);
	}

	const refreshTime = dayjs(authInfo.refreshTime).startOf('day');
	const nowTime = dayjs().startOf('day')

	if (!nowTime.isSame(refreshTime)) {
		authInfo.refreshTime = dayjs().toISOString();
		await userService.updateUserInfo(c, currentIdentity.userId);
		const refreshed = await refreshSessionAuthInfo(c, userId, authInfo);
		if (refreshed?.user) authInfo = refreshed;
	}

	// A daily refresh may return an older KV replica. D1 owns identity and role.
	c.set('user', { ...authInfo.user, ...currentIdentity });
	c.set('sessionContext', { sessionId: Number(currentUser?.session_id) || 0, token });

	return await next();
});
