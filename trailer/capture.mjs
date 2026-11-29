import {chromium} from '@playwright/test';
import {mkdir, mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const baseURL = process.env.CAPTURE_GAME_URL ?? 'http://127.0.0.1:5173';
const destination = fileURLToPath(new URL('./public/capture/', import.meta.url));
const browser = await chromium.launch({
  executablePath: process.env.CAPTURE_CHROMIUM ?? '/usr/bin/chromium-browser',
  headless: true,
});
const viewport = {width: 1440, height: 810};
const phrase = 'Podríem moure una taula perquè la Laia pugui passar?';
const hold = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function openSituation(page, title, locale = 'ca') {
  await page.goto(baseURL);
  if (locale === 'es') await page.getByRole('button', {name: 'ES', exact: true}).click();
  await page.getByRole('button', {name: locale === 'ca' ? /Començar la història/ : /Comenzar la historia/}).click();
  const card = page.locator('.situation-card').filter({has: page.getByRole('heading', {name: title, exact: true})});
  await card.getByRole('button', {name: locale === 'ca' ? /Començar/ : /Comenzar/}).click();
  await page.locator('form.story-response').waitFor();
  await page.evaluate(() => document.fonts.ready);
}

async function scrollTo(page, locator, top) {
  await locator.evaluate((element, offset) => {
    window.scrollTo({top: element.getBoundingClientRect().top + window.scrollY - offset, behavior: 'instant'});
  }, top);
  await hold(90);
}

async function shot(page, name, clip) {
  await page.screenshot({path: join(destination, `${name}.jpg`), type: 'jpeg', quality: 95, clip});
}

async function detail(page, name, locator, padding = 0) {
  const box = await locator.boundingBox();
  await shot(page, name, {
    x: Math.floor(box.x - padding),
    y: Math.floor(box.y - padding),
    width: Math.ceil(box.width + 2 * padding),
    height: Math.ceil(box.height + 2 * padding),
  });
}

async function topOfScene(page) {
  await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
  await page.locator('.story-backdrop').evaluate((image) => image.decode().catch(() => {}));
  await hold(200);
}

async function liveDecision() {
  const temporary = await mkdtemp(join(tmpdir(), 'altres-gameplay-'));
  const context = await browser.newContext({viewport, recordVideo: {dir: temporary, size: viewport}});
  const start = performance.now();
  const stamp = () => (performance.now() - start) / 1000;
  const page = await context.newPage();
  const video = page.video();
  let times;
  try {
    await openSituation(page, 'La plaça és de tothom');
    const form = page.locator('form.story-response');
    const field = form.getByRole('textbox');
    const send = form.locator('button[type="submit"]');
    await scrollTo(page, form, 260);
    await field.focus();
    const typing = stamp();
    await hold(400);
    for (const letter of phrase) {
      await page.keyboard.insertText(letter);
      await hold(letter === ' ' ? 65 : 40);
    }
    await shot(page, 'typed');
    await hold(550);
    const responsePromise = page.waitForResponse((response) => response.url().endsWith('/api/interpret') && response.request().method() === 'POST', {timeout: 30_000});
    await send.click();
    const sent = stamp();
    const response = await responsePromise;
    const result = await response.json();
    console.log('Live interpretation:', JSON.stringify({http: response.status(), status: result.status, actionId: result.actionId, code: result.code}));
    if (!response.ok() || result.status !== 'matched' || result.actionId !== 'pactar_pas') {
      await shot(page, 'interpretation-failed');
      throw new Error('The live interpretation did not match pactar_pas.');
    }
    const confirm = page.getByRole('button', {name: /Confirmar decisió/});
    await confirm.waitFor();
    await scrollTo(page, confirm, 555);
    const proposed = stamp();
    await shot(page, 'proposal');
    await hold(2300);
    await confirm.click();
    await page.getByRole('heading', {level: 1, name: 'Què ha canviat'}).waitFor();
    await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
    await hold(200);
    const confirmed = stamp();
    await shot(page, 'confirmed');
    await hold(1850);
    times = {typing, sent, proposed, confirmed, end: stamp()};
    console.log('Decision recording times:', JSON.stringify(times));
  } finally {
    await context.close();
  }

  // Keep typing, confirmation and the actual response. Remove excess waiting time only.
  const source = await video.path();
  const lf = times.sent + 0.35;
  const rf = Math.max(lf, times.proposed - 0.4);
  const filters = `[0:v]trim=start=${times.typing}:end=${lf},setpts=PTS-STARTPTS[a];[0:v]trim=start=${rf}:end=${times.end},setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0[out]`;
  const render = spawnSync('rtk', ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', source, '-filter_complex', filters, '-map', '[out]', '-c:v', 'libvpx-vp9', '-crf', '24', '-b:v', '0', join(destination, 'decision.webm')], {stdio: 'inherit'});
  if (render.status !== 0) throw render.error ?? new Error('Capture encoding failed.');
  await rm(temporary, {recursive: true, force: true});
}

async function captureConcert(actionId, name, expectedMemory, expectedNarration) {
  const page = await browser.newPage({viewport: {width: 1440, height: 960}});
  try {
    await openSituation(page, 'La plaça és de tothom');
    await advanceWithFixture(page, 'terrassa', actionId, actionId === 'pactar_pas' ? phrase : 'Acompanyaria la Laia pel camí més llarg.');
    await page.getByRole('heading', {level: 1, name: 'Dia 2, vespre · Concert'}).waitFor();
    await page.locator('.story-memory').getByText(expectedMemory).waitFor();
    const narration = page.locator('.narrator-card').first();
    await narration.locator('.dialogue-toggle').click();
    if (!(await narration.locator('.dialogue-text').innerText()).includes(expectedNarration)) {
      throw new Error(`Unexpected memory narration for ${actionId}.`);
    }
    await topOfScene(page);
    await shot(page, name);
    await detail(page, `${name}-memory`, page.locator('.story-memory'), 5);
    await detail(page, `${name}-dialogue`, narration.locator('.dialogue-text'), 9);
    console.log(`${name}: ${expectedMemory} · ${expectedNarration}`);
  } finally {
    await page.close();
  }
}

async function advanceWithFixture(page, expectedScene, actionId, text) {
  // Preview and confirm through the game. Only the intent response is intercepted.
  await page.route('**/api/interpret', async (route) => {
    const {requestId, sceneId} = route.request().postDataJSON();
    if (sceneId !== expectedScene) throw new Error(`Unexpected fixture scene ${sceneId}.`);
    await route.fulfill({json: {requestId, status: 'matched', actionId, reason: 'Interpretació de prova per a la captura.'}});
  }, {times: 1});
  const form = page.locator('form.story-response');
  await form.getByRole('textbox').fill(text);
  await form.locator('button[type="submit"]').click();
  await page.getByRole('button', {name: /Confirmar decisió/}).click();
  await page.locator('.consequence-next button').click();
}

async function captureScene(title, name, locale, configure) {
  const page = await browser.newPage({viewport});
  try {
    await openSituation(page, title, locale);
    if (configure) await configure(page);
    await topOfScene(page);
    await shot(page, name);
    console.log(`${name}: ${await page.locator('h1').innerText()}`);
  } finally {
    await page.close();
  }
}

async function capturePlayback() {
  await captureScene('La plaça és de tothom', 'recorded-playback', 'ca', async (page) => {
    const laia = page.locator('.dialogue-card').filter({hasText: 'Només vull passar.'});
    await laia.getByRole('button', {name: /Reprodueix/}).click();
    await page.locator('.narration-status').filter({hasText: /En reproducció.*Laia/}).waitFor();
    await laia.getByRole('button', {name: /Pausa/}).waitFor();
    await topOfScene(page);
    await detail(page, 'recorded-playback-detail', laia, 4);
  });
}

async function captureAccess() {
  const page = await browser.newPage({viewport: {width: 1440, height: 1640}});
  try {
    await openSituation(page, 'La plaça és de tothom');
    await topOfScene(page);
    await page.getByRole('button', {name: 'Accessibilitat', exact: true}).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Mida del text', {exact: true}).selectOption('125');
    await dialog.getByRole('radio', {name: 'Redueix el moviment'}).check();
    await dialog.getByRole('checkbox', {name: 'Guia de lectura'}).check();
    await dialog.evaluate((element) => { element.scrollTop = 0; });
    const motion = await dialog.getByRole('radio', {name: 'Redueix el moviment'}).boundingBox();
    const overlay = await dialog.boundingBox();
    const accessClip = {x: Math.floor(overlay.x - 14), y: Math.floor(overlay.y), width: Math.ceil(overlay.width + 28), height: Math.ceil(motion.y + motion.height + 35 - overlay.y)};
    await shot(page, 'access', accessClip);
    await shot(page, 'access-text', {x: accessClip.x, y: accessClip.y, width: accessClip.width, height: 390});
    await shot(page, 'access-motion', {x: accessClip.x, y: Math.floor(motion.y - 128), width: accessClip.width, height: 183});
    await dialog.getByLabel('Mida del text', {exact: true}).selectOption('100');
    await page.keyboard.press('Escape');
    const reader = page.getByRole('button', {name: 'Mode de lectura', exact: true});
    await reader.press('Enter');
    if (await reader.getAttribute('aria-pressed') !== 'true') throw new Error('Reader mode did not turn on.');
    await page.setViewportSize({width: 1100, height: 870});
    for (let step = 0; step < 12; step++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(() => document.activeElement?.matches('.dialogue-text p'))) break;
    }
    if (!(await page.evaluate(() => document.activeElement?.matches('.dialogue-text p')))) throw new Error('The reading guide paragraph did not receive keyboard focus.');
    await topOfScene(page);
    await shot(page, 'reading');
    console.log('access: 125% text size, reduced motion; reading: enabled, paragraph keyboard focus');
  } finally {
    await page.close();
  }
}

try {
  await mkdir(destination, {recursive: true});
  if (process.argv.includes('--live-decision')) await liveDecision();
  if (process.argv.includes('--playback')) await capturePlayback();
  if (process.argv.includes('--b-roll')) {
    const results = await Promise.allSettled([
      captureConcert('pactar_pas', 'concert-open', 'Pas obert', 'La Laia travessa el pas amb el caminador'),
      captureConcert('acompanyar', 'concert-detour', 'Volta compartida', "La Laia arriba amb el caminador per l'altre costat de la plaça"),
      captureScene('Calor a la biblioteca', 'library'),
      captureScene('Una gespa per a tothom', 'park'),
      captureScene('Silenci per dormir', 'night'),
      captureScene('Silenci per dormir', 'night-evening', 'ca', async (page) => {
        await advanceWithFixture(page, 'nit_d1_mati', 'nit_passar', 'Continuo sense intervenir.');
        await page.getByRole('heading', {level: 1, name: "Dia 1, vespre · L'altaveu"}).waitFor();
      }),
      captureScene('La plaza es de todos', 'spanish', 'es'),
      capturePlayback(),
      captureAccess(),
    ]);
    const errors = results.flatMap((result) => result.status === 'rejected' ? [result.reason] : []);
    if (errors.length) throw new AggregateError(errors, 'Some captures failed.');
  }
} finally {
  await browser.close();
}
