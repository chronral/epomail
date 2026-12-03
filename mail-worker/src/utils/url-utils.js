/**
 * URL and Network Safety Utilities
 * Validates external endpoints to prevent SSRF against loopback, RFC 1918 private subnets, link-local and cloud metadata.
 */

function parseIpv4Octets(hostname) {
	if (typeof hostname !== 'string' || !/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(hostname)) {
		return null;
	}
	const parts = hostname.split('.').map(Number);
	return parts.length === 4 && parts.every(part => Number.isInteger(part) && part >= 0 && part <= 255)
		? parts
		: null;
}

function isPrivateIpv4(parts) {
	if (!Array.isArray(parts) || parts.length !== 4 || !parts.every(part => Number.isInteger(part) && part >= 0 && part <= 255)) {
		return false;
	}
	if (parts[0] === 0) return true; // 0.0.0.0/8
	if (parts[0] === 10) return true; // 10/8
	if (parts[0] === 127) return true; // 127/8
	if (parts[0] === 169 && parts[1] === 254) return true; // link-local / metadata
	if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true; // 172.16/12
	if (parts[0] === 192 && parts[1] === 168) return true; // 192.168/16
	if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true; // CGNAT 100.64/10
	if (parts[0] === 198 && (parts[1] === 18 || parts[1] === 19)) return true; // benchmark
	if (parts[0] === 192 && parts[1] === 0 && parts[2] === 0) return true; // IETF protocol assignments
	if (parts[0] === 192 && parts[1] === 0 && parts[2] === 2) return true; // TEST-NET-1
	if (parts[0] === 198 && parts[1] === 51 && parts[2] === 100) return true; // TEST-NET-2
	if (parts[0] === 203 && parts[1] === 0 && parts[2] === 113) return true; // TEST-NET-3
	if (parts[0] >= 224) return true; // Class D multicast (224/4) and Class E / broadcast (240/4)
	return false;
}

function isPrivateIpv6(hostname) {
	const inner = hostname.slice(1, -1).toLowerCase();
	if (!inner) return true;
	if (inner === '::' || inner === '::1') return true;
	if (/^fe[89ab][0-9a-f]:/.test(inner) || inner.startsWith('fec0:')) return true;
	if (inner.startsWith('ff')) return true; // ff00::/8 multicast
	if (inner.startsWith('fc') || inner.startsWith('fd')) return true; // unique local
	if (inner.startsWith('64:ff9b:')) return true; // NAT64
	if (inner.startsWith('2002:')) return true; // 6to4
	if (inner.startsWith('100::')) return true; // discard
	if (inner.startsWith('2001:db8:')) return true; // documentation
	if (inner.startsWith('::ffff:')) {
		const mapped = inner.slice('::ffff:'.length);
		if (mapped.includes('.')) {
			const parts = parseIpv4Octets(mapped);
			return parts ? isPrivateIpv4(parts) : true;
		}
		const hex = mapped.split(':');
		if (hex.length === 2) {
			const a = parseInt(hex[0], 16);
			const b = parseInt(hex[1], 16);
			if (Number.isFinite(a) && Number.isFinite(b)) {
				return isPrivateIpv4([(a >> 8) & 255, a & 255, (b >> 8) & 255, b & 255]);
			}
		}
		return true;
	}
	if (inner.startsWith('::')) {
		const compat = inner.slice(2);
		if (compat.includes('.')) {
			const parts = parseIpv4Octets(compat);
			return parts ? isPrivateIpv4(parts) : true;
		}
		const hex = compat.split(':');
		if (hex.length <= 2 && hex.every(h => /^[0-9a-f]{1,4}$/.test(h))) {
			return true;
		}
	}
	return false;
}

export function isSafePublicUrl(urlStr) {
	if (!urlStr || typeof urlStr !== 'string') return false;
	try {
		const parsed = new URL(urlStr);
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
		if (parsed.username || parsed.password) return false;

		const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
		if (!hostname) return false;

		if (
			hostname === 'localhost' ||
			hostname === '127.0.0.1' ||
			hostname === '0.0.0.0' ||
			hostname === '::1'
		) {
			return false;
		}
		if (
			hostname.endsWith('.localhost') ||
			hostname.endsWith('.local') ||
			hostname.endsWith('.internal') ||
			hostname.endsWith('.lan') ||
			hostname.endsWith('.home.arpa')
		) {
			return false;
		}
		if (
			hostname === 'metadata' ||
			hostname === 'metadata.google.internal' ||
			hostname === 'instance-data' ||
			hostname === 'kubernetes.default'
		) {
			return false;
		}

		if (hostname.startsWith('[') && hostname.endsWith(']')) {
			return !isPrivateIpv6(hostname);
		}

		if (/^[\d.]+$/.test(hostname)) {
			const parts = parseIpv4Octets(hostname);
			return parts ? !isPrivateIpv4(parts) : false;
		}

		return true;
	} catch {
		return false;
	}
}

/**
 * Resolve a hostname through DNS-over-HTTPS before a user-controlled storage
 * endpoint is used. Literal IP/hostname checks remain the first gate; this
 * second gate rejects names whose A/AAAA answers point into private space.
 * Workers cannot pin the resolved address for the later SDK connection, so
 * this is defense-in-depth, not a complete DNS-rebinding guarantee.
 */
export async function assertSafePublicUrl(urlStr, {
	fetchImpl = globalThis.fetch,
	timeoutMs = 3000,
	signal = null
} = {}) {
	if (signal?.aborted || !isSafePublicUrl(urlStr)) return false;
	let hostname;
	try {
		hostname = new URL(urlStr).hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
	} catch {
		return false;
	}
	if (!hostname) return false;
	if (isIpLiteral(hostname)) return true;
	if (typeof fetchImpl !== 'function') return false;

	const timeoutSignal = AbortSignal.timeout(Math.max(1, Number(timeoutMs) || 3000));
	let effectiveSignal = timeoutSignal;
	if (signal) {
		if (typeof AbortSignal.any === 'function') {
			effectiveSignal = AbortSignal.any([timeoutSignal, signal]);
		} else {
			const ctrl = new AbortController();
			const abortFrom = src => {
				if (!ctrl.signal.aborted) ctrl.abort(src.reason || new Error('Aborted'));
			};
			if (signal.aborted) abortFrom(signal);
			else signal.addEventListener('abort', () => abortFrom(signal), { once: true });
			timeoutSignal.addEventListener('abort', () => abortFrom(timeoutSignal), { once: true });
			effectiveSignal = ctrl.signal;
		}
	}

	let publicAnswer = false;
	const records = await Promise.all(['A', 'AAAA'].map(async (type) => {
		try {
			const response = await fetchImpl(
				`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(hostname)}&type=${type}`,
				{ headers: { accept: 'application/dns-json' }, signal: effectiveSignal }
			);
			if (!response?.ok) return { ok: false, data: null };
			const data = await response.json().catch(() => null);
			if (!data || typeof data !== 'object') return { ok: false, data: null };
			if (data.Status !== undefined && data.Status !== 0 && data.Status !== 3) {
				return { ok: false, data: null };
			}
			return { ok: true, data };
		} catch (_) {
			return { ok: false, data: null };
		}
	}));
	if (records.some(record => !record.ok)) return false;
	for (const { data } of records) {
		for (const answer of data?.Answer || []) {
			const value = String(answer?.data || '').trim().replace(/\.$/, '');
			if (!value) continue;
			if (!isIpLiteral(value)) {
				if (!isSafePublicUrl(`http://${value}`)) return false;
				continue;
			}
			// A/AAAA answers are normally IP literals; tolerate a provider that
			// returns an IPv4 value for the AAAA slot without constructing an
			// invalid bracketed URL.
			const probe = value.includes(':') ? `http://[${value}]` : `http://${value}`;
			if (!isSafePublicUrl(probe)) return false;
			publicAnswer = true;
		}
	}
	return publicAnswer;
}

function isIpLiteral(hostname) {
	if (hostname.includes(':')) return true;
	return parseIpv4Octets(hostname) !== null;
}

export default {
	isSafePublicUrl,
	assertSafePublicUrl
};
