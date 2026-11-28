export type SceneId = 'terrassa' | 'concert';
export type Locale = 'ca' | 'es';
export type ActionId = 'pactar_pas' | 'acompanyar' | 'seguir' | 'proposar_lateral' | 'cedir_seient' | 'escoltar';

export type InterpretRequest = {
  requestId: string;
  sceneId: SceneId;
  locale: Locale;
  text: string;
};

/** Current shared contract from docs/CONTRACTS.md. */
export type InterpretResponse =
  | { requestId: string; status: 'matched'; actionId: ActionId }
  | { requestId: string; status: 'clarify' };

/** Future UI shape requested by the product prompt; it is not returned by today's API. */
export type ProposalOption = {
  id: string;
  title: string;
  description?: string;
  explanation?: string;
  positives?: string[];
  limitations?: string[];
  characterConsequences?: Array<{ characterId: string; text: string }>;
  actionId?: ActionId;
  writeAgain?: boolean;
};

export type FourOptionResponse = {
  requestId: string;
  status: 'options';
  options: [ProposalOption, ProposalOption, ProposalOption, ProposalOption];
};

/** Validates the proposed response shape without making it part of the current API contract. */
export function adaptFourOptionResponse(value: unknown): FourOptionResponse | null {
  if (!value || typeof value !== 'object') return null;
  const response = value as Record<string, unknown>;
  if (typeof response.requestId !== 'string' || response.status !== 'options' || !Array.isArray(response.options) || response.options.length !== 4) return null;
  const options: ProposalOption[] = [];
  for (const rawOption of response.options) {
    if (!rawOption || typeof rawOption !== 'object') return null;
    const option = rawOption as Record<string, unknown>;
    if (typeof option.id !== 'string' || typeof option.title !== 'string') return null;
    if (option.description !== undefined && typeof option.description !== 'string') return null;
    if (option.explanation !== undefined && typeof option.explanation !== 'string') return null;
    if (option.positives !== undefined && (!Array.isArray(option.positives) || !option.positives.every((item) => typeof item === 'string'))) return null;
    if (option.limitations !== undefined && (!Array.isArray(option.limitations) || !option.limitations.every((item) => typeof item === 'string'))) return null;
    if (option.characterConsequences !== undefined && (!Array.isArray(option.characterConsequences) || !option.characterConsequences.every((item) =>
      !!item && typeof item === 'object' && typeof (item as Record<string, unknown>).characterId === 'string' && typeof (item as Record<string, unknown>).text === 'string'))) return null;
    if (option.actionId !== undefined && typeof option.actionId !== 'string') return null;
    if (option.writeAgain !== undefined && typeof option.writeAgain !== 'boolean') return null;
    options.push(option as unknown as ProposalOption);
  }
  return { requestId: response.requestId, status: 'options', options: [options[0], options[1], options[2], options[3]] };
}

/** Keeps the current matched/clarify contract separate from the proposed four-option contract. */
export function adaptInterpretation(response: InterpretResponse):
  | { kind: 'matched'; actionId: ActionId }
  | { kind: 'clarify' } {
  return response.status === 'matched'
    ? { kind: 'matched', actionId: response.actionId }
    : { kind: 'clarify' };
}
