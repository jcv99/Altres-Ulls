type RateLimitOptions = {
  perIp: number;
  perSession: number;
  windowMs: number;
};

type Reservation = { allowed: true } | { allowed: false; retryAfterSeconds?: number };

// Crear una vez al arrancar. El presupuesto de la sesión dura hasta que se reinicia el proceso.
export function createRateLimiter({ perIp, perSession, windowMs }: RateLimitOptions) {
  const windows = new Map<string, { count: number; expiresAt: number }>();
  let sessionCount = 0;

  return function reserveCall(ip: string, now = Date.now()): Reservation {
    // Renovar la ventana no ayuda si no se aceptan llamadas por IP o se ha agotado la sesión.
    if (perIp === 0 || sessionCount >= perSession) {
      return { allowed: false };
    }

    // La ventana fija empieza con la primera reserva aceptada de esa IP.
    const previous = windows.get(ip);
    const window = previous && now < previous.expiresAt
      ? previous
      : { count: 0, expiresAt: now + windowMs };
    if (window.count >= perIp) {
      return { allowed: false, retryAfterSeconds: Math.ceil((window.expiresAt - now) / 1_000) };
    }

    // Reservar con ambos contadores en la misma operación síncrona, antes de llamar al modelo.
    window.count += 1;
    windows.set(ip, window);
    sessionCount += 1;
    return { allowed: true };
  };
}
