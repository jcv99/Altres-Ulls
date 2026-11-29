import { expect, test, type Page } from '@playwright/test';
import {
  confirmProposal,
  continueToNextScene,
  mockInterpretations,
  openWelcome,
  placaFlow,
  startPlaca,
  submitProposal,
} from './helpers.ts';

declare global {
  interface Window {
    recordingMock: { plays: { time: number; rate: number }[]; reject: boolean; end: () => void };
    speechMock: { utterances: SpeechSynthesisUtterance[]; cancellations: number; end: () => void; fail: () => void };
    dictationMock: { lang: string; aborts: number; fail: boolean; result: (text: string) => void };
  }
}

async function mockRecording(page: Page) {
  await page.addInitScript(() => {
    let time = 0;
    let ended = false;
    window.recordingMock = { plays: [], reject: false, end: () => {
      ended = true;
      document.querySelector('audio')!.dispatchEvent(new Event('ended'));
    } };
    Object.defineProperties(HTMLMediaElement.prototype, {
      currentTime: { configurable: true, get: () => time, set: (value) => { time = value; } },
      duration: { configurable: true, get: () => 100 },
      ended: { configurable: true, get: () => ended },
      load: { configurable: true, value: () => { time = 0; ended = false; } },
      pause: { configurable: true, value: () => {} },
      play: { configurable: true, value: function (this: HTMLMediaElement) {
        if (window.recordingMock.reject) return Promise.reject(new DOMException('Test rejection', 'NotAllowedError'));
        ended = false;
        window.recordingMock.plays.push({ time, rate: this.playbackRate });
        return Promise.resolve();
      } },
    });
  });
}

test('recorded playback pauses in place, respects settings, and recovers from playback failure', async ({ page }) => {
  await mockRecording(page);
  const catalog = await openWelcome(page);
  await startPlaca(page, catalog, placaFlow(catalog));
  const sceneAudio = (name: string) => page.getByRole('button', { name: `${name} · Àudio enregistrat · Escena sencera`, exact: true });
  const status = page.locator('.narration-status');
  expect(await page.evaluate(() => window.recordingMock.plays)).toEqual([]);
  await page.getByRole('button', { name: 'Accessibilitat', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Ressalta el text que s’està narrant' }).check();
  await page.keyboard.press('Escape');
  const paragraph = page.locator('p.narration-highlight');
  await expect(paragraph).toHaveCount(0);
  await sceneAudio('Reprodueix').click();
  await expect(status).toContainText('En reproducció · Àudio enregistrat · Fragment 1');
  const intro = page.locator('.dialogue-card').first().locator('.dialogue-text p');
  await expect(paragraph).toHaveText(await intro.first().innerText());
  await expect(paragraph).toHaveCSS('background-color', 'rgb(255, 231, 155)');
  const seek = (time: number) => page.locator('audio').evaluate((audio: HTMLAudioElement, seconds) => {
    audio.currentTime = seconds;
    audio.dispatchEvent(new Event('timeupdate'));
  }, time);
  await seek(99);
  await expect(paragraph).toHaveText(await intro.last().innerText());
  await seek(7);
  await expect(paragraph).toHaveText(await intro.first().innerText());
  await sceneAudio('Pausa').click();
  await expect(status).toContainText('En pausa');
  await expect(paragraph).toHaveText(await intro.first().innerText());
  await sceneAudio('Reprèn').click();
  await expect(status).toContainText('En reproducció');
  expect(await page.evaluate(() => window.recordingMock.plays.at(-1))).toEqual({ time: 7, rate: 1 });
  await page.getByRole('button', { name: 'Accessibilitat', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Accessibilitat' });
  await settings.getByRole('combobox', { name: 'Velocitat de reproducció i narració' }).selectOption('1.5');
  await page.keyboard.press('Escape');
  await expect(status).toContainText('En pausa');
  expect(await page.evaluate(() => window.recordingMock.plays.length)).toBe(2);
  await page.evaluate(() => { window.recordingMock.reject = true; });
  await sceneAudio('Reprèn').click();
  await expect(page.locator('.audio-error')).toContainText('No s’ha pogut reproduir');
  await page.evaluate(() => { window.recordingMock.reject = false; });
  await sceneAudio('Torna-ho a provar').click();
  expect(await page.evaluate(() => window.recordingMock.plays.at(-1))).toEqual({ time: 7, rate: 1.5 });
  await page.evaluate(() => window.recordingMock.end());
  await expect(status).toContainText('Fragment 2');
  await sceneAudio('Atura').click();
  await expect(sceneAudio('Reprodueix')).toBeFocused();
  await expect(paragraph).toHaveCount(0);

  const beat = (name: string) => page.getByRole('button', { name: `${name} · Àudio enregistrat · Fragment 1 · Narració`, exact: true });
  await page.evaluate(() => { window.recordingMock.reject = true; });
  await beat('Reprodueix').click();
  await expect(page.locator('.audio-error')).toContainText('No s’ha pogut reproduir');
  await page.evaluate(() => { window.recordingMock.reject = false; });
  await beat('Torna-ho a provar').click();
  await page.evaluate(() => window.recordingMock.end());
  await expect(beat('Torna a reproduir')).toBeVisible();
  await beat('Torna a reproduir').click();
  expect(await page.evaluate(() => window.recordingMock.plays.at(-1))).toEqual({ time: 0, rate: 1.5 });
});

async function mockSpeech(page: Page, spanish = false) {
  await page.addInitScript((withSpanish) => {
    class Utterance {
      onstart?: () => void;
      onend?: () => void;
      onboundary?: (event: SpeechSynthesisEvent) => void;
      constructor(readonly text: string) {}
    }
    window.speechMock = {
      utterances: [],
      cancellations: 0,
      end: () => window.speechMock.utterances.at(-1)?.onend?.(new Event('end') as SpeechSynthesisEvent),
      fail: () => window.speechMock.utterances.at(-1)?.onerror?.(new Event('error') as SpeechSynthesisErrorEvent),
    };
    const synthesis = Object.assign(new EventTarget(), {
      paused: false,
      getVoices: () => [
        { voiceURI: 'ca-test', name: 'Català de prova', lang: 'ca-ES', localService: false, default: true },
        { voiceURI: 'ca-selected', name: 'Altra veu de prova', lang: 'ca-ES', localService: true, default: false },
        ...(withSpanish ? [{ voiceURI: 'es-test', name: 'Castellano de prueba', lang: 'es-ES', localService: true, default: true }] : []),
      ],
      speak(utterance: SpeechSynthesisUtterance) {
        window.speechMock.utterances.push(utterance);
        utterance.onstart?.(new Event('start') as SpeechSynthesisEvent);
      },
      pause() { this.paused = true; },
      resume() { this.paused = false; },
      cancel() { window.speechMock.cancellations++; },
    });
    Object.defineProperty(window, 'speechSynthesis', { value: synthesis });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance });
  }, spanish);
}

test('synthetic speech reads the memory variant and cancels on language change', async ({ page }) => {
  await mockSpeech(page);
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  const sceneSpeech = (name: string) => page.getByRole('button', { name: `${name} · Veu sintètica · Escena sencera`, exact: true });
  await page.getByRole('button', { name: 'Accessibilitat', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Ressalta el text que s’està narrant' }).check();
  await page.keyboard.press('Escape');
  await sceneSpeech('Reprodueix').click();
  const intro = page.locator('.dialogue-card').first().locator('.dialogue-text p');
  const paragraph = page.locator('p.narration-highlight');
  await expect(paragraph).toHaveText(await intro.first().innerText());
  await page.evaluate(() => {
    const utterance = window.speechMock.utterances.at(-1)!;
    utterance.onboundary?.({ charIndex: utterance.text.indexOf('\n\n') + 2 } as SpeechSynthesisEvent);
  });
  await expect(paragraph).toHaveText(await intro.nth(1).innerText());
  await sceneSpeech('Atura').click();
  await expect(paragraph).toHaveCount(0);
  await page.evaluate(() => {
    window.speechMock.utterances.length = 0;
    window.speechMock.cancellations = 0;
  });
  await submitProposal(page);
  await confirmProposal(page);
  await continueToNextScene(page, flow.scenes[1]);
  expect(await page.evaluate(() => window.speechMock.utterances.length)).toBe(0);
  await expect(page.getByText('Text de la versió enregistrada', { exact: true })).toHaveCount(2);
  await page.getByRole('button', { name: 'Accessibilitat', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Accessibilitat' });
  await settings.getByRole('combobox', { name: 'Veu de la narració' }).selectOption('ca-selected');
  await settings.getByRole('checkbox', { name: 'Ressalta el text que s’està narrant' }).check();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Reprodueix · Veu sintètica · Escena sencera', exact: true }).click();
  const highlighted = page.locator('.dialogue-card[aria-current="true"]');
  await expect(highlighted).toHaveCount(1);
  const current = await highlighted.locator('.dialogue-text p').allTextContents();
  const original = await highlighted.locator('.recording-transcript p').allTextContents();
  await expect(highlighted.locator('.dialogue-text p.narration-highlight')).toHaveText(current[0]);
  await expect(highlighted.locator('.recording-transcript p.narration-highlight')).toHaveCount(0);
  const spoken = await page.evaluate(() => window.speechMock.utterances.map(({ text, voice }) => ({ text, voice: voice?.voiceURI })));
  expect(spoken).toEqual([{ text: current.join('\n\n'), voice: 'ca-selected' }]);
  expect(current.join(' ')).not.toBe(original.join(' '));
  await page.evaluate(() => window.speechMock.end());
  await expect(page.locator('.narration-status')).toContainText('Fragment 2');
  await page.getByRole('button', { name: 'ES', exact: true }).click();
  await expect(page.getByText('No hay ninguna voz sintética en castellano disponible.', { exact: false })).toBeVisible();
  await expect(highlighted).toHaveCount(0);
  expect(await page.evaluate(() => window.speechMock.cancellations)).toBe(1);
  await expect(page.getByRole('button', { name: 'Reproducir · Audio grabado · Escena completa' })).toBeVisible();
});

test('consequence narration reads the confirmed outcome and each reaction in order', async ({ page }) => {
  await mockSpeech(page, true);
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  await submitProposal(page);
  await confirmProposal(page);

  const heading = page.locator('.consequence-heading');
  const status = heading.getByRole('status');
  const expectedSpeech = async () => {
    const label = await heading.locator('.eyebrow').textContent();
    const observation = await heading.locator('.consequence-lead').textContent();
    const remembered = await heading.locator('.simulation-note').textContent();
    const reactions = await page.locator('.reaction-card').evaluateAll((cards) => cards.map((card) => {
      const name = card.querySelector('.reaction-person b')!.textContent;
      const change = card.querySelector('.effect')!.textContent;
      const need = card.querySelector('p')!.textContent;
      return `${name}. ${change}.\n\n${need}`;
    }));
    return [label, observation, remembered, ...reactions];
  };
  const spoken = () => page.evaluate(() => window.speechMock.utterances.map(({ text, lang }) => ({ text, lang })));
  const control = (name: string) => heading.getByRole('button', { name, exact: true });
  const playCatalan = control('Reprodueix · Veu sintètica · Conseqüències');
  expect(await spoken()).toEqual([]);
  const catalan = await expectedSpeech();
  await playCatalan.focus();
  await page.keyboard.press('Enter');
  await expect(status).toHaveText('En reproducció');
  for (const _ of catalan) await page.evaluate(() => window.speechMock.end());
  await expect(status).toHaveText('Reproducció acabada');
  expect(await spoken()).toEqual(catalan.map((text) => ({ text, lang: 'ca-ES' })));

  await control('Torna a reproduir · Veu sintètica · Conseqüències').click();
  await page.getByRole('button', { name: 'Accessibilitat', exact: true }).click();
  await expect(status).toHaveText('En pausa');
  await page.keyboard.press('Escape');
  await control('Reprèn · Veu sintètica · Conseqüències').click();
  await page.getByRole('button', { name: 'ES', exact: true }).click();
  expect(await page.evaluate(() => window.speechMock.cancellations)).toBe(1);

  const spanish = await expectedSpeech();
  const playSpanish = control('Reproducir · Voz sintética · Consecuencias');
  await playSpanish.click();
  await page.evaluate(() => window.speechMock.fail());
  await expect(heading.getByRole('alert')).toContainText('No se ha podido reproducir la voz sintética');
  await playSpanish.click();
  expect((await spoken()).at(-1)).toEqual({ text: spanish[0], lang: 'es-ES' });
  await page.locator('.consequence-next button').click();
  await expect(page.getByRole('heading', { level: 1, name: flow.scenes[1].title.es })).toBeVisible();
  expect(await page.evaluate(() => window.speechMock.cancellations)).toBe(3);
});

test('recorded consequence playback uses only the confirmed action clip in the active language', async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(AbortSignal, 'any');
  });
  await mockRecording(page);
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  await submitProposal(page);
  await confirmProposal(page);

  const screen = page.locator('.consequence-page');
  const audio = screen.locator('audio');
  const button = (name: string) => screen.getByRole('button', { name, exact: true });
  const source = (locale: string) => `/narrator/consequences/${locale}/${flow.actionIds[0]}.mp3`;
  const plays = () => page.evaluate(() => window.recordingMock.plays.length);
  expect(await plays()).toBe(0);
  expect(await audio.getAttribute('src')).toBeNull();

  const catalan = 'Àudio enregistrat · Frase de la conseqüència (veu del narrador)';
  const spanish = 'Audio grabado · Frase de la consecuencia (voz del narrador)';
  const playCatalan = button(`Reprodueix · ${catalan}`);
  await expect(playCatalan).toBeVisible();
  await playCatalan.focus();
  await page.keyboard.press('Enter');
  await expect(audio).toHaveAttribute('src', source('ca'));
  await expect(screen.getByRole('status')).toHaveText('En reproducció');
  await page.evaluate(() => window.recordingMock.end());
  await expect(screen.getByRole('status')).toHaveText('Reproducció acabada');
  expect(await plays()).toBe(1);

  await button(`Torna a reproduir · ${catalan}`).click();
  await page.getByRole('button', { name: 'ES', exact: true }).click();
  expect(await audio.getAttribute('src')).toBeNull();
  const playSpanish = button(`Reproducir · ${spanish}`);
  await page.evaluate(() => { window.recordingMock.reject = true; });
  await playSpanish.click();
  await expect(screen.getByRole('alert')).toContainText('No se ha podido reproducir el audio grabado');
  await page.evaluate(() => { window.recordingMock.reject = false; });
  await button(`Vuelve a intentarlo · ${spanish}`).click();
  await expect(audio).toHaveAttribute('src', source('es'));
  await expect(screen.getByRole('status')).toHaveText('En reproducción');
  await button(`Detener · ${spanish}`).click();
  expect(await audio.getAttribute('src')).toBeNull();
  await expect(playSpanish).toBeFocused();
});

test('missing consequence audio keeps only synthetic narration even when the server returns an HTML fallback', async ({ page }) => {
  await mockSpeech(page, true);
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  const source = `/narrator/consequences/ca/${flow.actionIds[0]}.mp3`;
  await page.route(`**${source}`, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html>' }));
  const probe = page.waitForResponse((response) => response.url().endsWith(source) && response.request().method() === 'HEAD');
  await startPlaca(page, catalog, flow);
  await submitProposal(page);
  await confirmProposal(page);

  await probe;
  const screen = page.locator('.consequence-page');
  const synthetic = screen.getByRole('button', { name: 'Reprodueix · Veu sintètica · Conseqüències', exact: true });
  await synthetic.click();
  await expect(screen.getByRole('status')).toHaveText('En reproducció');
  await expect(screen.getByRole('button', { name: /Àudio enregistrat/ })).toHaveCount(0);
  expect(await screen.locator('audio').getAttribute('src')).toBeNull();
});

test('dictation announces listening and completion and keeps the proposal editable in both locales', async ({ page }) => {
  await page.addInitScript(() => {
    window.dictationMock = { lang: '', aborts: 0, fail: false, result: () => {} };
    class Recognition {
      lang = '';
      onstart?: () => void;
      onresult?: (event: { resultIndex: number; results: object[] }) => void;
      onerror?: (event: { error: string }) => void;
      onend?: () => void;

      start() {
        window.dictationMock.lang = this.lang;
        window.dictationMock.result = (transcript) => this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript } }] });
        if (window.dictationMock.fail) this.onerror?.({ error: 'language-not-supported' });
        else this.onstart?.();
      }

      stop() { this.onend?.(); }
      abort() { window.dictationMock.aborts++; }
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: Recognition });
  });
  const catalog = await openWelcome(page);
  await startPlaca(page, catalog, placaFlow(catalog));
  const proposal = page.getByRole('textbox', { name: 'Escriu la teva proposta' });
  const status = page.locator('.dictation-status');
  await page.getByRole('button', { name: 'Enviar proposta' }).click();
  await expect(proposal).toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('button', { name: 'Dicta', exact: true }).click();
  await expect(status).toHaveText('El micròfon està escoltant.');
  await expect(proposal).toBeEditable();
  await page.evaluate(() => window.dictationMock.result('Jo parlaria'));
  await expect(proposal).toHaveValue('Jo parlaria');
  await expect(proposal).toHaveAttribute('aria-invalid', 'false');
  await page.getByRole('button', { name: 'Atura el dictat', exact: true }).click();
  await expect(status).toHaveText('El dictat s’ha aturat.');
  expect(await page.evaluate(() => window.dictationMock.lang)).toBe('ca-ES');
  await page.getByRole('button', { name: 'Dicta', exact: true }).click();
  await proposal.fill('Proposta escrita');
  await page.evaluate(() => window.dictationMock.result('text tardà'));
  await expect(proposal).toHaveValue('Proposta escrita');
  expect(await page.evaluate(() => window.dictationMock.aborts)).toBe(1);

  await page.getByRole('button', { name: 'ES', exact: true }).click();
  await page.evaluate(() => { window.dictationMock.fail = true; });
  await page.getByRole('button', { name: 'Dictar', exact: true }).click();
  await expect(page.locator('#dictation-error')).toContainText('El dictado en castellano no está disponible');
  const spanishProposal = page.getByRole('textbox', { name: 'Escribe tu propuesta' });
  await expect(spanishProposal).toHaveAccessibleDescription(/El dictado en castellano no está disponible/);
  await expect(spanishProposal).toBeEditable();
  expect(await page.evaluate(() => window.dictationMock.lang)).toBe('es-ES');
});
