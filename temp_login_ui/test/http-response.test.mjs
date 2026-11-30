import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyNonJsonStatus,
  isJsonContentType,
  parseAuthJsonResponse,
  resolveAuthFailureMessage,
  resolveNon200JsonFallbackReason,
} from '../src/app/http-response.ts';
import { AUTH_LANGS, createT } from '../src/app/i18n/authLocale.ts';

function mockResponse(status, contentType, body) {
  return {
    status,
    headers: {
      get(name) {
        return String(name).toLowerCase() === 'content-type' ? contentType : null;
      },
    },
    async text() {
      if (body instanceof Error) throw body;
      return body;
    },
  };
}

test('isJsonContentType recognizes standard and vendor JSON media types only', () => {
  assert.equal(isJsonContentType('application/json'), true);
  assert.equal(isJsonContentType('application/json; charset=utf-8'), true);
  assert.equal(isJsonContentType('application/problem+json'), true);
  assert.equal(isJsonContentType('text/html; charset=UTF-8'), false);
  assert.equal(isJsonContentType('text/plain'), false);
  assert.equal(isJsonContentType(null), false);
});

test('parseAuthJsonResponse safely classifies HTML 503 Worker CPU limit page without JSON SyntaxError', async () => {
  const cf503Html = '<!DOCTYPE html><html lang="en"><head><title>Worker exceeded resource limits</title></head><body>Error 1102</body></html>';
  const parsed = await parseAuthJsonResponse(mockResponse(503, 'text/html; charset=UTF-8', cf503Html));
  assert.deepEqual(parsed, {
    ok: false,
    status: 503,
    contentType: 'text/html; charset=UTF-8',
    reason: 'service_unavailable',
  });
});

test('parseAuthJsonResponse classifies 403 WAF HTML, 429 rate-limit HTML, and 200 SPA fallback HTML safely', async () => {
  const waf403 = await parseAuthJsonResponse(
    mockResponse(403, 'text/html; charset=UTF-8', '<!DOCTYPE html><title>Just a moment...</title>')
  );
  assert.equal(waf403.ok, false);
  assert.equal(waf403.reason, 'access_blocked');

  const rate429 = await parseAuthJsonResponse(
    mockResponse(429, 'text/plain; charset=UTF-8', 'Too Many Requests')
  );
  assert.equal(rate429.ok, false);
  assert.equal(rate429.reason, 'rate_limited');

  const spa200 = await parseAuthJsonResponse(
    mockResponse(200, 'text/html', '<!doctype html><html><body><div id="app"></div></body></html>')
  );
  assert.equal(spa200.ok, false);
  assert.equal(spa200.reason, 'unexpected_response');
});

test('parseAuthJsonResponse guards against mislabeled or truncated JSON bodies without throwing', async () => {
  const htmlAsJson = await parseAuthJsonResponse(
    mockResponse(502, 'application/json', '<!DOCTYPE html><html>Bad Gateway</html>')
  );
  assert.equal(htmlAsJson.ok, false);
  assert.equal(htmlAsJson.reason, 'service_unavailable');

  const emptyJson = await parseAuthJsonResponse(
    mockResponse(500, 'application/json', '   ')
  );
  assert.equal(emptyJson.ok, false);
  assert.equal(emptyJson.reason, 'service_unavailable');

  const arrayJson = await parseAuthJsonResponse(
    mockResponse(200, 'application/json', '[]')
  );
  assert.equal(arrayJson.ok, false);
  assert.equal(arrayJson.reason, 'unexpected_response');

  const streamBroken = await parseAuthJsonResponse(
    mockResponse(200, 'application/json', new Error('stream aborted'))
  );
  assert.equal(streamBroken.ok, false);
  assert.equal(streamBroken.reason, 'network_error');
});

test('parseAuthJsonResponse preserves structured 200 and non-2xx BizError JSON payloads', async () => {
  const okRes = await parseAuthJsonResponse(
    mockResponse(200, 'application/json; charset=utf-8', JSON.stringify({ code: 200, data: { token: 'ok' } }))
  );
  assert.equal(okRes.ok, true);
  assert.equal(okRes.data.code, 200);

  const biz400 = await parseAuthJsonResponse(
    mockResponse(400, 'application/json', JSON.stringify({ code: 400, message: '密码错误' }))
  );
  assert.equal(biz400.ok, true);
  assert.equal(biz400.data.message, '密码错误');
  assert.equal(resolveNon200JsonFallbackReason(biz400.status, biz400.data.message, biz400.data.errorCode), null);
});

test('resolveNon200JsonFallbackReason maps raw server 500/503/429 internal and non-2xx messages to friendly reasons', () => {
  assert.equal(resolveNon200JsonFallbackReason(500, 'Internal Server Error', 'INTERNAL_SERVER_ERROR', 500), 'service_unavailable');
  assert.equal(resolveNon200JsonFallbackReason(502, 'Bad Gateway', undefined, undefined), 'service_unavailable');
  assert.equal(resolveNon200JsonFallbackReason(503, 'Worker exceeded resource limits', undefined, undefined), 'service_unavailable');
  assert.equal(resolveNon200JsonFallbackReason(503, 'Rate limit storage is unavailable', 'rate_limit_unavailable', 503), 'service_unavailable');
  assert.equal(resolveNon200JsonFallbackReason(429, '', 'rate_limited', 429), 'rate_limited');
  assert.equal(resolveNon200JsonFallbackReason(429, 'Too Many Requests', undefined, undefined), 'rate_limited');
  assert.equal(resolveNon200JsonFallbackReason(503, '<!DOCTYPE html>', undefined, undefined), 'service_unavailable');
  assert.equal(resolveNon200JsonFallbackReason(403, undefined, undefined, undefined), 'access_blocked');
  assert.equal(resolveNon200JsonFallbackReason(404, undefined, undefined, 404), 'unexpected_response');
  assert.equal(resolveNon200JsonFallbackReason(200, undefined, undefined, undefined), 'unexpected_response');
  assert.equal(resolveNon200JsonFallbackReason(400, undefined, undefined, 400), null);
  assert.equal(resolveNon200JsonFallbackReason(200, undefined, undefined, 400), null);
  assert.equal(classifyNonJsonStatus(524), 'service_unavailable');
});

test('resolveAuthFailureMessage produces localized friendly text across all 6 languages and never leaks parser internals', () => {
  const reasons = [
    'rate_limited',
    'service_unavailable',
    'access_blocked',
    'unexpected_response',
    'network_error',
  ];
  for (const lang of AUTH_LANGS) {
    const t = createT(lang);
    for (const reason of reasons) {
      const msg = resolveAuthFailureMessage(reason, t);
      assert.ok(msg.length > 4, `${lang}:${reason} must be non-empty`);
      assert.doesNotMatch(msg, /Unexpected token|<!DOCTYPE|is not valid JSON|Internal Server Error|Failed to fetch/i);
    }
  }
});
