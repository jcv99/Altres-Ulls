import { z } from 'zod';
import { locales, sceneHasAction, type Catalog } from '../content/catalog.ts';

export type { Locale, Verdict } from '../content/catalog.ts';

// Les escenes i accions surten del catàleg CSV. L'esquema només en fixa la forma;
// el servidor i parseInterpretResponse comproven que existeixen al catàleg vigent.
const idSchema = z.string().min(1).max(64);
const localeSchema = z.enum(locales);

export type SceneId = string;
export type ActionId = string;

// Explicació breu escrita per Gemini. És l'únic text del model que es mostra, sempre com a text pla.
export const reasonMaxLength = 300;
export const reasonSchema = z.string().trim().min(1).refine((text) => [...text].length <= reasonMaxLength, {
  message: `Reason must contain at most ${reasonMaxLength} characters.`,
});

// Conservar el identificador opaco tal como llega, incluidos espacios y caracteres Unicode.
export const requestIdSchema = z.string().min(1);

// El servidor aporta las instrucciones y las opciones de la escena; mode només tria una política fixa.
export const interpretRequestSchema = z.strictObject({
  requestId: requestIdSchema,
  sceneId: idSchema,
  locale: localeSchema,
  mode: z.enum(['strict', 'lenient']).optional(),
  // Recortar antes de validar. Contar puntos de código permite que un emoji como 🎵 cuente una vez.
  text: z.string().trim().min(1).refine((text) => [...text].length <= 280, {
    message: 'Text must contain at most 280 characters after trimming.',
  }),
});

// Tipo de la petición ya validada, con el texto recortado.
export type InterpretRequest = z.infer<typeof interpretRequestSchema>;

// El estado determina los campos exactos permitidos en una respuesta HTTP 200.
const interpretResponseSchema = z.discriminatedUnion('status', [
  // matched incluye la acción que el jugador podrá confirmar y por qué es buena o mala.
  z.strictObject({
    requestId: requestIdSchema,
    status: z.literal('matched'),
    actionId: idSchema,
    reason: reasonSchema,
  }),
  // clarify permite pedir una reformulación y deja el turno abierto.
  z.strictObject({
    requestId: requestIdSchema,
    status: z.literal('clarify'),
  }),
]);

// El consumidor puede acceder a actionId tras comprobar que status es matched.
export type InterpretResponse = z.infer<typeof interpretResponseSchema>;

// Validar contra la petición original conserva la correlación y limita las
// propuestas a la escena activa del catálogo. Un matched aún requiere confirmación.
export function parseInterpretResponse(
  request: InterpretRequest,
  payload: unknown,
  catalog: Catalog,
): InterpretResponse {
  return interpretResponseSchema
    // Comprobar la correlación también para clarify, que puede llegar después de otra petición.
    .refine((response) => response.requestId === request.requestId, {
      path: ['requestId'],
      message: 'Response requestId must match the original request.',
    })
    // Para matched, buscar el identificador solo entre las acciones de la escena solicitada.
    .refine(
      (response) => response.status === 'clarify' ||
        sceneHasAction(catalog, request.sceneId, response.actionId),
      {
        path: ['actionId'],
        message: 'Matched actionId must be available in the requested scene.',
      },
    )
    // Devolver el resultado tipado o lanzar ZodError con la ruta del campo inválido.
    .parse(payload);
}
