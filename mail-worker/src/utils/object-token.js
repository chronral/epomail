const encoder = new TextEncoder();

const DEFAULT_TTL_SECONDS = 300;
const MAX_TTL_SECONDS = 7 * 24 * 3600;
const DEFAULT_STATIC_TTL_SECONDS = 3600;
const OBJECT_CAPABILITY_VERSION = 3;

function base64UrlEncode(bytes) {
	let binary = '';
	for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(value) {
	const normalized = String(value).replace(/-/g, '+').replace(/_/g, '/');
	const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
	return Uint8Array.from(atob(padded), char => char.charCodeAt(0));
}

async function importKey(c) {
	const secret = c?.env?.jwt_secret;
	if (!secret || typeof secret !== 'string' || !secret.trim()) {
		throw new Error('jwt_secret is not configured');
	}
	return crypto.subtle.importKey(
		'raw',
		encoder.encode(secret.trim()),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign', 'verify']
	);
}

/**
 * Derive a non-secret, domain-separated per-session tag bound into v3 admin object URLs.
 * Raw session tokens and JWTs are never placed in URLs or logs.
 */
export async function deriveAdminSessionTag(c, adminUserId, sessionToken) {
	const aid = Number(adminUserId);
	if (!Number.isSafeInteger(aid) || aid <= 0) {
		throw new Error('Valid adminUserId is required to derive admin session tag');
	}
	if (typeof sessionToken !== 'string' || !sessionToken.trim()) {
		throw new Error('Session token is required to derive admin session tag');
	}
	const cryptoKey = await importKey(c);
	const mac = await crypto.subtle.sign(
		'HMAC',
		cryptoKey,
		encoder.encode(`epomail-admin-session-tag-v3\n${aid}\n${sessionToken}`)
	);
	return base64UrlEncode(new Uint8Array(mac).slice(0, 16));
}

function signedMessage(key, expiresAt, ownerUserId, adminScope = null) {
	if (adminScope) {
		const { adminUserId, authVersion, privacyEpoch, sessionId, sessionTag } = adminScope;
		if (!ownerUserId) {
			return `epomail-object-v3-admin-unassigned\n${key}\n${expiresAt}\n${adminUserId}\n${authVersion}\n${privacyEpoch}\n${sessionId}\n${sessionTag}`;
		}
		return `epomail-object-v3-admin-cross\n${key}\n${expiresAt}\n${ownerUserId}\n${adminUserId}\n${authVersion}\n${privacyEpoch}\n${sessionId}\n${sessionTag}`;
	}
	return `epomail-object-v3-owner\n${key}\n${expiresAt}\n${ownerUserId}`;
}

function clampTtl(ttlSeconds) {
	const ttl = Number(ttlSeconds);
	if (!Number.isFinite(ttl) || ttl <= 0) return DEFAULT_TTL_SECONDS;
	return Math.min(Math.floor(ttl), MAX_TTL_SECONDS);
}

/**
 * Short-lived v3 capability signature for worker-hosted attachment URLs.
 * Owner capabilities bind key + exp + owner uid.
 * Admin capabilities additionally bind aid + authVersion + privacyEpoch + sessionId + sessionTag.
 */
export async function signObjectAccess(c, key, {
	ttlSeconds = DEFAULT_TTL_SECONDS,
	userId = null,
	adminUserId = null,
	authVersion = 0,
	privacyEpoch = 0,
	sessionId = 0,
	sessionTag = ''
} = {}) {
	if (!key || typeof key !== 'string') {
		throw new Error('Valid object key is required');
	}
	const cryptoKey = await importKey(c);
	const expiresAt = Math.floor(Date.now() / 1000) + clampTtl(ttlSeconds);
	const ownerUserId = Number(userId ?? 0);
	if (!Number.isSafeInteger(ownerUserId) || ownerUserId < 0) {
		throw new Error('Invalid owner userId');
	}

	let adminScope = null;
	if (adminUserId !== null && adminUserId !== undefined) {
		const parsedAdminId = Number(adminUserId);
		const parsedAuthVersion = Number(authVersion);
		const parsedPrivacyEpoch = Number(privacyEpoch);
		const parsedSessionId = Number(sessionId ?? 0);
		if (
			!Number.isSafeInteger(parsedAdminId) || parsedAdminId <= 0 ||
			!Number.isSafeInteger(parsedAuthVersion) || parsedAuthVersion < 0 ||
			!Number.isSafeInteger(parsedPrivacyEpoch) || parsedPrivacyEpoch < 0 ||
			!Number.isSafeInteger(parsedSessionId) || parsedSessionId < 0 ||
			typeof sessionTag !== 'string' || sessionTag.length < 16
		) {
			throw new Error('Complete admin session and privacy epoch scope is required for admin object capability');
		}
		adminScope = {
			adminUserId: parsedAdminId,
			authVersion: parsedAuthVersion,
			privacyEpoch: parsedPrivacyEpoch,
			sessionId: parsedSessionId,
			sessionTag
		};
	} else if (ownerUserId <= 0) {
		throw new Error('Non-admin attachment capability requires positive owner userId');
	}

	const signature = await crypto.subtle.sign(
		'HMAC',
		cryptoKey,
		encoder.encode(signedMessage(key, expiresAt, ownerUserId, adminScope))
	);
	return {
		v: OBJECT_CAPABILITY_VERSION,
		exp: expiresAt,
		uid: ownerUserId,
		...(adminScope
			? {
				aid: adminScope.adminUserId,
				av: adminScope.authVersion,
				pe: adminScope.privacyEpoch,
				sid: adminScope.sessionId,
				st: adminScope.sessionTag
			}
			: {}),
		sig: base64UrlEncode(signature)
	};
}

export async function buildSignedObjectUrl(c, key, options = {}) {
	const token = await signObjectAccess(c, key, options);
	const params = new URLSearchParams({
		v: String(token.v),
		exp: String(token.exp),
		uid: String(token.uid),
		...(token.aid
			? {
				aid: String(token.aid),
				av: String(token.av),
				pe: String(token.pe),
				sid: String(token.sid),
				st: token.st
			}
			: {}),
		sig: token.sig
	});
	return `/oss/${key}?${params.toString()}`;
}

function parseStrictNonNegInt(raw) {
	if (typeof raw !== 'string') return null;
	const trimmed = raw.trim();
	if (!/^\d+$/.test(trimmed)) return null;
	const num = Number(trimmed);
	return Number.isSafeInteger(num) && num >= 0 ? num : null;
}

/**
 * Verify a v3 attachment capability. Returns the verified claim object or null.
 * Legacy v1/v2 tokens, missing configuration, malformed values and bad signatures all fail closed.
 */
export async function verifyObjectAccess(c, key, url) {
	try {
		if (!key || typeof key !== 'string') return null;
		// Promote to v3 and retire all legacy v1/v2 links immediately so un-expirable
		// session/privacy-epoch-free capabilities cannot linger until natural TTL expiry.
		if (url?.searchParams?.get('v') !== String(OBJECT_CAPABILITY_VERSION)) return null;
		const exp = parseStrictNonNegInt(url?.searchParams?.get('exp'));
		const uidRaw = url?.searchParams?.get('uid');
		const uid = uidRaw === null ? 0 : parseStrictNonNegInt(uidRaw);
		const sig = url?.searchParams?.get('sig') || '';
		if (!exp || exp <= 0 || !sig || uid === null) return null;

		let adminScope = null;
		const hasAdminParams = ['aid', 'av', 'pe', 'sid', 'st'].some(param => url?.searchParams?.has(param));
		if (key.startsWith('attachments/') && (uid === 0 || hasAdminParams)) {
			const aid = parseStrictNonNegInt(url?.searchParams?.get('aid'));
			const av = parseStrictNonNegInt(url?.searchParams?.get('av'));
			const pe = parseStrictNonNegInt(url?.searchParams?.get('pe'));
			const sid = parseStrictNonNegInt(url?.searchParams?.get('sid'));
			const st = url?.searchParams?.get('st') || '';
			if (!aid || aid <= 0 || av === null || pe === null || sid === null || st.length < 16) {
				return null;
			}
			adminScope = { adminUserId: aid, authVersion: av, privacyEpoch: pe, sessionId: sid, sessionTag: st };
		} else if (hasAdminParams || uid <= 0) {
			return null;
		}

		const now = Math.floor(Date.now() / 1000);
		if (exp < now) return null;
		if (exp > now + MAX_TTL_SECONDS + 60) return null;

		const cryptoKey = await importKey(c);
		const valid = await crypto.subtle.verify(
			'HMAC',
			cryptoKey,
			base64UrlDecode(sig),
			encoder.encode(signedMessage(key, exp, uid, adminScope))
		);
		if (!valid) return null;
		return adminScope
			? { v: OBJECT_CAPABILITY_VERSION, exp, userId: uid, ...adminScope }
			: { v: OBJECT_CAPABILITY_VERSION, exp, userId: uid };
	} catch (_) {
		return null;
	}
}

export const OBJECT_TOKEN_DEFAULTS = {
	version: OBJECT_CAPABILITY_VERSION,
	tokenTtlSeconds: DEFAULT_TTL_SECONDS,
	staticUrlTtlSeconds: DEFAULT_STATIC_TTL_SECONDS,
	maxTtlSeconds: MAX_TTL_SECONDS
};

export default {
	deriveAdminSessionTag,
	signObjectAccess,
	buildSignedObjectUrl,
	verifyObjectAccess,
	OBJECT_TOKEN_DEFAULTS
};
