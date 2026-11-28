type RateLimitOptions = {
  perIp: number;
  perSession: number;
  windowMs: number;
};

type Reservation = { allowed: true } | { allowed: false; retryAfterSeconds?: number };
type IpWindow = { count: number; expiresAt: number };

// Crear una vez al arrancar. El presupuesto de la sesión dura hasta que se reinicia el proceso.
export function createRateLimiter({ perIp, perSession, windowMs }: RateLimitOptions) {
  const windows = new Map<string, IpWindow>();
  let sessionCount = 0;

  function activeWindow(ip: string, now: number) {
    const window = windows.get(ip);
    return window && now < window.expiresAt ? window : undefined;
  }

  function checkWindow(window: IpWindow | undefined, now: number): Reservation {
    // Renovar la ventana no ayuda si no se aceptan llamadas por IP o se ha agotado la sesión.
    if (perIp === 0 || sessionCount >= perSession) {
      return { allowed: false };
    }
    if (window && window.count >= perIp) {
      return { allowed: false, retryAfterSeconds: Math.ceil((window.expiresAt - now) / 1_000) };
    }
    return { allowed: true };
  }

  function reserveCall(ip: string, now = Date.now()): Reservation {
    const window = activeWindow(ip, now);
    const quota = checkWindow(window, now);
    if (!quota.allowed) return quota;

    // Reservar con ambos contadores en la misma operación síncrona, antes de llamar al modelo.
    if (window) window.count += 1;
    else windows.set(ip, { count: 1, expiresAt: now + windowMs });
    sessionCount += 1;
    return quota;
  }

  // Consultar el límite no consume presupuesto ni adelanta el inicio de la ventana fija.
  reserveCall.check = (ip: string, now = Date.now()) => checkWindow(activeWindow(ip, now), now);
  return reserveCall;
}
