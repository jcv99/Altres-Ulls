export type InterpretationFailure = {
  messageKey: 'rateLimited' | 'unavailable' | 'timeout' | 'sendError' | 'invalidResponse' | 'connectionError';
  retryAt?: number;
};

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

// Maps an HTTP response and receipt time to localizable feedback and an absolute retry deadline.
export function interpretationHttpFailure(response: Response, now = Date.now()): InterpretationFailure {
  switch (response.status) {
    case 429:
      return {
        messageKey: 'rateLimited',
        retryAt: retryAfterDeadline(response.headers.get('Retry-After'), now),
      };
    case 503:
      return { messageKey: 'unavailable' };
    case 504:
      return { messageKey: 'timeout' };
    default:
      return { messageKey: 'sendError' };
  }
}
