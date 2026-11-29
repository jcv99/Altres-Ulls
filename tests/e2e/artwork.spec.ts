import { expect, test } from '@playwright/test';
import {
  accessibilityStorageKey,
  defaultAccessibilityPreferences,
} from '../../src/ui/accessibility/preferences.ts';
import {
  confirmProposal,
  continueToNextScene,
  mockInterpretations,
  openWelcome,
  placaFlow,
  startPlaca,
  submitProposal,
} from './helpers.ts';

const hiddenPreferences = [
  { name: 'reader mode', values: { readerMode: true } },
  { name: 'hidden decorative images', values: { decorativeImages: 'hidden' as const } },
];

for (const { name, values } of hiddenPreferences) {
  test(`saved ${name} defers artwork and restores it without interrupting the game`, async ({ page }) => {
    await page.addInitScript(({ key, preferences }) => {
      window.localStorage.setItem(key, JSON.stringify(preferences));
    }, { key: accessibilityStorageKey, preferences: { ...defaultAccessibilityPreferences, ...values } });

    // Route real image requests so a previously loaded image cannot hide a fetch from this test.
    const requests: string[] = [];
    await page.route('**/art/**', async (route) => {
      requests.push(new URL(route.request().url()).pathname);
      await route.continue();
    });

    const catalog = await openWelcome(page);
    const flow = placaFlow(catalog);
    await mockInterpretations(page, flow);
    await expect(page.getByText('Sant Joan', { exact: true })).toBeVisible();
    expect(requests).toEqual([]);
    await expect(page.locator('.hero-art img')).toHaveCount(0);

    await page.getByRole('button', { name: /Coneix els protagonistes/ }).click();
    await page.getByRole('button', { name: 'Obre la fitxa de Laia' }).click();
    const character = page.getByRole('dialog', { name: 'Laia' });
    await expect(character.getByRole('heading', { name: 'Laia' })).toBeVisible();
    await expect(character.locator('img')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('.character-art img')).toHaveCount(0);
    await page.getByRole('button', { name: /Inici/ }).click();

    await startPlaca(page, catalog, flow);
    const draft = 'Podem deixar un pas més ample a la plaça.';
    const proposal = page.getByRole('textbox', { name: 'Escriu la teva proposta' });
    await proposal.fill(draft);
    await expect(page.locator('.story-progress')).toContainText('SANT JOAN');
    await expect(page.locator('.dialogue-text').first()).toBeVisible();
    await expect(page.locator('.story-stage img')).toHaveCount(0);
    expect(requests).toEqual([]);

    const reader = page.getByRole('button', { name: 'Mode de lectura', exact: true });
    const settings = page.getByRole('button', { name: 'Accessibilitat', exact: true });
    const hideImages = page.getByRole('checkbox', { name: 'Amaga les imatges decoratives' });
    const toggleArtwork = async () => {
      if (values.readerMode) {
        await reader.press('Space');
        await expect(reader).toBeFocused();
      } else {
        await settings.click();
        await hideImages.press('Space');
        await expect(hideImages).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(settings).toBeFocused();
      }
    };

    await toggleArtwork();
    await expect(proposal).toHaveValue(draft);
    const backdrop = page.locator('.story-backdrop');
    await expect(backdrop).toBeVisible();
    await expect.poll(() => page.locator('.story-stage img').evaluateAll((images) =>
      images.length > 1 && images.every((image) => (image as HTMLImageElement).naturalWidth > 0),
    )).toBe(true);
    expect(requests).toEqual(expect.arrayContaining([
      '/art/backgrounds/placa.webp',
      '/art/characters/laia-avatar.webp',
    ]));

    await toggleArtwork();
    await expect(page.locator('.story-stage img')).toHaveCount(0);
    const fetchedArtwork = [...requests];
    for (const [index] of flow.scenes.entries()) {
      await submitProposal(page, draft);
      await confirmProposal(page);
      await expect(page.locator('.reaction-card').first()).toBeVisible();
      await expect(page.locator('.consequence-page img')).toHaveCount(0);
      const nextScene = flow.scenes[index + 1];
      if (nextScene) await continueToNextScene(page, nextScene);
      else await page.locator('.consequence-next button').click();
    }
    await expect(page.locator('.ending-page h1')).toBeVisible();
    await expect(page.locator('.ending-page img')).toHaveCount(0);
    expect(requests).toEqual(fetchedArtwork);
  });
}
