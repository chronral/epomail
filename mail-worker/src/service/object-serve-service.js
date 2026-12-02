import r2Service from './r2-service';
import attService from './att-service';
import { normalizeObjectKey } from '../utils/object-key-utils';
import { verifyObjectAccess, deriveAdminSessionTag } from '../utils/object-token';
import { getUserDb, getMailDb } from '../utils/db-accessor.js';
import { isAdminUser } from '../utils/admin-utils.js';
import { authVersionOf } from '../utils/one-time-credential.js';
import { readAuthoritativePrivacyState } from '../utils/privacy-mode.js';
import { isSessionRevoked } from '../utils/session-revocation.js';
import KvConst from '../const/kv-const.js';

async function verifyAdminSessionActive(c, adminUserId, sessionId, sessionTag) {
	if (!sessionTag || typeof sessionTag !== 'string') return false;
	const userDb = getUserDb(c);
	if (!userDb || typeof userDb.prepare !== 'function') return false;
	const now = Math.floor(Date.now() / 1000);

	async function matchesActiveToken(token) {
		if (typeof token !== 'string' || !token) return false;
		if (await isSessionRevoked(c, adminUserId, token)) return false;
		return (await deriveAdminSessionTag(c, adminUserId, token)) === sessionTag;
	}

	if (Number.isSafeInteger(sessionId) && sessionId > 0) {
		try {
			const row = await userDb.prepare(
				'SELECT token, expires_at FROM user_session WHERE seq = ? AND user_id = ? LIMIT 1'
			).bind(sessionId, adminUserId).first();
			if (!row) return false;
			const exp = Number(row.expires_at ?? 0);
			if (exp > 0 && exp <= now) return false;
			return await matchesActiveToken(row.token);
		} catch (_) {
			return false;
		}
	}

	if (c?.env?.kv && typeof c.env.kv.get === 'function') {
		try {
			const kvRecord = await c.env.kv.get(KvConst.AUTH_INFO + adminUserId, { type: 'json' });
			if (kvRecord && Array.isArray(kvRecord.tokens)) {
				const horizons = kvRecord.sessionHorizons && typeof kvRecord.sessionHorizons === 'object'
					? kvRecord.sessionHorizons
					: {};
				for (const tok of kvRecord.tokens) {
					const horizon = horizons[tok];
					if (horizon != null && (!Number.isSafeInteger(Number(horizon)) || Number(horizon) <= now)) {
						continue;
					}
					if (await matchesActiveToken(tok)) return true;
				}
			}
		} catch (_) {
			// Fall through to D1 user_session check below.
		}
	}

	try {
		const res = await userDb.prepare(
			'SELECT token, expires_at FROM user_session WHERE user_id = ? ORDER BY seq DESC LIMIT 20'
		).bind(adminUserId).all();
		for (const row of res?.results || []) {
			const exp = Number(row.expires_at ?? 0);
			if (exp > 0 && exp <= now) continue;
			if (await matchesActiveToken(row.token)) return true;
		}
	} catch (_) {
		return false;
	}

	return false;
}

/**
 * Single read path for every worker-hosted object URL (`/oss/*`,
 * `/api/oss/*` and the legacy `/attachments/*` alias).
 *
 * The same verification rules must apply on all of them: the key allowlist is
 * enforced first, then `attachments/*` additionally requires a capability
 * signature bound to the key, expiry and owning user. `static/*` stays public
 * by policy. Returns null when the object must not be served, so callers can
 * respond with a uniform 404 that does not disclose whether the key exists.
 */
export async function readObjectForRequest(c, key, url) {
	const safeKey = normalizeObjectKey(key);
	if (!safeKey) return null;

	let ownerUserId = null;
	let filename = null;
	if (safeKey.startsWith('attachments/')) {
		const access = await verifyObjectAccess(c, safeKey, url);
		if (!access) return null;
		ownerUserId = access.userId || null;
		if (access.adminUserId) {
			const adminRow = await getUserDb(c).prepare(
				'SELECT email, status, is_del, auth_version FROM user WHERE user_id = ? LIMIT 1'
			).bind(access.adminUserId).first();
			if (
				!adminRow ||
				Number(adminRow.status) !== 0 ||
				Number(adminRow.is_del) !== 0 ||
				authVersionOf(adminRow) !== access.authVersion ||
				!isAdminUser(c, adminRow)
			) {
				return null;
			}
			const policy = await readAuthoritativePrivacyState(c);
			if (
				!policy.valid ||
				!policy.epochValid ||
				policy.mode === 2 ||
				policy.privacyEpoch !== access.privacyEpoch
			) {
				return null;
			}
			if (!await verifyAdminSessionActive(c, access.adminUserId, access.sessionId, access.sessionTag)) {
				return null;
			}
			if (!await attService.isAdminAllowedAttachmentReadWithPolicy(c, safeKey, ownerUserId || 0, policy)) {
				return null;
			}
		}
		// A capability signed before a ban/deletion must not outlive the account
		// state. This is the authoritative D1 check; KV token caches are not.
		if (ownerUserId) {
			const owner = await getUserDb(c).prepare(
				'SELECT status, is_del FROM user WHERE user_id = ? LIMIT 1'
			).bind(ownerUserId).first();
			if (!owner || Number(owner.status) !== 0 || Number(owner.is_del) !== 0) return null;
			try {
				const attachment = await getMailDb(c).prepare(
					'SELECT filename FROM attachments WHERE key = ? AND user_id = ? LIMIT 1'
				).bind(safeKey, ownerUserId).first();
				filename = attachment?.filename || null;
			} catch (_) {
				// A legacy/partial schema must not turn a valid object read into 500.
			}
		} else {
			if (!access.adminUserId) return null;
			const attachment = await getMailDb(c).prepare(
				'SELECT filename FROM attachments WHERE key = ? AND user_id = 0 LIMIT 1'
			).bind(safeKey).first();
			if (!attachment) return null;
			filename = attachment.filename || null;
		}
	}

	return await r2Service.toObjResponse(c, safeKey, ownerUserId, filename);
}

export default { readObjectForRequest };
