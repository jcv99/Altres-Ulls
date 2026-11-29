import { expect, test } from '@playwright/test';
import { findSituation } from '../../src/content/catalog.ts';
import {
  confirmProposal,
  continueToNextScene,
  mockInterpretations,
  openWelcome,
  placaFlow,
  startPlaca,
  submitProposal,
} from './helpers.ts';

// Regressions for defects found in the accessibility audit:
//  1. the live character counter sat in the textarea's aria-describedby, so
//     every keystroke re-announced the field description;
//  2. decorative glyphs were exposed to screen readers;
//  3. essential labels were rendered below a readable size;
//  4. the place label was painted straight onto the illustration;
//  5. some interactive targets were smaller than the 24 CSS px WCAG 2.2
//     minimum, and the story "new game" control was collapsed below the
//     44 CSS px project target.

const readableText = `
  (() => {
    const visible = (element) => {
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      if (Number(style.opacity) === 0) return false;
      if (element.closest('[hidden]')) return false;
      if (element.classList.contains('sr-only')) return false;
      const rect = element.getBoundingClientRect();
      return rect.width > 2 && rect.height > 2;
    };
    const small = [];
    for (const element of document.querySelectorAll('body *')) {
      if (!visible(element)) continue;
      const own = [...element.childNodes]
        .some((node) => node.nodeType === 3 && node.textContent.trim().length > 0);
      if (!own) continue;
      const size = parseFloat(getComputedStyle(element).fontSize);
      if (size < 12) {
        small.push({ size, text: element.textContent.trim().slice(0, 40), tag: element.tagName.toLowerCase() });
      }
    }
    return small;
  })()
`;

const luminance = (rgb: number[]): number => {
  const channel = (value: number): number => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
};

const contrast = (a: number[], b: number[]): number => {
  const l1 = luminance(a);
  const l2 = luminance(b);
  const [high, low] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (high + 0.05) / (low + 0.05);
};

const parseRgb = (value: string): number[] => (value.match(/[\d.]+/g) ?? []).map(Number);

test('the story and proposal controls are visible together at 1920 × 1080', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);

  const expectStoryAndProposalInView = async () => {
    for (const selector of ['.story-heading', '.dock-dialogues', '.story-response']) {
      const bounds = await page.locator(selector).boundingBox();
      expect(bounds, selector).not.toBeNull();
      expect(bounds!.y, selector).toBeGreaterThanOrEqual(0);
      expect(bounds!.y + bounds!.height, selector).toBeLessThanOrEqual(page.viewportSize()!.height);
    }
    const dock = await page.locator('.dialogue-dock').boundingBox();
    expect(dock).not.toBeNull();
    const bottomGap = page.viewportSize()!.height - (dock!.y + dock!.height);
    expect(bottomGap).toBeGreaterThanOrEqual(3);
    expect(bottomGap).toBeLessThanOrEqual(8);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  };

  await expectStoryAndProposalInView();
  await testInfo.attach('story-1920x1080.png', { body: await page.screenshot(), contentType: 'image/png' });
  await submitProposal(page);
  await confirmProposal(page);
  await continueToNextScene(page, flow.scenes[1]);
  await expectStoryAndProposalInView();

  const dialogues = page.locator('.dock-dialogues');
  await dialogues.focus();
  await page.keyboard.press('End');
  await expect.poll(() => dialogues.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await expectStoryAndProposalInView();

  // Browser chrome can leave less vertical room on a 1080p monitor.
  await page.setViewportSize({ width: 1920, height: 949 });
  await expectStoryAndProposalInView();
});

test('the consequences are actionable without page scrolling on a laptop', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  await submitProposal(page);
  await confirmProposal(page);

  const heading = page.getByRole('heading', { level: 1 });
  const continueButton = page.getByRole('button', { name: 'Veure què passa demà' });
  await expect(heading).toHaveAccessibleName('Què ha canviat per a cadascú?');
  await expect(continueButton).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  await page.setViewportSize({ width: 320, height: 720 });
  const mobileLayout = await page.locator('.consequence-page').evaluate((main) => ({
    scrollWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
    reactionsBottom: main.querySelector('.reaction-section')!.getBoundingClientRect().bottom,
    continueTop: main.querySelector('.consequence-next')!.getBoundingClientRect().top,
    continueBottom: main.querySelector('.consequence-next')!.getBoundingClientRect().bottom,
    artworkTop: main.querySelector('.consequence-art')!.getBoundingClientRect().top,
  }));
  expect(mobileLayout.scrollWidth).toBeLessThanOrEqual(mobileLayout.viewportWidth);
  expect(mobileLayout.reactionsBottom).toBeLessThanOrEqual(mobileLayout.continueTop);
  expect(mobileLayout.continueBottom).toBeLessThanOrEqual(mobileLayout.artworkTop);
});

test('the proposal field does not re-announce the character counter', async ({ page }) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);

  const proposal = page.getByRole('textbox', { name: /Escriu la teva proposta/ });
  await expect(proposal).toBeVisible();
  const describedBy = await proposal.getAttribute('aria-describedby');
  expect(describedBy).not.toContain('proposal-meta');
  expect(describedBy).toContain('proposal-instructions');
  await expect(page.locator('#proposal-meta')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.getByRole('textbox', { name: /fins a 280 caràcters/ })).toHaveCount(1);
});

test('decorative glyphs stay out of the accessibility tree', async ({ page }) => {
  await openWelcome(page);
  for (const selector of ['.art-sparkle', '.cast-icon', '.caption-number', '.brand-mark']) {
    await expect(page.locator(selector).first()).toHaveAttribute('aria-hidden', 'true');
  }

  await page.locator('.cast-link').click();
  await expect(page.locator('.character-index')).toHaveCount(0);
  const expand = page.locator('.card-expand-button').first();
  const arrow = expand.getByText('↗', { exact: true });
  await expect(arrow).toBeVisible();
  await expect(arrow).toHaveAttribute('aria-hidden', 'true');
  await expect(expand).toHaveAccessibleName('Obre per conèixer-la millor · Laia');
});

test('no essential label is rendered below a readable size', async ({ page }) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);

  expect(await page.evaluate(readableText), 'welcome').toEqual([]);
  await page.locator('.cast-link').click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Abans de començar');
  expect(await page.evaluate(readableText), 'characters').toEqual([]);

  await page.goto('/');
  await page.waitForSelector('h1');
  await page.getByRole('button', { name: /Començar la història/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('On vols');
  expect(await page.evaluate(readableText), 'situations').toEqual([]);

  await page.goto('/');
  await page.waitForSelector('h1');
  await startPlaca(page, catalog, flow);
  expect(await page.evaluate(readableText), 'story').toEqual([]);
  await submitProposal(page);
  await page.getByRole('button', { name: /Confirmar decisió/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Què ha canviat');
  expect(await page.evaluate(readableText), 'consequences').toEqual([]);
});

test('the place label sits on an opaque surface with readable contrast', async ({ page }) => {
  await openWelcome(page);
  const stamp = page.locator('.art-stamp');
  await expect(stamp).toBeVisible();

  const styles = await stamp.evaluate((element) => {
    const style = getComputedStyle(element);
    const label = element.querySelector('span');
    const labelStyle = label ? getComputedStyle(label) : style;
    return {
      background: style.backgroundColor,
      color: labelStyle.color,
      fontSize: parseFloat(labelStyle.fontSize),
      radius: style.borderRadius,
    };
  });
  const background = parseRgb(styles.background);
  expect(background[3] ?? 1, 'place label background must be opaque').toBe(1);
  expect(styles.fontSize, 'place label text size').toBeGreaterThanOrEqual(12);
  expect(contrast(parseRgb(styles.color).slice(0, 3), background.slice(0, 3))).toBeGreaterThanOrEqual(4.5);
});

test('settings checkboxes and the story new-game control meet the target size', async ({ page }) => {
  await openWelcome(page);
  await page.getByRole('button', { name: /Accessibilitat|Accesibilidad/ }).first().click();
  await expect(page.locator('dialog.accessibility-settings[open]')).toBeVisible();

  const checkboxes = page.locator('.accessibility-check input');
  const count = await checkboxes.count();
  expect(count).toBeGreaterThan(0);
  for (let index = 0; index < count; index++) {
    const box = await checkboxes.nth(index).boundingBox();
    expect(box!.width, `checkbox ${index} width`).toBeGreaterThanOrEqual(24);
    expect(box!.height, `checkbox ${index} height`).toBeGreaterThanOrEqual(24);
  }

  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  await page.setViewportSize({ width: 360, height: 800 });
  const newGame = page.getByRole('button', { name: /Començar una nova partida/ });
  const box = await newGame.boundingBox();
  expect(box!.width, 'new game width').toBeGreaterThanOrEqual(44);
  expect(box!.height, 'new game height').toBeGreaterThanOrEqual(44);
});

test('the clarification fallback options stay readable and reachable', async ({ page }) => {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  const requests = await mockInterpretations(page, flow, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ requestId: route.request().postDataJSON().requestId, status: 'clarify' }),
    });
  });
  await startPlaca(page, catalog, flow);

  for (let attempt = 1; attempt <= 4; attempt++) {
    await submitProposal(page, `Intent ambigu ${attempt}`);
    await expect.poll(() => requests.length).toBe(attempt);
    await expect(page.locator('form.story-response')).toHaveAttribute('aria-busy', 'false');
  }

  const options = page.locator('section.scene-options');
  await expect(options).toBeVisible();
  expect(await page.evaluate(readableText), 'clarification options').toEqual([]);
  for (const option of await options.getByRole('button').all()) {
    const box = await option.boundingBox();
    expect(box!.width, 'option width').toBeGreaterThanOrEqual(44);
    expect(box!.height, 'option height').toBeGreaterThanOrEqual(44);
  }
});

test('reader mode keeps the place label when the illustration is hidden', async ({ page }) => {
  await openWelcome(page);
  await page.getByRole('button', { name: /Mode de lectura|Modo de lectura/ }).first().click();
  await expect(page.locator('html')).toHaveAttribute('data-reader', 'true');
  await expect(page.locator('.art-stamp')).toBeVisible();
  await expect(page.locator('.hero-art > img')).toBeHidden();
});
