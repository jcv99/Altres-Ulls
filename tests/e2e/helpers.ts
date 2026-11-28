import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type Route, type TestInfo } from '@playwright/test';
import {
  catalogSchema,
  findSituation,
  situationScenes,
  type Catalog,
  type SceneDef,
} from '../../src/content/catalog.ts';
import { interpretRequestSchema, type InterpretRequest } from '../../src/contracts/interpret.ts';

export type PlacaFlow = {
  situationId: 'placa';
  scenes: SceneDef[];
  actionIds: string[];
};

export async function openWelcome(page: Page): Promise<Catalog> {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('La plaça és');
  await expect(page.getByRole('button', { name: /Començar la història/ })).toBeEnabled();
  const response = await page.request.get('/api/catalog');
  expect(response.ok()).toBe(true);
  return catalogSchema.parse(await response.json());
}

export function placaFlow(catalog: Catalog): PlacaFlow {
  const situation = findSituation(catalog, 'placa');
  expect(situation).toBeDefined();
  const scenes = situationScenes(catalog, situation!.id);
  const actionIds = scenes.map((scene) => {
    const action = catalog.actions.find((candidate) => candidate.sceneIds.includes(scene.id));
    expect(action, `Expected an action for ${scene.id}`).toBeDefined();
    return action!.id;
  });
  return { situationId: 'placa', scenes, actionIds };
}

export async function mockInterpretations(
  page: Page,
  flow: Pick<PlacaFlow, 'scenes' | 'actionIds'>,
  respond?: (route: Route, request: InterpretRequest, actionId: string) => Promise<void>,
): Promise<InterpretRequest[]> {
  const requests: InterpretRequest[] = [];
  await page.route('**/api/interpret', async (route) => {
    const request = interpretRequestSchema.parse(route.request().postDataJSON());
    requests.push(request);
    const sceneIndex = flow.scenes.findIndex((scene) => scene.id === request.sceneId);
    expect(sceneIndex, `Unexpected interpretation scene ${request.sceneId}`).toBeGreaterThanOrEqual(0);
    const actionId = flow.actionIds[sceneIndex];

    if (respond) {
      await respond(route, request, actionId);
      return;
    }
    if (request.text === 'clarify') {
      await fulfillInterpretation(route, { requestId: request.requestId, status: 'clarify' });
      return;
    }
    if (request.text === 'retry') {
      await route.fulfill({
        status: 429,
        headers: { 'Retry-After': '1' },
        contentType: 'application/json',
        body: JSON.stringify({ code: 'RATE_LIMITED' }),
      });
      return;
    }
    if (request.text === 'failure') {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'AI_UNAVAILABLE' }),
      });
      return;
    }
    await fulfillMatched(route, request.requestId, actionId);
  });
  return requests;
}

export async function fulfillMatched(route: Route, requestId: string, actionId: string): Promise<void> {
  await fulfillInterpretation(route, {
    requestId,
    status: 'matched',
    actionId,
    reason: 'Resposta determinista de la prova de navegador.',
  });
}

async function fulfillInterpretation(route: Route, body: object): Promise<void> {
  await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
}

export async function openSituations(page: Page): Promise<void> {
  await page.getByRole('button', { name: /Començar la història/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('On vols');
}

export async function startPlaca(page: Page, catalog: Catalog, flow: PlacaFlow): Promise<void> {
  await openSituations(page);
  const situation = findSituation(catalog, flow.situationId)!;
  const card = page.locator('.situation-card').filter({
    has: page.getByRole('heading', { name: situation.title.ca, exact: true }),
  });
  await expect(card).toHaveCount(1);
  await card.getByRole('button', { name: /Començar/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: flow.scenes[0].title.ca })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Escriu la teva proposta' })).toBeVisible();
}

export async function submitProposal(page: Page, text = 'Proposta determinista'): Promise<void> {
  const form = page.locator('form.story-response');
  await form.getByRole('textbox').fill(text);
  await form.locator('button[type="submit"]').click();
}

export async function confirmProposal(page: Page): Promise<void> {
  await page.getByRole('button', { name: /Confirmar decisió/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Què ha canviat');
}

export async function continueToNextScene(page: Page, scene: SceneDef): Promise<void> {
  await page.locator('.consequence-next button').click();
  await expect(page.getByRole('heading', { level: 1, name: scene.title.ca })).toBeVisible();
}

export async function scanAccessibility(page: Page, testInfo: TestInfo, state: string) {
  const results = await new AxeBuilder({ page }).analyze();
  await testInfo.attach(`${state}.axe.json`, {
    contentType: 'application/json',
    body: JSON.stringify(results, null, 2),
  });
  const summary = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.length,
    targets: violation.nodes.map((node) => node.target),
  }));
  console.info(`[axe baseline] ${state}: ${JSON.stringify(summary)}`);
  const releaseViolations = results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.length }));
  expect(releaseViolations, `${state} must have no serious or critical axe violations`).toEqual([]);
  return results;
}

export async function recordObservation(testInfo: TestInfo, name: string, value: unknown): Promise<void> {
  await testInfo.attach(`${name}.json`, {
    contentType: 'application/json',
    body: JSON.stringify(value, null, 2),
  });
  console.info(`[a11y observation] ${name}: ${JSON.stringify(value)}`);
}
