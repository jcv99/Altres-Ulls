import { expect, test, type Page } from '@playwright/test';
import { interfaceMessages } from '../../src/ui/i18n.ts';
import { verdictLabels } from '../../src/provisional-text.ts';
import type { InterpretRequest } from '../../src/contracts/interpret.ts';
import {
  mockInterpretations,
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
