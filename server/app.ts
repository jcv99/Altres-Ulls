import express, { type ErrorRequestHandler } from 'express';
import { createGeminiInterpreter } from './gemini.ts';
import { createInterpretHandler, type Interpret } from './interpret.ts';
import { createRateLimiter } from './limits.ts';

type AppOptions = {
  env?: NodeJS.ProcessEnv;
  interpret?: Interpret;
};

// Admitir solo enteros seguros no negativos. Un cero cierra el acceso al proveedor.
function readLimit(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const value = env[name];
  if (value === undefined) return fallback;
  const limit = Number(value);
  if (!value || /\D/.test(value) || !Number.isSafeInteger(limit)) {
    throw new Error(`${name} must be a non-negative safe integer`);
  }
  return limit;
}

// Traducir fallos del lector JSON sin exponer el cuerpo ni el mensaje de Express.
const handleJsonError: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) return next(error);
  if (response.destroyed) return;

  const tooLarge = typeof error === 'object' && error !== null &&
    'type' in error && error.type === 'entity.too.large';
  if (tooLarge) {
    response.status(413).json({ code: 'PAYLOAD_TOO_LARGE' });
    return;
  }
  response.status(400).json({ code: 'INVALID_REQUEST' });
};

// Cada aplicación guarda su propio presupuesto. Las pruebas pueden simular Gemini sin red.
export function createApp({ env = process.env, interpret }: AppOptions = {}) {
  const apiKey = env.GEMINI_API_KEY?.trim();
  const model = env.GEMINI_MODEL?.trim();
  const configuredInterpreter = apiKey && model
    ? interpret ?? createGeminiInterpreter(apiKey, model)
    : undefined;
  const reserve = createRateLimiter({
    perIp: readLimit(env, 'INTERPRET_PER_IP_PER_MINUTE', 10),
    perSession: readLimit(env, 'INTERPRET_SESSION_LIMIT', 100),
    windowMs: 60_000,
  });

  const app = express();

  // La consulta de salud solo lee la configuración local y no consume cuota.
  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok', aiConfigured: Boolean(configuredInterpreter) });
  });

  app.post('/api/interpret',
    express.json({ limit: '16kb', inflate: false }),
    createInterpretHandler(configuredInterpreter, reserve),
    handleJsonError,
  );

  return app;
}

// index.ts monta Vite o los archivos compilados detrás de las rutas de API.
export const app = createApp();
