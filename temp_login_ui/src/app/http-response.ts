export type AuthHttpFailureReason =
  | 'rate_limited'
  | 'service_unavailable'
  | 'access_blocked'
  | 'unexpected_response'
  | 'network_error';

export type ParsedAuthJsonResponse =
  | {
      ok: true;
      status: number;
      contentType: string;
      data: Record<string, any>;
    }
  | {
      ok: false;
      status: number;
      contentType: string;
      reason: AuthHttpFailureReason;
    };

const JSON_CONTENT_TYPE_PATTERN = /\bapplication\/(?:[\w.+-]+\+)?json\b/i;

export function isJsonContentType(contentType: string | null | undefined): boolean {
  return typeof contentType === 'string' && JSON_CONTENT_TYPE_PATTERN.test(contentType);
}

export function classifyNonJsonStatus(status: number): AuthHttpFailureReason {
  if (status === 429) return 'rate_limited';
  if (status >= 500 && status <= 599) return 'service_unavailable';
  if (status === 401 || status === 403) return 'access_blocked';
  return 'unexpected_response';
}

/**
 * Safely reads an auth API HTTP response without ever exposing raw JSON parser
 * SyntaxErrors (such as `Unexpected token '<', "<!DOCTYPE "...`) when an edge
 * gateway, Worker CPU limit (503/1102), WAF challenge, or fallback route
 * returns HTML or plain text instead of structured JSON.
 */
export async function parseAuthJsonResponse(res: {
  status: number;
  headers?: { get(name: string): string | null } | null;
  text(): Promise<string>;
}): Promise<ParsedAuthJsonResponse> {
  const status = Number(res?.status) || 0;
  const contentType = res?.headers?.get('content-type') || '';

  if (!isJsonContentType(contentType)) {
    try {
      await res.text();
    } catch {
      // Ignore body read errors on non-JSON responses.
    }
    return {
      ok: false,
      status,
      contentType,
      reason: classifyNonJsonStatus(status),
    };
  }

  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    return {
      ok: false,
      status,
      contentType,
      reason: 'network_error',
    };
  }

  if (!rawText || !rawText.trim()) {
    return {
      ok: false,
      status,
      contentType,
      reason: classifyNonJsonStatus(status),
    };
  }

  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        status,
        contentType,
        reason: classifyNonJsonStatus(status),
      };
    }
    return {
      ok: true,
      status,
      contentType,
      data: parsed as Record<string, any>,
    };
  } catch {
    return {
      ok: false,
      status,
      contentType,
      reason: classifyNonJsonStatus(status),
    };
  }
}

export function resolveAuthFailureMessage(
  reason: AuthHttpFailureReason,
  t: (dictKey: string) => string
): string {
  switch (reason) {
    case 'rate_limited':
      return t('rateLimited');
    case 'service_unavailable':
      return t('serviceUnavailable');
    case 'access_blocked':
      return t('accessBlocked');
    case 'network_error':
      return t('networkUnavailable');
    case 'unexpected_response':
    default:
      return t('unexpectedServerResponse');
  }
}

export function resolveNon200JsonFallbackReason(
  status: number,
  rawMsg: unknown,
  errorCode?: unknown,
  envelopeCode?: unknown
): AuthHttpFailureReason | null {
  const trimmed = typeof rawMsg === 'string' ? rawMsg.trim() : '';

  if (errorCode === 'rate_limited' || status === 429) {
    if (!trimmed || /^(tooManyRequests|Too Many Requests|Rate limit exceeded)/i.test(trimmed)) {
      return 'rate_limited';
    }
  }
  if (errorCode === 'INTERNAL_SERVER_ERROR' || errorCode === 'rate_limit_unavailable') {
    return 'service_unavailable';
  }
  if (trimmed) {
    if (/^<!doctype\b|^<html\b|Unexpected token\b|is not valid JSON/i.test(trimmed)) {
      return status >= 500 && status <= 599 ? 'service_unavailable' : 'unexpected_response';
    }
    if (
      status >= 500 &&
      status <= 599 &&
      /^(Internal Server Error|Bad Gateway|Service Unavailable|Gateway Timeout|Worker exceeded|Origin DNS error)/i.test(trimmed)
    ) {
      return 'service_unavailable';
    }
    return null;
  }

  if (status >= 500 && status <= 599) {
    return 'service_unavailable';
  }
  if (status === 401 || status === 403) {
    return 'access_blocked';
  }
  if (status >= 400) {
    if (status === 400 && envelopeCode === 400) {
      return null;
    }
    return 'unexpected_response';
  }
  if (envelopeCode === undefined) {
    return 'unexpected_response';
  }
  return null;
}
