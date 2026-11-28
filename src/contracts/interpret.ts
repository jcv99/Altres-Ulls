import { z } from 'zod';

// Limitar las peticiones a las dos escenas y los dos idiomas del catálogo.
const sceneIdSchema = z.enum(['terrassa', 'concert']);
const localeSchema = z.enum(['ca', 'es']);

// Derivar los tipos compartidos de los valores que Zod acepta en tiempo de ejecución.
export type SceneId = z.infer<typeof sceneIdSchema>;
export type Locale = z.infer<typeof localeSchema>;

// Agrupar las acciones por escena para comprobar que la propuesta pertenece al turno solicitado.
export const sceneActions = {
  terrassa: ['pactar_pas', 'acompanyar', 'seguir'],
  concert: ['proposar_lateral', 'cedir_seient', 'escoltar'],
} as const satisfies Record<SceneId, readonly string[]>;

// La unión de ambos grupos permite reconocer cualquier identificador de acción del contrato.
const actionIdSchema = z.enum([...sceneActions.terrassa, ...sceneActions.concert]);

export type ActionId = z.infer<typeof actionIdSchema>;

// Conservar el identificador opaco tal como llega, incluidos espacios y caracteres Unicode.
export const requestIdSchema = z.string().min(1);

// Aceptar solo los cuatro campos del contrato. El servidor aporta las instrucciones y las opciones de la escena.
export const interpretRequestSchema = z.strictObject({
  requestId: requestIdSchema,
  sceneId: sceneIdSchema,
  locale: localeSchema,
  // Recortar antes de validar. Contar puntos de código permite que un emoji como 🎵 cuente una vez.
  text: z.string().trim().min(1).refine((text) => [...text].length <= 280, {
    message: 'Text must contain at most 280 characters after trimming.',
  }),
});

// Tipo de la petición ya validada, con el texto recortado.
export type InterpretRequest = z.infer<typeof interpretRequestSchema>;

// El estado determina los campos exactos permitidos en una respuesta HTTP 200.
const interpretResponseSchema = z.discriminatedUnion('status', [
  // matched incluye la acción que el jugador podrá confirmar.
  z.strictObject({
    requestId: requestIdSchema,
    status: z.literal('matched'),
    actionId: actionIdSchema,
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
// propuestas a la escena activa. Un matched aún requiere confirmación.
export function parseInterpretResponse(
  request: InterpretRequest,
  payload: unknown,
): InterpretResponse {
  return interpretResponseSchema
    // Comprobar la correlación también para clarify, que puede llegar después de otra petición.
    .refine((response) => response.requestId === request.requestId, {
      path: ['requestId'],
      message: 'Response requestId must match the original request.',
    })
    // Para matched, buscar el identificador solo en el grupo correspondiente a la escena solicitada.
    .refine(
      (response) => response.status === 'clarify' ||
        sceneActions[request.sceneId].some((actionId) => actionId === response.actionId),
      {
        path: ['actionId'],
        message: 'Matched actionId must be available in the requested scene.',
      },
    )
    // Devolver el resultado tipado o lanzar ZodError con la ruta del campo inválido.
    .parse(payload);
}
