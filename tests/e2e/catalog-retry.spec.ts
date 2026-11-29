import { expect, test } from '@playwright/test';

for (const keepSettingsOpen of [false, true]) {
  const focusTarget = keepSettingsOpen ? 'the settings dialog' : 'the situations heading';
  test(`a failed situations list can be retried from the keyboard and preserves focus in ${focusTarget}`, async ({ page }) => {
    let releaseRepeatFailure!: () => void;
    let releaseRecovery!: () => void;
    const repeatFailure = new Promise<void>((resolve) => { releaseRepeatFailure = resolve; });
    const recovery = new Promise<void>((resolve) => { releaseRecovery = resolve; });
    let requests = 0;
    await page.route('**/api/catalog', async (route) => {
      const attempt = ++requests;
      if (attempt === 3) await repeatFailure;
      if (attempt === 4) await recovery;
      if (attempt < 4) await route.fulfill({ status: 503, json: { code: 'CATALOG_UNAVAILABLE' } });
      else await route.continue();
    });

    await page.goto('/');
    const start = page.getByRole('button', { name: /Començar la història/ });
    await expect(start).toBeEnabled();
    await start.press('Enter');
    const retry = page.getByRole('button', { name: 'Torna a carregar les situacions' });
    await expect(retry).toBeEnabled();
    expect(requests).toBe(2);

    await retry.press('Enter');
    await expect(retry).toBeFocused();
    await expect(retry).toBeDisabled();
    await retry.press('Enter');
    await expect.poll(() => requests).toBe(3);
    releaseRepeatFailure();
    await expect(retry).toBeEnabled();
    await expect(retry).toBeFocused();
    await expect(page.locator('main .form-error')).toContainText('No s’ha pogut carregar el contingut');

    await page.getByRole('button', { name: 'ES', exact: true }).click();
    await expect(page.locator('main .form-error')).toContainText('No se ha podido cargar el contenido');
    const spanishRetry = page.getByRole('button', { name: 'Volver a cargar las situaciones' });
    await spanishRetry.press('Space');
    await expect(spanishRetry).toBeDisabled();
    const settings = page.getByRole('button', { name: 'Accesibilidad', exact: true });
    const theme = page.getByRole('dialog').getByLabel('Tema', { exact: true });
    if (keepSettingsOpen) {
      await settings.click();
      await theme.focus();
    }
    releaseRecovery();
    const firstSituation = page.locator('.situation-start').first();
    await expect(firstSituation).toHaveCount(1);
    await expect(spanishRetry).toHaveCount(0);
    expect(requests).toBe(4);
    if (keepSettingsOpen) {
      await expect(theme).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(settings).toBeFocused();
    } else {
      await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(firstSituation).toBeFocused();
    }
  });
}
