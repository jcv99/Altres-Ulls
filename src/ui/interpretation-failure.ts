import type { Locale } from '../content/catalog.ts';
import { interfaceMessages } from './i18n.ts';

export type InterpretationFailure = { message: string; retryAt?: number };

function retryAfterDeadline(header: string | null, now: number): number | undefined {
  if (!header) return;

  if (/^\d+$/.test(header)) {
    const seconds = Number(header);
    if (Number.isSafeInteger(seconds)) return now + seconds * 1000;
    return;
  }

  const timestamp = Date.parse(header);
  if (Number.isFinite(timestamp) && new Date(timestamp).toUTCString() === header) return timestamp;
}

export function interpretationHttpFailure(
  response: Response,
  now = Date.now(),
  locale: Locale = 'ca',
): InterpretationFailure {
  const copy = interfaceMessages[locale].story;
  switch (response.status) {
    case 429:
      return {
        message: copy.rateLimited,
        retryAt: retryAfterDeadline(response.headers.get('Retry-After'), now),
      };
    case 503:
      return { message: copy.unavailable };
    case 504:
      return { message: copy.timeout };
    default:
      return { message: copy.sendError };
  }
}
