import { expect, test } from '@playwright/test';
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
    speechMock: { utterances: SpeechSynthesisUtterance[]; cancellations: number; end: () => void };
    dictationMock: { lang: string; aborts: number; fail: boolean; result: (text: string) => void };
  }
}

test('recorded playback pauses in place, respects settings, and recovers from playback failure', async ({ page }) => {
  await page.addInitScript(() => {
    let time = 0;
    let ended = false;
    window.recordingMock = { plays: [], reject: false, end: () => {
      ended = true;
      document.querySelector('audio')!.dispatchEvent(new Event('ended'));
    } };
    Object.defineProperties(HTMLMediaElement.prototype, {
      currentTime: { configurable: true, get: () => time, set: (value) => { time = value; } },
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
  const catalog = await openWelcome(page);
  await startPlaca(page, catalog, placaFlow(catalog));
  const sceneAudio = (name: string) => page.getByRole('button', { name: `${name} · Àudio enregistrat · Escena sencera`, exact: true });
  const status = page.locator('.narration-status');
  expect(await page.evaluate(() => window.recordingMock.plays)).toEqual([]);
  await sceneAudio('Reprodueix').click();
  await expect(status).toContainText('En reproducció · Àudio enregistrat · Fragment 1');
  await page.locator('audio').evaluate((audio: HTMLAudioElement) => { audio.currentTime = 7; });
  await sceneAudio('Pausa').click();
  await expect(status).toContainText('En pausa');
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

test('synthetic speech reads the memory variant and cancels on language change', async ({ page }) => {
  await page.addInitScript(() => {
    class Utterance {
      onstart?: () => void;
      onend?: () => void;
      constructor(readonly text: string) {}
    }
    window.speechMock = { utterances: [], cancellations: 0, end: () => {
      window.speechMock.utterances.at(-1)?.onend?.(new Event('end') as SpeechSynthesisEvent);
    } };
    const synthesis = Object.assign(new EventTarget(), {
      paused: false,
      getVoices: () => [
        { voiceURI: 'ca-test', name: 'Català de prova', lang: 'ca-ES', localService: false, default: true },
        { voiceURI: 'ca-selected', name: 'Altra veu de prova', lang: 'ca-ES', localService: true, default: false },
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
  });
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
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
