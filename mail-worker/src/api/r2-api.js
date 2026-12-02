import r2Service from '../service/r2-service';
import app from '../hono/hono';
import safeLogger from '../utils/safe-logger.js';
import result from '../model/result';
import attService from '../service/att-service';
import userContext from '../security/user-context';
import { normalizeObjectKey } from '../utils/object-key-utils';
import { isAdminUser } from '../utils/admin-utils';
import { buildSignedObjectUrl } from '../utils/object-token';
import { authVersionOf } from '../utils/one-time-credential.js';
import { readObjectForRequest } from '../service/object-serve-service';

function isPublicStaticKey(key, userId) {
	if (!key.startsWith('static/')) return false;
	if (!key.startsWith('static/avatar/')) return true;
	return key.startsWith(`static/avatar/${userId}/`);
}

app.get('/oss/*', async (c) => {
	const key = c.req.path.split('/oss/')[1];
	// Shared reader: key allowlist, then a capability signature bound to the
	// key/expiry/owner for `attachments/*`. `static/*` stays public by policy.
	const response = await readObjectForRequest(c, key, new URL(c.req.url));
	if (!response) {
		return c.text('Object Not Found', 404);
	}
	return response;
});

app.get('/oss-url/*', async (c) => {
	const key = normalizeObjectKey(c.req.path.split('/oss-url/')[1]);
	if (!key) {
		return c.json(result.fail('Object Not Found', 404), 404);
	}

	const user = userContext.getUser(c);
	const userId = user.userId;
	const admin = isAdminUser(c, user);

	let ownerUserId = null;
	let adminScoped = false;
	if (key.startsWith('attachments/')) {
		const ownOwners = await attService.findOwnedKeyOwners(c, [key], userId);
		if (ownOwners.has(key)) {
			ownerUserId = userId;
		} else if (admin) {
			const adminOwners = await attService.findAdminAllowedKeyOwners(c, [key]);
			if (!adminOwners.has(key)) {
				return c.json(result.fail('Object Not Found', 404), 404);
			}
			ownerUserId = adminOwners.get(key) || 0;
			adminScoped = true;
		} else {
			return c.json(result.fail('Object Not Found', 404), 404);
		}
	} else if (!isPublicStaticKey(key, userId)) {
		return c.json(result.fail('Object Not Found', 404), 404);
	}

	const downloadUrl = key.startsWith('attachments/')
		? await buildSignedObjectUrl(
			c,
			key,
			adminScoped
				? { userId: ownerUserId, adminUserId: userId, authVersion: authVersionOf(user), ttlSeconds: 300 }
				: { userId: ownerUserId, ttlSeconds: 300 }
		)
		: await r2Service.getDownloadUrl(c, key, null, ownerUserId);
	if (!downloadUrl) {
		return c.json(result.fail('Object Not Found', 404), 404);
	}
	return c.json(result.ok({ url: downloadUrl }));
});

/**
 * Sign a batch of keys for the current mailbox view. This is what lets inline
 * email images keep working after anonymous attachment URLs are removed: the
 * client asks for short-lived URLs only for keys it actually owns (or, for an
 * administrator, keys that exist in the attachment index).
 */
app.post('/oss-url/batch', async (c) => {
	const user = userContext.getUser(c);
	const userId = user.userId;
	const admin = isAdminUser(c, user);

	const body = await c.req.json().catch(() => ({}));
	if (!Array.isArray(body?.keys) || body.keys.some(key => typeof key !== 'string')) {
		return c.json(result.fail('Expected an array of object keys', 400, 'invalid_object_keys'), 400);
	}
	const requested = [...new Set(body.keys.map(key => key.trim()))];
	if (requested.length > 200) {
		return c.json(result.fail('At most 200 distinct object keys per request', 400, 'too_many_object_keys'), 400);
	}
	const uniqueKeys = requested.map(normalizeObjectKey).filter(Boolean);
	const attachmentKeys = uniqueKeys.filter(key => key.startsWith('attachments/'));
	const ownOwners = await attService.findOwnedKeyOwners(c, attachmentKeys, userId);
	const adminLookupKeys = admin ? attachmentKeys.filter(key => !ownOwners.has(key)) : [];
	const adminOwners = adminLookupKeys.length
		? await attService.findAdminAllowedKeyOwners(c, adminLookupKeys)
		: new Map();

	const urls = {};
	const outcomes = await Promise.allSettled(uniqueKeys.map(async (key) => {
		if (key.startsWith('attachments/')) {
			if (ownOwners.has(key)) {
				urls[key] = await buildSignedObjectUrl(c, key, { userId, ttlSeconds: 3600 });
				return;
			}
			if (!admin || !adminOwners.has(key)) return;
			const ownerUserId = adminOwners.get(key) || 0;
			urls[key] = await buildSignedObjectUrl(c, key, {
				userId: ownerUserId,
				adminUserId: userId,
				authVersion: authVersionOf(user),
				ttlSeconds: 3600
			});
			return;
		}
		if (isPublicStaticKey(key, userId)) {
			urls[key] = `/oss/${key}`;
		}
	}));

	const failures = outcomes.filter(outcome => outcome.status === 'rejected').length;
	if (failures) safeLogger.warn('object_batch_sign_failed', { count: failures });
	return c.json(result.ok({ urls, unavailable: requested.filter(key => !Object.hasOwn(urls, key)) }));
});
