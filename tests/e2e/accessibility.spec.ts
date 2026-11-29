import { expect, test } from '@playwright/test';
import { findSituation } from '../../src/content/catalog.ts';
import {
  confirmProposal,
  continueToNextScene,
  fulfillMatched,
  mockInterpretations,
  openWelcome,
  placaFlow,
  scanAccessibility,
  startPlaca,
  submitProposal,
} from './helpers.ts';

const mainHeading = (page: Parameters<typeof openWelcome>[0]) => page.locator('#main-content h1');

async function tabTo(target: ReturnType<Parameters<typeof openWelcome>[0]['locator']>) {
  const page = target.page();
  for (let step = 0; step < 120; step++) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

async function expectNoHorizontalOverflow(page: Parameters<typeof openWelcome>[0]): Promise<void> {
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    offenders: [...document.body.querySelectorAll<HTMLElement>('*')].filter((element) => {
      const box = element.getBoundingClientRect();
      return box.right > document.documentElement.clientWidth + 1 || box.left < -1
        || element.scrollWidth > element.clientWidth + 2 && element.clientWidth > 0
          && getComputedStyle(element).overflowX === 'visible';
    }).slice(0, 8).map((element) => ({
      className: element.className,
      tag: element.tagName,
      left: element.getBoundingClientRect().left,
      right: element.getBoundingClientRect().right,
      scrollWidth: element.scrollWidth,
    })),
  }));
  expect(dimensions.document, JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport);
  expect(dimensions.body, JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport);
}

async function expectMinimumTargets(locator: ReturnType<Parameters<typeof openWelcome>[0]['locator']>): Promise<void> {
  for (const control of await locator.all()) {
    if (!await control.isVisible()) continue;
    const box = await control.boundingBox();
    expect(box, `Missing box for ${await control.textContent()}`).not.toBeNull();
    expect(box!.width, `${await control.textContent()} width`).toBeGreaterThanOrEqual(44);
    expect(box!.height, `${await control.textContent()} height`).toBeGreaterThanOrEqual(44);
  }
}

test('welcome has a first-focusable skip link and one main heading', async ({ page }, testInfo) => {
  const catalog = await openWelcome(page);

  expect(catalog.situations).toHaveLength(11);
  expect(catalog.scenes).toHaveLength(62);
  await expect(page.getByText('11 situacions de convivència a Lleida.')).toBeVisible();
  await expect(mainHeading(page)).toHaveCount(1);
  await expect(mainHeading(page)).toHaveAttribute('tabindex', '-1');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Salta al contingut principal' });
  await expect(skip).toBeFocused();
  await expect(skip).toHaveAttribute('href', '#main-content');
  await expect(page.locator('main#main-content')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page.locator('main#main-content')).toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'system');
  await expect(page.locator('html')).toHaveAttribute('data-reader', 'false');
  await testInfo.attach('welcome-desktop.png', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  await scanAccessibility(page, testInfo, 'welcome');
});

test('dialogue character profiles open by pointer and keyboard and return focus', async ({ page }, testInfo) => {
  await openWelcome(page);
  await page.getByRole('button', { name: /Començar la història/ }).click();
  await page.getByRole('button', { name: /Començar.*Una gespa per a tothom/ }).click();

  const carme = page.getByRole('button', { name: /^Carme\b/ }).first();
  await expect(carme).toHaveAccessibleDescription('Obre la fitxa de Carme');
  await carme.locator('img').click();
  const profile = page.getByRole('dialog', { name: 'Carme' });
  await expect(profile).toBeVisible();
  await expect(profile.getByRole('button', { name: 'Tanca' })).toBeFocused();
  await scanAccessibility(page, testInfo, 'dialogue-character-profile');
  const lluna = profile.getByRole('button', { name: 'Lluna', exact: true });
  await lluna.hover();
  await expect(lluna).toHaveCSS('cursor', /lluna-cursor\.png.*pointer/);
  await tabTo(lluna);
  await page.keyboard.press('Enter');
  await expect(lluna).toHaveAttribute('aria-pressed', 'true');
  await profile.getByRole('heading', { name: 'Carme' }).click();
  await expect(profile).toBeVisible();
  await page.mouse.click(1, 1);
  await expect(profile).toBeHidden();
  await expect(carme).toBeFocused();
  await expect(carme).toHaveCSS('cursor', /lluna-cursor\.png/);
  await carme.press('Enter');
  await expect(profile).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(profile).toBeHidden();
  await expect(carme).toBeFocused();

  const aisha = page.getByRole('button', { name: /^Aisha\b/ }).first();
  await tabTo(aisha);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Aisha' })).toBeVisible();
  await page.getByRole('button', { name: 'Tanca', exact: true }).click();
  await expect(aisha).toBeFocused();
  await expect(page.locator('.narrator-card button[aria-haspopup="dialog"]')).toHaveCount(0);

  await page.getByRole('button', { name: 'Mode de lectura', exact: true }).click();
  await page.getByRole('group', { name: 'Idioma del relat i les veus' }).getByRole('button', { name: 'ES' }).click();
  await carme.press('Enter');
  await expect(profile).toContainText('Vive sola con Lluna');
  await expect(page.locator('.app-shell')).not.toHaveCSS('cursor', /lluna-cursor\.png/);
  await page.keyboard.press('Escape');
  const sergi = page.getByRole('button', { name: /^Sergi\b/ }).first();
  await expect(sergi).toHaveAccessibleDescription('Abrir la ficha de Sergi');
  await expect(sergi.locator('img')).toHaveCount(0);
  await sergi.press('Space');
  await expect(page.getByRole('dialog', { name: 'Sergi' }).getByRole('button', { name: 'Cerrar' })).toBeFocused();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.getByRole('button', { name: 'Modo de lectura', exact: true }).click();
  await expect(page.locator('.app-shell')).toHaveCSS('cursor', /lluna-cursor\.png/);
  await page.reload();
  await expect(page.locator('.app-shell')).not.toHaveCSS('cursor', /lluna-cursor\.png/);
});

test('character articles expand independently from the detail dialog', async ({ page }, testInfo) => {
  const catalog = await openWelcome(page);
  await page.getByRole('button', { name: /Coneix els protagonistes/ }).click();
  const cards = page.locator('article.character-card');
  const expand = cards.first().getByRole('button', { name: /Obre per conèixer-la millor/ });
  await expect(cards).toHaveCount(catalog.characters.length);
  await expect(cards.locator('.character-art img')).toHaveCount(catalog.characters.length);
  const nuria = catalog.characters.find((person) => person.id === 'nuria')!;
  const nuriaCard = cards.filter({ has: page.getByRole('heading', { name: nuria.name, exact: true }) });
  await expect(nuriaCard.getByText(nuria.need.ca, { exact: true })).toBeVisible();
  const portrait = nuriaCard.locator('img');
  await portrait.scrollIntoViewIfNeeded();
  await expect(portrait).toHaveAttribute('src', '/art/characters/nuria.webp');
  await expect.poll(() => portrait.evaluate((image: HTMLImageElement) => image.naturalHeight / image.naturalWidth)).toBe(1.5);
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
  const detailsId = await expand.getAttribute('aria-controls');
  const expandedControl = cards.first().locator(`[aria-controls="${detailsId}"]`);
  expect(detailsId).toBe('character-details-laia');
  await expect(page.locator(`#${detailsId}`)).toBeHidden();
  await scanAccessibility(page, testInfo, 'characters-collapsed');

  await expand.click();
  await expect(expandedControl).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator(`#${detailsId}`)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(cards.first().getByRole('button', { name: 'Obre la fitxa de Laia' })).toBeVisible();
  await scanAccessibility(page, testInfo, 'characters-expanded');
  await page.getByRole('button', { name: 'ES', exact: true }).click();
  await expect(nuriaCard.getByText(nuria.need.es, { exact: true })).toBeVisible();
});

test('every catalog character has localized summary and profile controls', async ({ page }) => {
  const catalog = await openWelcome(page);
  await page.getByRole('button', { name: /Coneix els protagonistes/ }).click();
  const cards = page.locator('article.character-card');
  const cardFor = (name: string) => cards.filter({ has: page.getByRole('heading', { name, exact: true }) });

  for (const { language, expand, profile } of [
    { language: 'ca', expand: /^Obre per conèixer-la millor/, profile: 'Obre la fitxa de' },
    { language: 'es', expand: /^Ábrelo para conocerla mejor/, profile: 'Abrir la ficha de' },
  ]) {
    if (language === 'es') await page.getByRole('button', { name: 'ES', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await expect(cards).toHaveCount(catalog.characters.length);
    for (const { id, name } of catalog.characters) {
      const card = cardFor(name);
      const summary = card.getByRole('button', { name: expand, expanded: false });
      await expect(summary).toBeEnabled();
      await expect(summary).toHaveAttribute('aria-controls', `character-details-${id}`);
      await expect(card.getByRole('button', { name: `${profile} ${name}`, exact: true })).toBeEnabled();
    }
  }

  const nuria = cardFor('Núria');
  const summary = nuria.locator('button[aria-controls="character-details-nuria"]');
  const details = nuria.locator('#character-details-nuria');
  await expect(details).toBeHidden();
  await tabTo(summary);
  await page.keyboard.press('Enter');
  await expect(summary).toHaveAttribute('aria-expanded', 'true');
  await expect(details).toBeVisible();

  const opener = nuria.getByRole('button', { name: 'Abrir la ficha de Núria', exact: true });
  await page.keyboard.press('Tab');
  await expect(opener).toBeFocused();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Núria' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('situation articles have separate start controls and deliberate focus', async ({ page }, testInfo) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  const situation = findSituation(catalog, flow.situationId)!;

  await page.getByRole('button', { name: /Començar la història/ }).click();
  await expect(mainHeading(page)).toBeFocused();
  const cards = page.locator('article.situation-card');
  await expect(cards).toHaveCount(catalog.situations.length);
  const placaCard = cards.filter({ has: page.getByRole('heading', { name: situation.title.ca, exact: true }) });
  await expect(placaCard.getByRole('button', { name: /Començar/ })).toHaveCount(1);
  await scanAccessibility(page, testInfo, 'situations');
});

test('story decision uses real paragraphs and records narrow-screen reflow', async ({ page }, testInfo) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);

  await expect(mainHeading(page)).toBeFocused();
  await expect(page.locator('.skip-link')).toHaveCount(1);
  await expect(page.locator('.story-position')).toHaveText('Moment 1 de 2');
  await testInfo.attach('story-desktop.png', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  const proposal = page.getByRole('textbox', { name: 'Escriu la teva proposta' });
  await proposal.fill('Una proposta escrita lliurement');
  await expect(proposal).toHaveValue('Una proposta escrita lliurement');
  await expect(page.locator('button .dialogue-text')).toHaveCount(0);
  const firstDialogue = page.locator('article.dialogue-card').first();
  await expect(firstDialogue.locator('.dialogue-text p')).not.toHaveCount(0);
  const dialogueToggle = firstDialogue.getByRole('button', { name: /Llegeix el diàleg/ });
  const dialogueId = await dialogueToggle.getAttribute('aria-controls');
  expect(dialogueId).toBeTruthy();
  const expandedControl = firstDialogue.locator(`[aria-controls="${dialogueId}"]`);
  await dialogueToggle.click();
  await expect(expandedControl).toHaveAttribute('aria-expanded', 'true');
  expect(await firstDialogue.locator('.dialogue-text').evaluate((element) => getComputedStyle(element).overflowY)).not.toBe('auto');
  await expect(page.locator('.story-stage')).toHaveCSS('overflow-y', 'visible');
  await expect(page.locator('.dialogue-dock')).toHaveCSS('overflow-y', 'visible');
  await expect(page.locator('.dialogue-rail')).toHaveCSS('overflow-x', 'visible');
  await proposal.focus();
  await expect(proposal).toHaveCSS('outline-style', 'solid');
  await expect(proposal).toHaveCSS('outline-width', '3px');
  await expectMinimumTargets(page.locator('.story-hud button, .dock-heading button, .audio-button, .dialogue-toggle, .response-actions button'));
  await scanAccessibility(page, testInfo, 'story-decision');

  await page.setViewportSize({ width: 320, height: 800 });
  await expectNoHorizontalOverflow(page);
  await expect(page.locator('.story-position')).toBeVisible();
  await proposal.focus();
  await expect(proposal).toHaveCSS('outline-style', 'solid');
  await scanAccessibility(page, testInfo, 'story-decision-320px');
});

test('pending interpretation keeps the textarea focusable and announces once', async ({ page }, testInfo) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  let releaseResponse!: () => void;
  const responseGate = new Promise<void>((resolve) => { releaseResponse = resolve; });
  const requests = await mockInterpretations(page, flow, async (route, request, actionId) => {
    await responseGate;
    await fulfillMatched(route, request.requestId, actionId);
  });
  await startPlaca(page, catalog, flow);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await submitProposal(page);

  await expect(page.getByRole('button', { name: /Interpretant…/ })).toBeVisible();
  const proposal = page.getByRole('textbox', { name: 'Escriu la teva proposta' });
  await expect(proposal).not.toBeDisabled();
  await expect(proposal).toHaveAttribute('readonly', '');
  await expect(proposal).toBeFocused();
  await expect(page.locator('form.story-response')).toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('.spinner')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('.spinner')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
  await expect(page.locator('#a11y-announcer-polite')).toHaveText('Enviant la proposta al servei d’interpretació.');
  expect(requests).toHaveLength(1);
  expect(requests[0].sceneId).toBe(flow.scenes[0].id);
  await scanAccessibility(page, testInfo, 'pending-interpretation');

  releaseResponse();
  await expect(page.getByRole('button', { name: /Confirmar decisió/ })).toBeVisible();
});

test('matched proposal waits for the character profile to close before announcing and focusing', async ({ page }) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  let releaseResponse!: () => void;
  const responseGate = new Promise<void>((resolve) => { releaseResponse = resolve; });
  await mockInterpretations(page, flow, async (route, request, actionId) => {
    await responseGate;
    await fulfillMatched(route, request.requestId, actionId);
  });
  await startPlaca(page, catalog, flow);
  await submitProposal(page);
  await page.locator('.dialogue-character-button').first().click();
  const close = page.getByRole('dialog').getByRole('button', { name: 'Tanca' });
  await expect(close).toBeFocused();

  releaseResponse();
  const heading = page.locator('.matched-confirm h2');
  const announcer = page.locator('#a11y-announcer-polite');
  const message = 'Proposta llesta per revisar i confirmar.';
  await expect(heading).toBeVisible();
  await expect(close).toBeFocused();
  await expect(announcer).not.toHaveText(message);

  await page.keyboard.press('Escape');
  await expect(heading).toBeFocused();
  await expect(announcer).toHaveText(message);
});

test('matched proposal focuses its heading and write-else restores textarea focus', async ({ page }, testInfo) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  const requests = await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  await submitProposal(page);

  const action = catalog.actions.find((candidate) => candidate.id === flow.actionIds[0])!;
  const matchedHeading = page.locator('.matched-confirm h2');
  await expect(matchedHeading).toHaveText(action.label.ca);
  await expect(matchedHeading).toBeFocused();
  await expect(page.locator('.matched-confirm')).not.toHaveAttribute('aria-live', /.*/);
  await expect(page.locator('#a11y-announcer-polite')).toHaveText('Proposta llesta per revisar i confirmar.');
  await expect(page.getByText(/Resposta determinista de la prova/)).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Escriu la teva proposta' })).toHaveCount(0);
  expect(requests.map((request) => request.sceneId)).toEqual([flow.scenes[0].id]);
  await scanAccessibility(page, testInfo, 'matched-proposal');

  await page.locator('.story-hud').getByRole('button', { name: 'ES', exact: true }).click();
  await expect(page.getByText(/Por qué \(explicación de la inteligencia artificial\)/)).toBeVisible();
  await expect(page.getByText('Resposta determinista de la prova de navegador.', { exact: true })).toHaveAttribute('lang', 'ca');
  await page.getByRole('button', { name: 'Escribir otra cosa' }).click();
  await expect(page.getByRole('textbox', { name: /Escribe tu propuesta/ })).toBeFocused();
});

test('clarification and provider failure use stable descriptions and live regions', async ({ page }, testInfo) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  const proposal = page.locator('#proposal');
  const switchTo = (name: 'CA' | 'ES') => page.locator('.story-hud').getByRole('button', { name, exact: true }).click();

  await submitProposal(page, '');
  await expect(proposal).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#a11y-announcer-assertive')).toHaveText('Escriu una proposta abans d’enviar-la.');
  await switchTo('ES');
  await expect(page.locator('#proposal-status')).toHaveText('Escribe una propuesta antes de enviarla.');
  await expect(proposal).toHaveAttribute('aria-invalid', 'true');
  await switchTo('CA');
  await submitProposal(page, 'clarify');
  await expect(page.locator('#proposal-status')).toContainText('No s’ha identificat una acció concreta.');
  await expect(proposal).toHaveValue('clarify');
  await expect(proposal).toHaveAttribute('aria-invalid', 'false');
  await expect(proposal).toHaveAttribute('aria-describedby', /proposal-status/);
  await switchTo('ES');
  await expect(page.locator('#proposal-status')).toContainText('No se ha identificado una acción concreta.');
  await scanAccessibility(page, testInfo, 'clarification');

  await switchTo('CA');
  await submitProposal(page, 'failure');
  await expect(page.locator('#proposal-error')).toContainText('La intel·ligència artificial no està disponible ara mateix.');
  await expect(page.locator('#a11y-announcer-assertive')).toContainText('La intel·ligència artificial no està disponible ara mateix.');
  await switchTo('ES');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.locator('#proposal-error')).toContainText('La inteligencia artificial no está disponible ahora mismo.');
  await expect(page.locator('#a11y-announcer-assertive')).toHaveAttribute('lang', 'ca');
  await expect(proposal).toHaveValue('failure');
  await expect(proposal).toHaveAttribute('aria-invalid', 'false');
  await expect(proposal).toHaveAttribute('aria-describedby', /proposal-error/);
  await expect(page.locator('form.story-response button[type="submit"]')).toBeEnabled();
  await scanAccessibility(page, testInfo, 'interpretation-failure');
});

test('retry countdown survives a language change and availability is announced once', async ({ page }) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow, (route) => route.fulfill({ status: 429, headers: { 'Retry-After': '5' } }));
  await startPlaca(page, catalog, flow);
  const start = new Date('2026-11-28T12:00:00Z');
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
  await submitProposal(page, 'retry');

  const countdown = page.locator('form.story-response .form-notice');
  await expect(countdown).toHaveText('Espera 5 s abans de tornar-ho a provar.');
  await expect(countdown).not.toHaveAttribute('role', /.*/);
  await expect(countdown).not.toHaveAttribute('aria-live', /.*/);
  const submit = page.locator('form.story-response button[type="submit"]');
  await expect(submit).toBeDisabled();
  await page.clock.runFor(2000);
  await expect(countdown).toHaveText('Espera 3 s abans de tornar-ho a provar.');
  const switchTo = (name: 'CA' | 'ES') => page.locator('.story-hud').getByRole('button', { name, exact: true }).click();
  await switchTo('ES');
  await expect(countdown).toHaveText('Espera 3 s antes de volver a intentarlo.');
  await expect(page.locator('#proposal')).toHaveValue('retry');
  await expect(page.locator('#proposal')).toHaveAttribute('aria-invalid', 'false');
  await expect(page.locator('#proposal-error')).toContainText('La inteligencia artificial ha recibido demasiadas peticiones.');
  await expect(submit).toBeDisabled();
  const announcer = page.locator('#a11y-announcer-polite');
  await page.evaluate(() => {
    const region = document.getElementById('a11y-announcer-polite')!;
    const observer = new MutationObserver(() => {
      if (/^(Ja pots tornar a enviar la proposta|Ya puedes volver a enviar la propuesta)\.$/.test(region.textContent ?? '')) {
        region.dataset.retryAnnouncements = String(Number(region.dataset.retryAnnouncements ?? '0') + 1);
      }
    });
    observer.observe(region, { childList: true, characterData: true, subtree: true });
  });
  await page.clock.runFor(3100);
  await expect(countdown).toHaveCount(0);
  await expect(submit).toBeEnabled();
  await page.clock.runFor(100);
  await expect(announcer).toHaveText('Ya puedes volver a enviar la propuesta.');
  await switchTo('CA');
  await page.clock.runFor(1100);
  await expect(announcer).toHaveAttribute('lang', 'es');
  await expect(announcer).toHaveAttribute('data-retry-announcements', '1');
});

test('confirming a matched proposal focuses consequences', async ({ page }, testInfo) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  const dialogueAvatars = page.locator('.dialogue-card-head img[src="/art/characters/laia-avatar.webp"]');
  await expect(dialogueAvatars.first()).toBeVisible();
  await submitProposal(page);
  await confirmProposal(page);

  const action = catalog.actions.find((candidate) => candidate.id === flow.actionIds[0])!;
  await expect(page.locator('.consequence-lead')).toHaveText(action.observation.ca);
  await expect(page.locator('.reaction-card')).toHaveCount(3);
  await expect(page.locator('.reaction-person img')).toHaveCount(3);
  await expect(page.locator('.reaction-person img').first()).toHaveAttribute('src', '/art/characters/laia-avatar.webp');
  const reactionLabel = /^(Augmenta|Disminueix|Sense canvi)$/;
  await expect(page.locator('.effect')).toHaveText([reactionLabel, reactionLabel, reactionLabel]);
  await expect(mainHeading(page)).toBeFocused();
  await expect(page.locator('#a11y-announcer-polite')).toHaveText('Conseqüències de la decisió.');
  await scanAccessibility(page, testInfo, 'consequences');
});

test('two deterministic turns focus the next scene and ending', async ({ page }, testInfo) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  const requests = await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);

  await submitProposal(page, 'Primera decisió');
  await confirmProposal(page);
  await continueToNextScene(page, flow.scenes[1]);
  await expect(mainHeading(page)).toBeFocused();
  await expect(page.locator('.story-position')).toHaveText('Moment 2 de 2');
  await scanAccessibility(page, testInfo, 'next-scene-decision');

  await submitProposal(page, 'Segona decisió');
  await confirmProposal(page);
  await page.getByRole('button', { name: /Descobrir el final/ }).click();
  await expect(page.locator('.ending-page')).toBeVisible();
  await expect(mainHeading(page)).toBeVisible();
  await expect(mainHeading(page)).toBeFocused();
  expect(requests.map((request) => request.sceneId)).toEqual(flow.scenes.map((scene) => scene.id));
  await scanAccessibility(page, testInfo, 'ending');
});

test('native character dialog traps focus, closes with Escape, and restores its opener', async ({ page }, testInfo) => {
  await openWelcome(page);
  await page.getByRole('button', { name: /Coneix els protagonistes/ }).click();
  const opener = page.getByRole('button', { name: 'Obre la fitxa de Laia' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Laia' });
  await expect(dialog).toBeVisible();
  const avatar = dialog.locator('img');
  await expect(avatar).toHaveAttribute('src', '/art/characters/laia-avatar.webp');
  await expect.poll(() => avatar.evaluate((image: HTMLImageElement) => image.naturalHeight / image.naturalWidth)).toBe(1);
  await expect(dialog).toHaveAttribute('aria-labelledby', 'character-dialog-title');
  expect(await dialog.evaluate((element) => element.tagName === 'DIALOG' && (element as HTMLDialogElement).open)).toBe(true);
  const close = dialog.getByRole('button', { name: 'Tanca' });
  await expect(close).toBeFocused();

  await page.locator('main button').first().evaluate((button: HTMLButtonElement) => button.focus());
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  expect(await dialog.evaluate((element) => element === document.activeElement || element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Tab');
  expect(await dialog.evaluate((element) => element === document.activeElement || element.contains(document.activeElement))).toBe(true);
  await scanAccessibility(page, testInfo, 'character-dialog');

  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(opener).toBeFocused();
});

test('light, dark, sepia, and high-contrast tokens pass the release scan', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await openWelcome(page);
  const settings = page.getByRole('button', { name: 'Accessibilitat', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Accessibilitat' });
  for (const theme of ['light', 'dark', 'sepia', 'high-contrast']) {
    await settings.click();
    await dialog.getByLabel('Tema', { exact: true }).selectOption(theme);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await scanAccessibility(page, testInfo, `settings-${theme}`);
    await page.keyboard.press('Escape');
    await expect(settings).toBeFocused();
    await scanAccessibility(page, testInfo, `welcome-${theme}`);
    await page.getByRole('button', { name: 'Mode de lectura', exact: true }).click();
    await scanAccessibility(page, testInfo, `welcome-reader-${theme}`);
    await page.getByRole('button', { name: 'Mode de lectura', exact: true }).click();
  }
});

test('normal controls reflow at 360px with enlarged text and spacing', async ({ page }, testInfo) => {
  await openWelcome(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await expectNoHorizontalOverflow(page);
  await expectMinimumTargets(page.locator('.topbar button, .hero-actions button, .cast-link'));
  await testInfo.attach('welcome-360px.png', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });

  await page.locator('html').evaluate((root) => { root.style.fontSize = '32px'; });
  await expectNoHorizontalOverflow(page);
  await page.addStyleTag({ content: '* { letter-spacing: .12em !important; word-spacing: .16em !important; line-height: 1.5 !important; } p { margin-bottom: 2em !important; }' });
  await expectNoHorizontalOverflow(page);
  await expect(page.getByRole('button', { name: /Començar la història/ })).toBeVisible();
});

test('story supports 200/400 percent text scaling and spacing without horizontal overflow', async ({ page }) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  await page.setViewportSize({ width: 360, height: 800 });
  await expectNoHorizontalOverflow(page);

  for (const fontSize of [32, 64]) {
    await page.locator('html').evaluate((root, size) => { root.style.fontSize = `${size}px`; }, fontSize);
    await expectNoHorizontalOverflow(page);
    await expect(page.getByRole('textbox', { name: 'Escriu la teva proposta' })).toBeVisible();
    await expect(page.locator('.response-send')).toBeVisible();
  }
  await page.addStyleTag({ content: '* { letter-spacing: .12em !important; word-spacing: .16em !important; line-height: 1.5 !important; } p { margin-bottom: 2em !important; }' });
  await expectNoHorizontalOverflow(page);
  await page.locator('.dialogue-toggle').first().click();
  await expect(page.locator('.dialogue-expanded .dialogue-text')).toHaveCSS('max-height', 'none');
  await expectNoHorizontalOverflow(page);
});

test('forced colors preserve boundaries and root reduced motion removes animation', async ({ page }) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  await page.emulateMedia({ forcedColors: 'active' });

  const proposal = page.getByRole('textbox', { name: 'Escriu la teva proposta' });
  await proposal.focus();
  await expect(proposal).toHaveCSS('outline-style', 'solid');
  await expect(proposal).toHaveCSS('border-style', 'solid');
  await expect(page.locator('.language-switch button.active')).toHaveCSS('border-style', 'solid');
  await expectNoHorizontalOverflow(page);

  await page.locator('html').evaluate((root) => { root.dataset.motion = 'reduced'; });
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
  const microphone = page.locator('.response-mic');
  await expect(microphone).toHaveCount(1);
  await microphone.evaluate((element) => element.classList.add('listening'));
  await expect(microphone).toHaveCSS('animation-name', 'none');
  await page.locator('.response-send').hover();
  await expect(page.locator('.response-send')).toHaveCSS('transform', 'none');
});

test('CA and ES controls localize normal screens, story, and document metadata', async ({ page }) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  const topbar = page.locator('.topbar');
  await topbar.getByRole('button', { name: 'ES', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('La plaza es');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page).toHaveTitle('Inicio · Convivencia en juego');

  await page.getByRole('button', { name: /Comenzar la historia/ }).click();
  await expect(mainHeading(page)).toBeFocused();
  const situation = findSituation(catalog, 'placa')!;
  const card = page.locator('.situation-card').filter({ has: page.getByRole('heading', { name: situation.title.es, exact: true }) });
  await card.getByRole('button', { name: /Comenzar/ }).click();
  await expect(mainHeading(page)).toHaveText(flow.scenes[0].title.es);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page).toHaveTitle(`${flow.scenes[0].title.es} · Convivencia en juego`);

  await page.locator('.story-hud').getByRole('button', { name: 'CA', exact: true }).click();
  await expect(mainHeading(page)).toHaveText(flow.scenes[0].title.ca);
  await expect(mainHeading(page)).not.toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ca');
});

test('resuming a saved game focuses the active scene heading', async ({ page }) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  await page.reload();
  await page.getByRole('button', { name: 'Continuar partida' }).click();
  await expect(mainHeading(page)).toHaveText(flow.scenes[0].title.ca);
  await expect(mainHeading(page)).toBeFocused();
});

test('the full two-turn route works with keyboard and no audio', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.reject(new Error('Audio disabled for keyboard run'));
  });
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  const requests = await mockInterpretations(page, flow);
  const start = page.getByRole('button', { name: /Començar la història/ });
  await tabTo(start);
  await page.keyboard.press('Enter');
  await expect(mainHeading(page)).toBeFocused();

  const situation = findSituation(catalog, flow.situationId)!;
  const card = page.locator('article.situation-card').filter({
    has: page.getByRole('heading', { name: situation.title.ca, exact: true }),
  });
  await tabTo(card.getByRole('button', { name: /Començar/ }));
  await page.keyboard.press('Enter');

  for (const scene of flow.scenes) {
    await expect(mainHeading(page)).toHaveText(scene.title.ca);
    await expect(mainHeading(page)).toBeFocused();
    const proposal = page.getByRole('textbox', { name: 'Escriu la teva proposta' });
    await tabTo(proposal);
    await expect(proposal).toHaveCSS('outline-style', 'solid');
    await page.keyboard.type('Cerquem una solucio per compartir la placa');
    await tabTo(page.getByRole('button', { name: /Enviar proposta/ }));
    await page.keyboard.press('Enter');
    await expect(page.locator('.matched-confirm h2')).toBeFocused();
    await tabTo(page.getByRole('button', { name: /Confirmar decisió/ }));
    await page.keyboard.press('Enter');
    await expect(mainHeading(page)).toContainText('Què ha canviat');
    await tabTo(page.locator('.consequence-next button'));
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('.ending-page')).toBeVisible();
  await expect(mainHeading(page)).toBeFocused();
  expect(requests.map(({ sceneId }) => sceneId)).toEqual(flow.scenes.map(({ id }) => id));
});

test('reader and appearance changes preserve the current draft, request, proposal and turn', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  let releaseResponse!: () => void;
  const responseGate = new Promise<void>((resolve) => { releaseResponse = resolve; });
  const requests = await mockInterpretations(page, flow, async (route, request, actionId) => {
    await responseGate;
    await fulfillMatched(route, request.requestId, actionId);
  });
  await startPlaca(page, catalog, flow);
  const reader = page.getByRole('button', { name: 'Mode de lectura', exact: true });
  const proposal = page.getByRole('textbox', { name: 'Escriu la teva proposta' });
  const draft = 'Podem cercar una manera de compartir la plaça.';
  await proposal.fill(draft);
  await reader.click();
  await expect(reader).toBeFocused();
  await expect(reader).toHaveAttribute('aria-pressed', 'true');
  await expect(proposal).toHaveValue(draft);
  await expect(page.locator('.dialogue-toggle:visible')).toHaveCount(0);
  await expect(page.locator('.dialogue-text').first()).toHaveCSS('max-height', 'none');
  expect(requests).toHaveLength(0);
  await scanAccessibility(page, testInfo, 'reader-decision');

  await submitProposal(page, draft);
  await expect(proposal).toHaveAttribute('readonly', '');
  await reader.click();
  await expect(proposal).toHaveValue(draft);
  await page.getByRole('button', { name: 'Accessibilitat', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Accessibilitat' });
  await page.setViewportSize({ width: 360, height: 800 });
  const size = dialog.getByLabel('Mida del text');
  await size.focus();
  await size.selectOption('150');
  await expect(size).toBeFocused();
  const theme = dialog.getByLabel('Tema', { exact: true });
  await theme.focus();
  await theme.selectOption('sepia');
  await expectNoHorizontalOverflow(page);
  releaseResponse();
  await expect(page.locator('.matched-confirm h2')).toBeVisible();
  await expect(theme).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.matched-confirm h2')).toBeFocused();
  await reader.click();
  await expect(page.getByRole('button', { name: 'Confirmar decisió' })).toBeVisible();
  expect(requests).toHaveLength(1);
  await scanAccessibility(page, testInfo, 'reader-proposal-sepia');

  await confirmProposal(page);
  await expect(reader).toHaveAttribute('aria-pressed', 'true');
  await scanAccessibility(page, testInfo, 'reader-consequences-sepia');
  await continueToNextScene(page, flow.scenes[1]);
  await submitProposal(page);
  await confirmProposal(page);
  await page.getByRole('button', { name: /Descobrir el final/ }).click();
  await expect(reader).toHaveAttribute('aria-pressed', 'true');
  await scanAccessibility(page, testInfo, 'reader-ending-sepia');
});

test('corrupt preferences and denied preference storage fall back independently of the game', async ({ page }) => {
  await page.addInitScript(() => {
    const key = 'altres-ulls.accessibility.v1';
    localStorage.setItem(key, '{"schemaVersion":0,"theme":"bogus"}');
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('Blocked storage', 'SecurityError');
      return setItem.call(this, name, value);
    };
  });
  const catalog = await openWelcome(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'system');
  await startPlaca(page, catalog, placaFlow(catalog));
  await page.getByRole('button', { name: 'Accessibilitat', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Accessibilitat' });
  const theme = dialog.getByLabel('Tema', { exact: true });
  await theme.selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(dialog.getByText(/Els ajustos s’apliquen en aquesta pestanya/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Restaura els ajustos d’accessibilitat' }).click();
  await expect(theme).toHaveValue('system');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Continuar partida' })).toBeVisible();
});

test('settings survive reload, Spanish locale and a confirmed New Game', async ({ page }) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await startPlaca(page, catalog, flow);
  const draft = 'Text que vull conservar mentre decideixo.';
  await page.getByRole('textbox').fill(draft);
  await page.getByRole('button', { name: 'Mode de lectura', exact: true }).click();
  await page.getByRole('button', { name: 'Accessibilitat', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Accessibilitat' });
  await settings.getByLabel('Tema', { exact: true }).selectOption('high-contrast');
  await settings.getByRole('checkbox', { name: 'Guia de lectura' }).check();
  await page.keyboard.press('Escape');

  const paragraphs = page.locator('.dialogue-text p');
  await paragraphs.first().focus();
  await expect(paragraphs.first()).toHaveAttribute('data-guide-current', 'true');
  await paragraphs.nth(1).click();
  await expect(paragraphs.nth(1)).toHaveAttribute('data-guide-current', 'true');
  await expect(page.locator('[data-guide-current="true"]')).toHaveCount(1);

  const newGame = page.getByRole('button', { name: 'Començar una nova partida' });
  await newGame.click();
  const situation = findSituation(catalog, flow.situationId)!;
  const start = page.locator('.situation-card').filter({
    has: page.getByRole('heading', { name: situation.title.ca, exact: true }),
  }).getByRole('button', { name: /Començar/ });
  await start.click();
  const warning = page.getByRole('dialog', { name: 'Vols substituir la partida actual?' });
  await expect(warning.getByRole('button', { name: 'Conservar la partida actual' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(start).toBeFocused();

  await start.click();
  await warning.getByRole('button', { name: 'Tanca', exact: true }).click();
  await expect(warning).toBeHidden();
  await expect(start).toBeFocused();

  await start.click();
  await page.mouse.click(1, 1);
  await expect(warning).toBeHidden();
  await expect(start).toBeFocused();

  await start.click();
  await warning.getByRole('button', { name: 'Conservar la partida actual' }).press('Enter');
  await expect(warning).toBeHidden();
  await expect(page.getByRole('textbox')).toHaveValue(draft);
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeFocused();
  const currentRun = await page.evaluate(() => localStorage.getItem('altres-ulls.save'));

  await newGame.click();
  await start.click();
  await warning.getByRole('button', { name: 'Començar una nova partida' }).click();
  await expect(page.getByRole('textbox')).toHaveValue('');
  const replacementRun = await page.evaluate(() => localStorage.getItem('altres-ulls.save'));
  expect(replacementRun).not.toBe(currentRun);
  await page.locator('.story-hud').getByRole('button', { name: 'ES', exact: true }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await page.getByRole('button', { name: /Comenzar la historia/ }).click();
  await page.locator('.situation-card').filter({
    has: page.getByRole('heading', { name: situation.title.es, exact: true }),
  }).getByRole('button', { name: /Comenzar/ }).click();
  const spanishWarning = page.getByRole('dialog', { name: '¿Quieres sustituir la partida actual?' });
  await expect(spanishWarning.getByRole('button', { name: 'Cerrar', exact: true })).toBeVisible();
  await spanishWarning.getByRole('button', { name: 'Conservar la partida actual' }).click();
  await expect(spanishWarning).toBeHidden();
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Modo de lectura', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'high-contrast');
  await page.getByRole('button', { name: 'Accesibilidad', exact: true }).click();
  const spanishSettings = page.getByRole('dialog', { name: 'Accesibilidad' });
  await expect(spanishSettings.getByRole('checkbox', { name: 'Guía de lectura' })).toBeChecked();
  await expect(spanishSettings.getByLabel('Tamaño del texto')).toBeVisible();
});

test('story history displays confirmed catalog entries and returns focus to settings', async ({ page }, testInfo) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  const settingsButton = page.getByRole('button', { name: 'Accessibilitat', exact: true });
  const settings = page.getByRole('dialog', { name: 'Accessibilitat' });
  const historyButton = settings.getByRole('button', { name: 'Historial de la història' });
  const history = page.getByRole('dialog', { name: 'Historial de la història' });
  await submitProposal(page, 'Aquest text lliure no apareix a l’historial');
  await settingsButton.click();
  await historyButton.click();
  await expect(history.getByText('Encara no has confirmat cap decisió.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(historyButton).toBeFocused();
  await page.keyboard.press('Escape');
  await confirmProposal(page);

  await settingsButton.click();
  await historyButton.click();
  const action = catalog.actions.find((candidate) => candidate.id === flow.actionIds[0])!;
  await expect(history.getByText(flow.scenes[0].title.ca, { exact: true })).toBeVisible();
  await expect(history.getByText(action.label.ca, { exact: true })).toBeVisible();
  await expect(history.getByText(action.observation.ca, { exact: true })).toBeVisible();
  await expect(history.getByText(/Resposta determinista|Aquest text lliure/)).toHaveCount(0);
  await scanAccessibility(page, testInfo, 'confirmed-history');
  await page.mouse.click(1, 1);
  await expect(history).toBeHidden();
  await expect(settings).toBeVisible();
  await expect(historyButton).toBeFocused();
});

test('story controls and text pass axe in each theme with and without reader mode', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const catalog = await openWelcome(page);
  await startPlaca(page, catalog, placaFlow(catalog));
  const settings = page.getByRole('button', { name: 'Accessibilitat', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Accessibilitat' });
  const reader = page.getByRole('button', { name: 'Mode de lectura', exact: true });
  for (const theme of ['light', 'dark', 'sepia', 'high-contrast']) {
    await settings.click();
    await dialog.getByLabel('Tema', { exact: true }).selectOption(theme);
    await page.keyboard.press('Escape');
    await scanAccessibility(page, testInfo, `story-${theme}`);
    await reader.click();
    await scanAccessibility(page, testInfo, `story-reader-${theme}`);
    await reader.click();
  }
});

test('settings dismiss on a backdrop click and restore focus', async ({ page }) => {
  await openWelcome(page);
  const settings = page.getByRole('button', { name: 'Accessibilitat', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Accessibilitat' });
  await settings.click();
  await expect(dialog).toBeVisible();
  const bounds = (await dialog.boundingBox())!;
  const inside = { x: bounds.x + 3, y: bounds.y + 3 };
  await page.mouse.click(inside.x, inside.y);
  await expect(dialog).toBeVisible();
  await page.mouse.move(inside.x, inside.y);
  await page.mouse.down();
  await page.mouse.move(1, 1);
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await page.mouse.move(1, 1);
  await page.mouse.down();
  await page.mouse.move(inside.x, inside.y);
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await page.mouse.click(1, 1);
  await expect(dialog).toBeHidden();
  await expect(settings).toBeFocused();
  await settings.press('Enter');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(settings).toBeFocused();
});

test('narrow touchscreen dismisses settings, history and character profiles on outside taps', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 360, height: 800 } });
  try {
    const page = await context.newPage();
    const catalog = await openWelcome(page);
    await startPlaca(page, catalog, placaFlow(catalog));
    const controls = page.locator('.story-tools .accessibility-controls button');
    await expectMinimumTargets(controls);
    const settings = page.getByRole('dialog', { name: 'Accessibilitat' });
    const historyButton = settings.getByRole('button', { name: 'Historial de la història' });
    const history = page.getByRole('dialog', { name: 'Historial de la història' });
    await controls.first().tap();
    await expect(settings).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await historyButton.tap();
    await expect(history).toBeVisible();
    await page.touchscreen.tap(1, 1);
    await expect(history).toBeHidden();
    await expect(settings).toBeVisible();
    await expect(historyButton).toBeFocused();
    await page.touchscreen.tap(1, 1);
    await expect(settings).toBeHidden();
    await expect(controls.first()).toBeFocused();
    await controls.nth(1).tap();
    await expect(controls.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expectNoHorizontalOverflow(page);
    const laia = page.getByRole('button', { name: /^Laia\b/ }).first();
    const profile = page.getByRole('dialog', { name: 'Laia' });
    await laia.tap();
    await expect(profile).toBeVisible();
    await page.touchscreen.tap(1, 1);
    await expect(profile).toBeHidden();
    await expect(laia).toBeFocused();
  } finally {
    await context.close();
  }
});
