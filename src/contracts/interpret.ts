import { z } from 'zod';

const sceneIdSchema = z.enum(['terrassa', 'concert']);
const localeSchema = z.enum(['ca', 'es']);

export type SceneId = z.infer<typeof sceneIdSchema>;
export type Locale = z.infer<typeof localeSchema>;

const sceneActions = {
  terrassa: ['pactar_pas', 'acompanyar', 'seguir'],
  concert: ['proposar_lateral', 'cedir_seient', 'escoltar'],
} as const satisfies Record<SceneId, readonly string[]>;

const actionIdSchema = z.enum([...sceneActions.terrassa, ...sceneActions.concert]);

export type ActionId = z.infer<typeof actionIdSchema>;

export const requestIdSchema = z.string().min(1);

export const interpretRequestSchema = z.strictObject({
  requestId: requestIdSchema,
  sceneId: sceneIdSchema,
  locale: localeSchema,
  text: z.string().trim().min(1).refine((text) => [...text].length <= 280, {
    message: 'Text must contain at most 280 characters after trimming.',
  }),
});

export type InterpretRequest = z.infer<typeof interpretRequestSchema>;

const interpretResponseSchema = z.discriminatedUnion('status', [
  z.strictObject({
    requestId: requestIdSchema,
    status: z.literal('matched'),
    actionId: actionIdSchema,
  }),
  z.strictObject({
    requestId: requestIdSchema,
    status: z.literal('clarify'),
  }),
]);

export type InterpretResponse = z.infer<typeof interpretResponseSchema>;

export function parseInterpretResponse(
  request: InterpretRequest,
  payload: unknown,
): InterpretResponse {
  return interpretResponseSchema
    .refine((response) => response.requestId === request.requestId, {
      path: ['requestId'],
      message: 'Response requestId must match the original request.',
    })
    .refine(
      (response) => response.status === 'clarify' ||
        sceneActions[request.sceneId].some((actionId) => actionId === response.actionId),
      {
        path: ['actionId'],
        message: 'Matched actionId must be available in the requested scene.',
      },
    )
    .parse(payload);
}
