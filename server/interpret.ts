import type { RequestHandler, Response } from 'express';
import {
  interpretRequestSchema,
  parseInterpretResponse,
  requestIdSchema,
  type InterpretRequest,
} from '../src/contracts/interpret.ts';
import { findScene, type Catalog } from '../src/content/catalog.ts';
import { ProviderError } from './gemini.ts';
import type { createRateLimiter } from './limits.ts';

// El catàleg es passa a cada crida perquè el prompt i la validació usin la mateixa versió.
export type Interpret = (request: InterpretRequest, signal: AbortSignal, catalog: Catalog) => Promise<unknown>;

const errorCodes = {
  400: 'INVALID_REQUEST',
  429: 'RATE_LIMITED',
  503: 'AI_UNAVAILABLE',
  504: 'AI_TIMEOUT',
} as const;

// Conservar únicamente identificadores válidos incluso cuando falle otro campo del cuerpo.
function readRequestId(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || !('requestId' in body)) return;
  return requestIdSchema.safeParse(body.requestId).data;
}

// Retry-After admite segundos enteros o una fecha HTTP canónica.
function validRetryAfter(value: string | undefined): value is string {
  if (!value) return false;
  if (!/\D/.test(value) && Number.isSafeInteger(Number(value))) return true;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toUTCString() === value;
}

// Devolver un código público y el identificador que la pantalla usa para correlacionar el fallo.
function sendError(
  response: Response,
  status: keyof typeof errorCodes,
  requestId?: string,
  retryAfter?: string,
): void {
  if (validRetryAfter(retryAfter)) response.set('Retry-After', retryAfter);
  response.status(status).json({ code: errorCodes[status], requestId });
}

// Cada envío válido reserva una llamada y devuelve una propuesta que el jugador puede confirmar.
export function createInterpretHandler(
  interpret: Interpret | undefined,
  reserve: ReturnType<typeof createRateLimiter>,
  getCatalog: () => Catalog,
): RequestHandler {
  return async (request, response) => {
    if (response.destroyed) return;

    const parsed = interpretRequestSchema.safeParse(request.body);
    const catalog = getCatalog();
    if (!parsed.success || !findScene(catalog, parsed.data.sceneId)) {
      sendError(response, 400, readRequestId(request.body));
      return;
    }

    const input = parsed.data;
    if (!interpret) {
      sendError(response, 503, input.requestId);
      return;
    }

    // Express usa la IP del socket con la configuración de proxy predeterminada.
    const quota = reserve(request.ip ?? request.socket.remoteAddress ?? 'unknown');
    if (!quota.allowed) {
      sendError(response, 429, input.requestId, quota.retryAfterSeconds?.toString());
      return;
    }

    // Cerrar la conexión cancela la llamada aunque ya se haya leído todo el cuerpo.
    const abort = new AbortController();
    const onClose = () => abort.abort();
    response.once('close', onClose);

    try {
      const result = await interpret(input, abort.signal, catalog);
      if (abort.signal.aborted) return;

      // El servidor aporta la correlación y comprueba que la acción pertenece a la escena.
      if (typeof result !== 'object' || result === null || 'requestId' in result) {
        sendError(response, 503, input.requestId);
        return;
      }
      response.json(parseInterpretResponse(input, { ...result, requestId: input.requestId }, catalog));
    } catch (error) {
      if (abort.signal.aborted) return;

      if (error instanceof ProviderError) {
        sendError(response, error.status, input.requestId, error.status === 429 ? error.retryAfter : undefined);
      } else {
        sendError(response, 503, input.requestId);
      }
    } finally {
      response.off('close', onClose);
    }
  };
}
