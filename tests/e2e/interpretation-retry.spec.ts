import { expect, test, type Page } from '@playwright/test';
import { findAction, findSituation, situationScenes } from '../../src/content/catalog.ts';
import { interfaceMessages } from '../../src/ui/i18n.ts';
import { verdictLabels } from '../../src/provisional-text.ts';
import type { InterpretRequest } from '../../src/contracts/interpret.ts';
import {
  confirmProposal,
  continueToNextScene,
  fulfillMatched,
  mockInterpretations,
  openSituations,
  openWelcome,
  placaFlow,
  startPlaca,
  submitProposal,
} from './helpers.ts';

async function submitAndWait(
  page: Page,
  requests: InterpretRequest[],
  text: string,
): Promise<void> {
  const expectedRequests = requests.length + 1;
  await submitProposal(page, text);
  await expect.poll(() => requests.length).toBe(expectedRequests);
  await expect(page.locator('form.story-response')).toHaveAttribute('aria-busy', 'false');
}

test('four clarifications enable lenient mode and neutral preset options', async ({ page }) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  const requests = await mockInterpretations(page, flow, async (route, request) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ requestId: request.requestId, status: 'clarify' }),
    });
  });
  await startPlaca(page, catalog, flow);

  for (let attempt = 1; attempt <= 4; attempt++) {
    await submitAndWait(page, requests, `Intent ambigu ${attempt}`);
  }

  expect(requests.slice(0, 3).map(({ mode }) => mode)).toEqual(['strict', 'strict', 'strict']);
  expect(requests[3]?.mode).toBe('lenient');

  const options = page.locator('section.scene-options');
  await expect(page.getByRole('heading', {
    name: interfaceMessages.ca.story.optionsHeading,
  })).toBeVisible();
  await expect(options).toBeVisible();
  for (const labels of Object.values(verdictLabels)) {
    await expect(options).not.toContainText(labels.ca);
    await expect(options).not.toContainText(labels.es);
  }

  await options.getByRole('button').first().click();
  const confirmation = page.locator('.matched-confirm');
  await expect(confirmation).toBeVisible();
  for (const labels of Object.values(verdictLabels)) {
    await expect(confirmation).not.toContainText(labels.ca);
    await expect(confirmation).not.toContainText(labels.es);
  }

  await confirmation.getByRole('button', { name: /Confirmar decisió/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Què ha canviat');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('altres-ulls.save') ?? 'null'));
  expect(saved.save.decisions.at(-1)?.origin).toBe('preset');
});

test('a 503 does not alter the clarification streak', async ({ page }) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  let call = 0;
  const requests = await mockInterpretations(page, flow, async (route, request) => {
    call++;
    if (call === 3) {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'AI_UNAVAILABLE', requestId: request.requestId }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ requestId: request.requestId, status: 'clarify' }),
    });
  });
  await startPlaca(page, catalog, flow);

  await submitAndWait(page, requests, 'Primer aclariment');
  await submitAndWait(page, requests, 'Segon aclariment');
  await submitAndWait(page, requests, 'Error temporal');
  await submitAndWait(page, requests, 'Tercer aclariment');
  await submitAndWait(page, requests, 'Intent obert');

  expect(requests.map(({ mode }) => mode)).toEqual([
    'strict',
    'strict',
    'strict',
    'strict',
    'lenient',
  ]);
});

test('blocked library matches count toward legal fallback options', async ({ page }) => {
  const catalog = await openWelcome(page);
  const library = findSituation(catalog, 'biblioteca')!;
  const scenes = situationScenes(catalog, library.id);
  const sharedAction = findAction(catalog, 'bib_sala_per_usos')!;
  const rivalAction = findAction(catalog, 'bib_signatures_estudiants')!;
  const legalAction = findAction(catalog, 'bib_joan_escoltat')!;
  const requests = await mockInterpretations(page, {
    scenes,
    actionIds: scenes.map(() => sharedAction.id),
  }, async (route, request, actionId) => {
    const matchedId = request.text === 'Acció incompatible' ? rivalAction.id
      : request.text === 'Acció disponible' ? legalAction.id
      : actionId;
    await fulfillMatched(route, request.requestId, matchedId);
  });
  await openSituations(page);
  const libraryCard = page.locator('article.situation-card').filter({
    has: page.getByRole('heading', { name: library.title.ca, exact: true }),
  });
  await libraryCard.getByRole('button', { name: /Començar/ }).click();
  await submitProposal(page, 'Decisió inicial');
  await confirmProposal(page);

  const headerLocation = page.locator('header .header-location');
  await expect(headerLocation).toContainText(library.place.ca);
  await page.getByRole('button', { name: 'ES', exact: true }).click();
  await expect(headerLocation).toContainText(library.place.es);
  await page.getByRole('button', { name: 'CA', exact: true }).click();
  await expect(headerLocation).toContainText(library.place.ca);
  await continueToNextScene(page, scenes[1]);

  const copy = interfaceMessages.ca;
  const confirmation = page.locator('.matched-confirm');
  const announcer = page.locator('#a11y-announcer-polite');
  const options = page.locator('section.scene-options');
  const writeElse = confirmation.getByRole('button', { name: copy.matched.writeElse });
  const blockedAttempts = [
    ['Acció repetida', copy.matched.repeated],
    ['Acció incompatible', copy.matched.blocked(sharedAction.label.ca)],
    ['Acció repetida', copy.matched.repeated],
    ['Acció incompatible', copy.matched.blocked(sharedAction.label.ca)],
  ];

  for (const [attempt, [proposal, reason]] of blockedAttempts.entries()) {
    await submitProposal(page, proposal);
    await expect(confirmation.getByRole('heading')).toBeFocused();
    await expect(confirmation).toContainText(reason);
    await expect(confirmation.getByRole('button')).toHaveCount(1);
    await expect(announcer).toHaveText(reason);
    await expect(options).toBeHidden();
    await writeElse.click();
    await expect(page.getByRole('textbox')).toBeFocused();
    if (attempt < 3) await expect(options).toBeHidden();
  }

  expect(requests.slice(1).map(({ mode }) => mode)).toEqual(['strict', 'strict', 'strict', 'lenient']);
  await expect(announcer).toHaveText(copy.story.optionsIntro);
  const expectedLabels = ['bib_joan_escoltat', 'bib_avis_sense_joan', 'bib_cafe', 'bib_passar']
    .map((id) => findAction(catalog, id)!.label.ca)
    .sort((left, right) => left.localeCompare(right, 'ca'));
  await expect(options.getByRole('button')).toHaveText(expectedLabels);

  await submitProposal(page, 'Acció disponible');
  await expect(confirmation.getByRole('button', { name: /Confirmar decisió/ })).toBeVisible();
  await expect(announcer).toHaveText(copy.announcements.matched);
  await writeElse.click();
  await expect(options).toBeHidden();

  await submitProposal(page, 'Acció repetida');
  await expect(confirmation).toContainText(copy.matched.repeated);
  expect(requests.at(-1)?.mode).toBe('strict');
});
