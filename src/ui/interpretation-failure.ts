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

export function interpretationHttpFailure(response: Response, now = Date.now()): InterpretationFailure {
  switch (response.status) {
    case 429:
      return {
        message: 'Ara mateix hi ha un límit de peticions. Pots editar la proposta i tornar-ho a provar.',
        retryAt: retryAfterDeadline(response.headers.get('Retry-After'), now),
      };
    case 503:
      return { message: 'Gemini no està disponible ara mateix. Pots tornar-ho a provar.' };
    case 504:
      return { message: 'Gemini ha trigat massa a respondre. Pots tornar-ho a provar.' };
    default:
      return { message: 'No s’ha pogut enviar la proposta. Pots editar-la i tornar-ho a provar.' };
  }
}
