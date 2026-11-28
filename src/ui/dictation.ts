import type { Locale } from '../content/catalog.ts';

// Dictat amb la Web Speech API del navegador: la veu es converteix en text dins la caixa de proposta.
// No passa per Gemini. La disponibilitat i el processament de la veu depenen del navegador i de l'idioma.
// El text dictat queda a la caixa perquè el jugador el revisi abans d'enviar-lo.

type Availability = 'available' | 'downloadable' | 'downloading' | 'unavailable';
type LocalOptions = { langs: string[]; processLocally: true };

type RecognitionResult = { readonly isFinal: boolean; readonly 0: { readonly transcript: string } };
type RecognitionEvent = { readonly resultIndex: number; readonly results: ArrayLike<RecognitionResult> };
type RecognitionErrorEvent = { readonly error: string };

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally?: boolean;
  onstart: (() => void) | null;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface RecognitionConstructor {
  new (): Recognition;
  available?: (options: LocalOptions) => Promise<Availability>;
  install?: (options: LocalOptions) => Promise<boolean>;
}

export type DictationError =
  | 'not-allowed'
  | 'audio-capture'
  | 'no-speech'
  | 'network'
  | 'language-not-supported'
  | 'service-not-allowed'
  | 'unknown';

export type DictationHandlers = {
  // final: text confirmat de tota la sessió; interim: hipòtesi provisional en curs.
  onText: (final: string, interim: string) => void;
  onStart?: () => void;
  onError: (error: DictationError) => void;
  onEnd: () => void;
};

const recognitionConstructor = (): RecognitionConstructor | undefined => {
  if (typeof window === 'undefined') return undefined;
  const scope = window as unknown as Record<string, RecognitionConstructor | undefined>;
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
};

export const isDictationSupported = (): boolean => recognitionConstructor() !== undefined;

export const speechLang = (locale: Locale): string => (locale === 'es' ? 'es-ES' : 'ca-ES');

const knownErrors = new Set<string>([
  'not-allowed', 'audio-capture', 'no-speech', 'network', 'language-not-supported', 'service-not-allowed',
]);

// Afegeix el text dictat al que ja hi havia, amb un espai entremig, sense superar el límit de la caixa.
export function mergeDictation(base: string, dictated: string, maxLength: number): string {
  const addition = dictated.replace(/\s+/g, ' ').trim();
  if (!addition) return base.slice(0, maxLength);
  const separator = base && !/\s$/.test(base) ? ' ' : '';
  return (base + separator + addition).slice(0, maxLength);
}

// Prefereix el reconeixement local quan el navegador el té; install() necessita el clic de l'usuari,
// per això startDictation s'ha de cridar directament des del gestor del botó.
async function preferLocal(Ctor: RecognitionConstructor, lang: string, signal?: AbortSignal): Promise<boolean> {
  if (typeof Ctor.available !== 'function') return false;
  const options: LocalOptions = { langs: [lang], processLocally: true };
  try {
    const status = await Ctor.available(options);
    if (signal?.aborted) return false;
    if (status === 'available') return true;
    if ((status === 'downloadable' || status === 'downloading') && typeof Ctor.install === 'function') {
      return await Ctor.install(options);
    }
  } catch {
    // Sense accés al reconeixement local: es prova el servei per defecte del navegador.
  }
  return false;
}

// Retorna una funció per aturar el dictat, o null si el navegador no en té.
export async function startDictation(lang: string, handlers: DictationHandlers, signal?: AbortSignal): Promise<(() => void) | null> {
  const Ctor = recognitionConstructor();
  if (!Ctor || signal?.aborted) return null;
  const local = await preferLocal(Ctor, lang, signal);
  if (signal?.aborted) return null;

  let recognition: Recognition;
  try {
    recognition = new Ctor();
  } catch {
    handlers.onError('unknown');
    handlers.onEnd();
    return null;
  }
  recognition.lang = lang;
  recognition.continuous = true;
  recognition.interimResults = true;
  if (local) recognition.processLocally = true;

  let finished = false;
  let started = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    signal?.removeEventListener('abort', abort);
    recognition.onstart = null;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    handlers.onEnd();
  };
  const abort = () => {
    finish();
    try {
      recognition.abort();
    } catch {
      // El navegador pot haver tancat la sessió de reconeixement abans del senyal.
    }
  };
  recognition.onstart = () => {
    if (started || finished) return;
    started = true;
    handlers.onStart?.();
  };
  const finals: string[] = [];
  recognition.onresult = (event) => {
    if (finished) return;
    let interim = '';
    for (let index = event.resultIndex; index < event.results.length; index++) {
      const result = event.results[index];
      if (result.isFinal) finals[index] = result[0].transcript;
      else interim += result[0].transcript;
    }
    handlers.onText(finals.filter(Boolean).join(' '), interim);
  };
  recognition.onerror = (event) => {
    if (finished) return;
    if (event.error !== 'aborted') {
      handlers.onError(knownErrors.has(event.error) ? event.error as DictationError : 'unknown');
    }
    finish();
  };
  recognition.onend = finish;
  signal?.addEventListener('abort', abort, { once: true });

  try {
    recognition.start();
  } catch {
    handlers.onError('unknown');
    finish();
    return null;
  }
  return () => {
    if (finished) return;
    try {
      recognition.stop();
    } catch {
      finish();
    }
  };
}
