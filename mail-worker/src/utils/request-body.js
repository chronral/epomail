import BizError from '../error/biz-error.js';

/**
 * Parse a JSON request body without allowing parser failures to escape as
 * unhandled exceptions. The API accepts object payloads only, which keeps
 * route destructuring and service validation deterministic for malformed,
 * empty, scalar, and array bodies.
 */
export async function readJsonObject(c) {
	let body;
	try {
		body = await c.req.json();
	} catch (_) {
		throw new BizError('Invalid JSON request body', 400, 'INVALID_JSON');
	}

	if (body === null || typeof body !== 'object' || Array.isArray(body)) {
		throw new BizError('JSON request body must be an object', 400, 'INVALID_JSON');
	}

	return body;
}

// A successful response to an ignored POST body must leave the HTTP stream
// ready for another request. Bound the discard without buffering the payload.
const MAX_IGNORED_BODY_BYTES = 64 * 1024;

export async function drainIgnoredBody(request) {
	if (!request.body || request.bodyUsed) return true;
	if (Number(request.headers.get('content-length')) > MAX_IGNORED_BODY_BYTES) return false;
	const reader = request.body.getReader();
	let remaining = MAX_IGNORED_BODY_BYTES;
	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) return true;
			remaining -= value.byteLength;
			if (remaining < 0) {
				await reader.cancel().catch(() => {});
				return false;
			}
		}
	} finally {
		reader.releaseLock();
	}
}

export async function drainIgnoredPost(c, next) {
	if (!await drainIgnoredBody(c.req.raw)) {
		throw new BizError('Request body too large', 413);
	}
	await next();
}

export default readJsonObject;
