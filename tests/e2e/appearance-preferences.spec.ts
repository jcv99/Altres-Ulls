import { expect, test, type Locator, type Page } from '@playwright/test';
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

async function openHelp(page: Page) {
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  const requests = await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  const form = page.locator('form.story-response');
  const help = form.getByRole('button', { name: 'Ajuda', exact: true });
  const draft = 'Podem compartir la plaça.';
  const proposal = form.getByRole('textbox');
  await proposal.fill(draft);
  await help.press('Enter');
  const panel = page.getByRole('region', { name: 'Opcions d’aquesta escena' });
  await expect(panel.getByRole('heading')).toBeFocused();
  return { draft, help, panel, proposal, requests };
}

async function openSettings(page: Page) {
  const opener = page.getByRole('button', { name: 'Accessibilitat', exact: true });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Accessibilitat' });
  await expect(dialog).toBeVisible();
  return { dialog, opener };
}

function css(locator: Locator, property: string) {
  return locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);
}

function typography(locator: Locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      size: parseFloat(style.fontSize),
      lineHeight: parseFloat(style.lineHeight) / parseFloat(style.fontSize),
      letters: parseFloat(style.letterSpacing) || 0,
      words: parseFloat(style.wordSpacing) || 0,
    };
  });
}

async function expectToken(locator: Locator, property: string, variable: string) {
  const expected = await locator.page().evaluate(({ name, token }) => {
    const probe = document.createElement('span');
    probe.style.setProperty(name, `var(${token})`);
    document.body.append(probe);
    const value = getComputedStyle(probe).getPropertyValue(name);
    probe.remove();
    return value;
  }, { name: property, token: variable });
  await expect.soft(locator).toHaveCSS(property, expected);
}

function expectFontScale(before: number, after: number, ratio = 2) {
  expect.soft(after).toBeCloseTo(before * ratio, 0);
}

test('open scene help follows the active theme and keeps its options keyboard reachable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  const { draft, help, panel, proposal, requests } = await openHelp(page);
  const title = panel.getByRole('heading');
  const intro = panel.getByRole('paragraph');
  const option = panel.getByRole('button').first();
  const targets: [string, Locator, string][] = [
    ['panel surface', panel, 'background-color'],
    ['panel border', panel, 'border-top-color'],
    ['heading text', title, 'color'],
    ['intro text', intro, 'color'],
    ['option surface', option, 'background-color'],
    ['option border', option, 'border-top-color'],
    ['option text', option, 'color'],
  ];

  for (const value of ['dark', 'sepia', 'high-contrast']) {
    const before = await Promise.all(targets.map(([, target, property]) => css(target, property)));
    const { dialog, opener } = await openSettings(page);
    await dialog.getByLabel('Tema', { exact: true }).selectOption(value);
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
    await expect(help).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeVisible();
    await expect(proposal).toHaveValue(draft);
    for (const [index, [label, target, property]] of targets.entries()) {
      expect.soft(await css(target, property), `${value} changes ${label}`).not.toBe(before[index]);
    }
  }

  await expect.soft(panel).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect.soft(title).toHaveCSS('color', 'rgb(255, 255, 255)');
  const restingBorder = await css(option, 'border-top-color');
  await option.hover();
  await expect.soft(option).not.toHaveCSS('border-top-color', restingBorder);
  await page.mouse.move(0, 0);

  await help.press('Enter');
  await expect(title).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(option).toBeFocused();
  await expect(option).toHaveCSS('outline-style', 'solid');
  await expect(option).toHaveCSS('outline-color', 'rgb(255, 255, 0)');
  expect(requests).toHaveLength(0);
});

test('scene help text and controls respect resizing and spacing at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { help, panel, proposal, draft } = await openHelp(page);
  const targets = [panel.getByRole('heading'), panel.getByRole('paragraph'), panel.getByRole('button').first(), help, proposal];
  const before = await Promise.all(targets.map(typography));

  const { dialog, opener } = await openSettings(page);
  await dialog.getByLabel('Mida del text').selectOption('200');
  await dialog.getByLabel('Interlineat').selectOption('large');
  await dialog.getByLabel('Espai entre lletres').selectOption('wider');
  await dialog.getByLabel('Espai entre paraules').selectOption('wide');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect(panel).toBeVisible();
  await expect(proposal).toHaveValue(draft);

  const labels = ['options heading', 'options explanation', 'option button', 'help button', 'proposal input'];
  const after = await Promise.all(targets.map(typography));
  for (const [index, style] of after.entries()) {
    expect.soft(style.size, `${labels[index]} scales at 200%`).toBeCloseTo(before[index].size * 2, 0);
    expect.soft(style.lineHeight, `${labels[index]} uses the chosen line spacing`).toBeCloseTo(2, 1);
    expect.soft(style.letters / style.size, `${labels[index]} uses the chosen letter spacing`).toBeCloseTo(0.12, 2);
    expect.soft(style.words / style.size, `${labels[index]} uses the chosen word spacing`).toBeCloseTo(0.16, 2);
  }

  const { scroll, viewport } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(scroll).toBeLessThanOrEqual(viewport);
  await help.press('Enter');
  await expect(panel.getByRole('heading')).toBeInViewport();
  await page.keyboard.press('Tab');
  const option = panel.getByRole('button').first();
  await expect(option).toBeFocused();
  await expect(option).toBeInViewport();
});

test('live appearance changes apply to confirmation and persist into consequences', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  const { panel, requests } = await openHelp(page);
  await page.keyboard.press('Tab');
  await expect(panel.getByRole('button').first()).toBeFocused();
  await page.keyboard.press('Enter');
  const confirmation = page.locator('.matched-confirm');
  const heading = confirmation.getByRole('heading');
  await expect(heading).toBeFocused();
  const observation = confirmation.locator('small').first();
  const confirm = confirmation.getByRole('button', { name: 'Confirmar decisió' });
  const initialObservation = await typography(observation);
  const initialButton = await typography(confirm);
  const initialBorder = await css(confirmation, 'border-inline-start-color');

  const { dialog, opener } = await openSettings(page);
  await dialog.getByLabel('Tema', { exact: true }).selectOption('high-contrast');
  await dialog.getByLabel('Mida del text').selectOption('150');
  await dialog.getByLabel('Espai entre lletres').selectOption('wider');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect(confirmation).toBeVisible();
  await expect.soft(confirmation).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect.soft(confirmation).not.toHaveCSS('border-inline-start-color', initialBorder);
  await expect.soft(heading).toHaveCSS('color', 'rgb(255, 255, 255)');

  const styledObservation = await typography(observation);
  const styledButton = await typography(confirm);
  expect.soft(styledObservation.size).toBeCloseTo(initialObservation.size * 1.5, 0);
  expect.soft(styledObservation.letters / styledObservation.size).toBeCloseTo(0.12, 2);
  expect.soft(styledButton.size).toBeCloseTo(initialButton.size * 1.5, 0);
  expect.soft(styledButton.letters / styledButton.size).toBeCloseTo(0.12, 2);
  await confirm.press('Enter');

  const consequence = page.getByRole('main');
  await expect(consequence.getByRole('heading', { level: 1 })).toBeFocused();
  const reaction = consequence.getByRole('article').first();
  await expect.soft(reaction).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect.soft(reaction).toHaveCSS('border-top-color', 'rgb(255, 255, 255)');
  const reactionText = reaction.getByRole('paragraph');
  await expect.soft(reactionText).toHaveCSS('color', 'rgb(255, 255, 255)');
  const styledReaction = await typography(reactionText);
  expect.soft(styledReaction.letters / styledReaction.size).toBeCloseTo(0.12, 2);
  expect(requests).toHaveLength(0);
});

test('welcome, expanded character details and situation cards follow live appearance settings', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await openWelcome(page);
  const heroLead = page.locator('.hero-lead');
  const startStory = page.getByRole('button', { name: /Començar la història/ });
  const welcomeBefore = await Promise.all([heroLead, startStory].map(typography));

  let { dialog, opener } = await openSettings(page);
  await dialog.getByLabel('Tema', { exact: true }).selectOption('dark');
  await dialog.getByLabel('Mida del text').selectOption('150');
  await dialog.getByLabel('Interlineat').selectOption('large');
  await dialog.getByLabel('Espai entre lletres').selectOption('wider');
  await dialog.getByLabel('Espai entre paraules').selectOption('wide');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();

  const welcomeAfter = await Promise.all([heroLead, startStory].map(typography));
  for (const [index, style] of welcomeAfter.entries()) {
    expectFontScale(welcomeBefore[index].size, style.size, 1.5);
    expect.soft(style.lineHeight).toBeCloseTo(2, 1);
    expect.soft(style.letters / style.size).toBeCloseTo(0.12, 2);
    expect.soft(style.words / style.size).toBeCloseTo(0.16, 2);
  }
  await expectToken(page.locator('body'), 'background-color', '--paper');
  await expectToken(page.locator('.art-caption'), 'background-color', '--surface');
  await expectToken(page.locator('.art-caption b'), 'color', '--text');
  await expectToken(heroLead, 'color', '--muted');

  await page.getByRole('button', { name: /Coneix els protagonistes/ }).click();
  const character = page.locator('.character-card').first();
  const expand = character.locator('.card-expand-button');
  await expand.press('Enter');
  const details = character.locator('.character-detail');
  await expect(details).toBeVisible();
  const detailText = details.locator('p').first();
  const galleryBefore = await Promise.all([detailText, expand].map(typography));

  ({ dialog, opener } = await openSettings(page));
  await dialog.getByLabel('Tema', { exact: true }).selectOption('sepia');
  await dialog.getByLabel('Mida del text').selectOption('200');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect(expand).toHaveAttribute('aria-expanded', 'true');
  await expect(details).toBeVisible();
  await expectToken(character, 'background-color', '--surface');
  await expectToken(character, 'border-left-color', '--olive');
  await expectToken(character.getByRole('heading'), 'color', '--text');
  await expectToken(detailText, 'color', '--muted');
  const galleryAfter = await Promise.all([detailText, expand].map(typography));
  for (const [index, style] of galleryAfter.entries()) {
    expectFontScale(galleryBefore[index].size, style.size, 200 / 150);
    expect.soft(style.letters / style.size).toBeCloseTo(0.12, 2);
  }

  await page.locator('.character-page > .button-primary').click();
  const situation = page.locator('.situation-card').first();
  const situationText = situation.locator('.character-body > p').first();
  const situationStart = situation.locator('.situation-start');
  const situationsBefore = await Promise.all([situationText, situationStart].map(typography));
  ({ dialog, opener } = await openSettings(page));
  await dialog.getByLabel('Tema', { exact: true }).selectOption('high-contrast');
  await dialog.getByLabel('Mida del text').selectOption('100');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expectToken(situation, 'background-color', '--surface');
  await expectToken(situation, 'border-left-color', '--border');
  await expectToken(situation.getByRole('heading'), 'color', '--text');
  await expectToken(situation.locator('.situation-cast'), 'color', '--muted');
  await expect(situation).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(situation.getByRole('heading')).toHaveCSS('color', 'rgb(255, 255, 255)');
  const situationsAfter = await Promise.all([situationText, situationStart].map(typography));
  for (const [index, style] of situationsAfter.entries()) {
    expectFontScale(situationsBefore[index].size, style.size, 0.5);
    expect.soft(style.words / style.size).toBeCloseTo(0.16, 2);
  }
  await situationStart.focus();
  await expect(situationStart).toHaveCSS('outline-color', 'rgb(255, 255, 0)');
});

test('character profile keeps focus and scales with the active high-contrast theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await openWelcome(page);
  await page.getByRole('button', { name: /Coneix els protagonistes/ }).click();
  const opener = page.getByRole('button', { name: 'Obre la fitxa de Laia', exact: true });
  await opener.press('Enter');
  const profile = page.getByRole('dialog', { name: 'Laia' });
  const close = profile.getByRole('button', { name: 'Tanca', exact: true });
  const heading = profile.getByRole('heading', { name: 'Laia' });
  const intro = profile.locator(':scope > p:not(.eyebrow)');
  await expect(close).toBeFocused();
  const before = await Promise.all([heading, intro].map(typography));
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();

  const { dialog, opener: settingsOpener } = await openSettings(page);
  await dialog.getByLabel('Tema', { exact: true }).selectOption('high-contrast');
  await dialog.getByLabel('Mida del text').selectOption('200');
  await dialog.getByLabel('Espai entre lletres').selectOption('wider');
  await page.keyboard.press('Escape');
  await expect(settingsOpener).toBeFocused();
  await opener.press('Enter');
  await expect(close).toBeFocused();
  await expectToken(profile, 'background-color', '--surface');
  await expectToken(profile, 'border-top-color', '--border');
  await expectToken(heading, 'color', '--text');
  await expectToken(intro, 'color', '--muted');
  await expectToken(close, 'color', '--text');
  await expect(profile).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(heading).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(close).toHaveCSS('outline-color', 'rgb(255, 255, 0)');
  const after = await Promise.all([heading, intro].map(typography));
  for (const [index, style] of after.entries()) {
    expectFontScale(before[index].size, style.size);
    expect.soft(style.letters / style.size).toBeCloseTo(0.12, 2);
  }
  await page.keyboard.press('Escape');
  await expect(profile).toBeHidden();
  await expect(opener).toBeFocused();
});

test('settings dialog restyles itself in place while retaining select focus', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await openWelcome(page);
  const { dialog, opener } = await openSettings(page);
  const heading = dialog.getByRole('heading', { name: 'Accessibilitat' });
  const theme = dialog.getByLabel('Tema', { exact: true });
  const fieldset = dialog.locator('fieldset').first();
  await theme.focus();
  for (const value of ['dark', 'sepia', 'high-contrast']) {
    await theme.selectOption(value);
    await expect(page.locator('html')).toHaveAttribute('data-theme', value);
    await expect(theme).toBeFocused();
    await expectToken(dialog, 'background-color', '--surface');
    await expectToken(dialog, 'border-top-color', '--border');
    await expectToken(heading, 'color', '--text');
    await expectToken(fieldset, 'border-top-color', '--border');
    await expectToken(theme, 'background-color', '--surface');
    await expectToken(theme, 'color', '--text');
  }
  await expect(dialog).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(heading).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(theme).toHaveCSS('outline-color', 'rgb(255, 255, 0)');
  await expectToken(page.locator('body'), 'background-color', '--paper');

  const before = await Promise.all([heading, theme].map(typography));
  const size = dialog.getByLabel('Mida del text');
  await size.focus();
  await size.selectOption('200');
  await expect(size).toBeFocused();
  const letters = dialog.getByLabel('Espai entre lletres');
  await letters.focus();
  await letters.selectOption('wider');
  await expect(letters).toBeFocused();
  await expect(dialog).toBeVisible();
  const after = await Promise.all([heading, theme].map(typography));
  for (const [index, style] of after.entries()) {
    expectFontScale(before[index].size, style.size);
    expect.soft(style.letters / style.size).toBeCloseTo(0.12, 2);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('new game confirmation follows high contrast, text scaling and keyboard focus', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  await startPlaca(page, catalog, flow);
  await page.getByRole('button', { name: 'Començar una nova partida', exact: true }).click();
  const situation = findSituation(catalog, flow.situationId)!;
  const start = page.locator('.situation-card').filter({
    has: page.getByRole('heading', { name: situation.title.ca, exact: true }),
  }).getByRole('button', { name: /Començar/ });
  await start.press('Enter');
  const warning = page.getByRole('dialog', { name: 'Vols substituir la partida actual?' });
  const keep = warning.getByRole('button', { name: 'Conservar la partida actual' });
  const explanation = warning.locator('#replacement-explanation');
  await expect(keep).toBeFocused();
  const before = await Promise.all([explanation, keep].map(typography));
  await page.keyboard.press('Escape');
  await expect(start).toBeFocused();

  const { dialog, opener } = await openSettings(page);
  await dialog.getByLabel('Tema', { exact: true }).selectOption('high-contrast');
  await dialog.getByLabel('Mida del text').selectOption('200');
  await dialog.getByLabel('Interlineat').selectOption('large');
  await dialog.getByLabel('Espai entre lletres').selectOption('wider');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await start.press('Enter');
  await expect(keep).toBeFocused();
  await expectToken(warning, 'background-color', '--surface');
  await expectToken(warning, 'border-top-color', '--border');
  await expectToken(warning.getByRole('heading'), 'color', '--text');
  await expectToken(explanation, 'color', '--text');
  await expectToken(keep, 'background-color', '--surface-muted');
  await expectToken(keep, 'color', '--text');
  const replace = warning.getByRole('button', { name: 'Començar una nova partida' });
  await expectToken(replace, 'background-color', '--olive');
  await expectToken(replace, 'color', '--on-primary');
  await expect(warning).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(warning.getByRole('heading')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(keep).toHaveCSS('outline-color', 'rgb(255, 255, 0)');
  const after = await Promise.all([explanation, keep].map(typography));
  for (const [index, style] of after.entries()) {
    expectFontScale(before[index].size, style.size);
    expect.soft(style.letters / style.size).toBeCloseTo(0.12, 2);
  }
  expect.soft((await typography(explanation)).lineHeight).toBeCloseTo(2, 1);
  await keep.press('Enter');
  await expect(warning).toBeHidden();
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page.getByRole('textbox', { name: 'Escriu la teva proposta' })).toBeVisible();
});

test('story history adopts live dialog themes and preserves nested focus restoration', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  const requests = await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  await submitProposal(page);
  await confirmProposal(page);
  const { dialog, opener } = await openSettings(page);
  const historyButton = dialog.getByRole('button', { name: 'Historial de la història' });
  await historyButton.press('Enter');
  const history = page.getByRole('dialog', { name: 'Historial de la història' });
  const entry = history.locator('.story-history-list > li').first();
  const title = entry.getByRole('heading');
  const observation = entry.locator('p').nth(1);
  await expect(entry).toBeVisible();
  const before = await Promise.all([title, observation].map(typography));
  await page.keyboard.press('Escape');
  await expect(historyButton).toBeFocused();

  await dialog.getByLabel('Tema', { exact: true }).selectOption('high-contrast');
  await dialog.getByLabel('Mida del text').selectOption('200');
  await dialog.getByLabel('Espai entre lletres').selectOption('wider');
  await historyButton.press('Enter');
  await expect(entry).toBeVisible();
  await expectToken(history, 'background-color', '--surface');
  await expectToken(history, 'border-top-color', '--border');
  await expectToken(title, 'color', '--text');
  await expectToken(observation, 'color', '--text');
  await expectToken(entry, 'border-top-color', '--line');
  await expect(history).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(title).toHaveCSS('color', 'rgb(255, 255, 255)');
  const after = await Promise.all([title, observation].map(typography));
  for (const [index, style] of after.entries()) {
    expectFontScale(before[index].size, style.size);
    expect.soft(style.letters / style.size).toBeCloseTo(0.12, 2);
  }
  await page.keyboard.press('Escape');
  await expect(history).toBeHidden();
  await expect(dialog).toBeVisible();
  await expect(historyButton).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  expect(requests).toHaveLength(1);
});

test('dynamic proposal notices and errors track theme, spacing and draft changes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  const requests = await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  const proposal = page.getByRole('textbox', { name: 'Escriu la teva proposta' });
  await submitProposal(page, '');
  const notice = page.locator('#proposal-status');
  await expect(notice).toContainText('Escriu una proposta');
  await expect(proposal).toHaveAttribute('aria-invalid', 'true');
  const noticeBefore = await typography(notice);

  let { dialog, opener } = await openSettings(page);
  await dialog.getByLabel('Tema', { exact: true }).selectOption('high-contrast');
  await dialog.getByLabel('Mida del text').selectOption('200');
  await dialog.getByLabel('Interlineat').selectOption('large');
  await dialog.getByLabel('Espai entre lletres').selectOption('wider');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect(notice).toContainText('Escriu una proposta');
  await expectToken(notice, 'background-color', '--surface-muted');
  await expectToken(notice, 'color', '--text');
  await expectToken(notice, 'border-left-color', '--text');
  await expect(notice).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(notice).toHaveCSS('color', 'rgb(255, 255, 255)');
  const noticeAfter = await typography(notice);
  expectFontScale(noticeBefore.size, noticeAfter.size);
  expect.soft(noticeAfter.lineHeight).toBeCloseTo(2, 1);
  expect.soft(noticeAfter.letters / noticeAfter.size).toBeCloseTo(0.12, 2);

  await submitProposal(page, 'failure');
  const error = page.locator('#proposal-error');
  await expect(error).toContainText('La intel·ligència artificial no està disponible');
  const errorBefore = await typography(error);
  ({ dialog, opener } = await openSettings(page));
  await dialog.getByLabel('Tema', { exact: true }).selectOption('dark');
  await dialog.getByLabel('Mida del text').selectOption('150');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect(error).toContainText('La intel·ligència artificial no està disponible');
  await expect(proposal).toHaveValue('failure');
  await expectToken(error, 'background-color', '--negative-surface');
  await expectToken(error, 'color', '--negative');
  await expectToken(error, 'border-left-color', '--negative');
  const errorAfter = await typography(error);
  expectFontScale(errorBefore.size, errorAfter.size, 0.75);
  expect.soft(errorAfter.letters / errorAfter.size).toBeCloseTo(0.12, 2);
  expect(requests).toHaveLength(1);
});

test('epilogue recap and ending copy adopt live appearance preferences', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  const catalog = await openWelcome(page);
  const flow = placaFlow(catalog);
  const requests = await mockInterpretations(page, flow);
  await startPlaca(page, catalog, flow);
  await submitProposal(page, 'Primera decisió');
  await confirmProposal(page);
  await continueToNextScene(page, flow.scenes[1]);
  await submitProposal(page, 'Segona decisió');
  await confirmProposal(page);
  await page.getByRole('button', { name: /Descobrir el final/ }).click();
  const ending = page.locator('.ending-page');
  await expect(ending).toBeVisible();
  const copy = ending.locator('.ending-copy > p:not(.eyebrow)').first();
  const recap = ending.locator('.ending-recap');
  const recapDetail = recap.locator('div small').first();
  const before = await Promise.all([copy, recapDetail].map(typography));

  const { dialog, opener } = await openSettings(page);
  await dialog.getByLabel('Tema', { exact: true }).selectOption('high-contrast');
  await dialog.getByLabel('Mida del text').selectOption('200');
  await dialog.getByLabel('Interlineat').selectOption('large');
  await dialog.getByLabel('Espai entre lletres').selectOption('wider');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect(ending).toBeVisible();
  await expectToken(page.locator('body'), 'background-color', '--paper');
  await expectToken(copy, 'color', '--muted');
  await expectToken(recap, 'border-top-color', '--border');
  await expectToken(recapDetail, 'color', '--muted');
  const seal = ending.locator('.ending-seal');
  await expectToken(seal, 'background-color', '--surface');
  await expectToken(seal, 'border-top-color', '--border');
  await expectToken(seal, 'color', '--text');
  await expect(recap).toHaveCSS('border-top-color', 'rgb(255, 255, 255)');
  await expect(copy).toHaveCSS('color', 'rgb(255, 255, 255)');
  const after = await Promise.all([copy, recapDetail].map(typography));
  for (const [index, style] of after.entries()) {
    expectFontScale(before[index].size, style.size);
    expect.soft(style.letters / style.size).toBeCloseTo(0.12, 2);
  }
  expect.soft((await typography(copy)).lineHeight).toBeCloseTo(2, 1);
  expect(requests.map(({ sceneId }) => sceneId)).toEqual(flow.scenes.map(({ id }) => id));
});
