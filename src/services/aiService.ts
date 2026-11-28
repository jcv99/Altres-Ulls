import type { InterpretRequest, InterpretResponse } from '../types/api.js';

export class AiServiceError extends Error {
  constructor(message: string, readonly code: 'unavailable' | 'timeout' | 'invalid' | 'server') {
    super(message);
    this.name = 'AiServiceError';
  }
}

export async function interpretText(payload: InterpretRequest, signal?: AbortSignal): Promise<InterpretResponse> {
  let response: Response;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), 6500);
  const forwardAbort = () => controller.abort();
  signal?.addEventListener('abort', forwardAbort, { once: true });
  try {
    response = await fetch('/api/interpret', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: controller.signal,
    });
  } catch (error) {
    if (signal?.aborted) throw new DOMException('Request was cancelled', 'AbortError');
    if (controller.signal.reason instanceof DOMException && controller.signal.reason.name === 'TimeoutError') {
      throw new AiServiceError('La resposta ha trigat massa. Ho pots tornar a provar.', 'timeout');
    }
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new AiServiceError('El servei d’interpretació no està disponible ara mateix.', 'unavailable');
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', forwardAbort);
  }

  if (!response.ok) {
    const code = response.status === 504 ? 'timeout' : response.status >= 500 ? 'unavailable' : 'server';
    throw new AiServiceError(response.status === 504
      ? 'La resposta ha trigat massa. Ho pots tornar a provar.'
      : 'No s’ha pogut interpretar la proposta. Ho pots tornar a provar.', code);
  }
  const data: unknown = await response.json().catch(() => null);
  if (!isInterpretResponse(data) || data.requestId !== payload.requestId) {
    throw new AiServiceError('La resposta del servei no té el format esperat.', 'invalid');
  }
  return data;
}

function isInterpretResponse(value: unknown): value is InterpretResponse {
  if (!value || typeof value !== 'object') return false;
  const result = value as Record<string, unknown>;
  return typeof result.requestId === 'string' && (result.status === 'clarify' ||
    (result.status === 'matched' && typeof result.actionId === 'string'));
}
