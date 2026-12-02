import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// The first screen and the way into the house: the house → a floor → an apartment → its rooms.
// Tests run with prefers-reduced-motion: reduce — the scenes change at once, without the camera's moves and films.
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const watch = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
};
const axe = async (page: Page) => {
  const r = await new AxeBuilder({ page }).include('.tr').include('.nx-nav').withTags(TAGS).analyze();
  return r.violations.map((x) => `${x.id} ×${x.nodes.length} — ${x.nodes[0]?.target.join(' ')}`);
};
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
/** the page behind the stage stands still, at its top */
const held = (page: Page) =>
  page.evaluate(() => document.documentElement.classList.contains('tr-deep') && window.scrollY === 0);
/** the corner 73 m² layout: the ninth apartment on the plan of a typical floor and of the 9th */
const B7303 = 8;

test.describe('the way into the house @all', () => {
  test('house → floor → apartment → room, by keyboard, with the project’s own numbers', async ({ page }) => {
    const errors = watch(page);
    await page.goto('/ru');
    await page.waitForLoadState('networkidle');
    const tr = page.locator('.tr');
    await expect(tr).toHaveAttribute('data-step', 'house');
    expect(await held(page)).toBe(false);
    // the floors are a column of buttons: focus shows what stands on a floor
    const rail = tr.getByRole('group', { name: 'Этажи' });
    await expect(rail.getByRole('button')).toHaveCount(9);
    await rail.getByRole('button', { name: '5 этаж' }).focus();
    const card = tr.locator('.tr-fc');
    await expect(card).toContainText('14 квартир');
    await expect(card).toContainText('35,12–80,29 м²');
    await expect(card).toContainText(/от 193\s160 сомони/);
    expect(await axe(page)).toEqual([]);
    await page.keyboard.press('Enter');
    // the floor: its plan with every apartment on it, each with its area
    await expect(tr).toHaveAttribute('data-step', 'floor');
    await expect(tr.locator('.tr-hd h1')).toHaveText('5 этаж');
    await expect(tr.locator('.tr-plan polygon')).toHaveCount(14);
    await expect(tr.locator('.tr-mk')).toHaveCount(14);
    await expect(tr.locator('.tr-mk').nth(B7303)).toHaveText('73,03');
    expect(await held(page)).toBe(true);
    expect(await axe(page)).toEqual([]);
    await tr.locator('.tr-plan polygon').nth(B7303).focus();
    await expect(tr.locator('.tr-zc')).toContainText('2-комнатная · 73,03 м²');
    await expect(tr.locator('.tr-zc')).toContainText(/401\s665 сомони/);
    await page.keyboard.press('Enter');
    // the apartment: the model, the price on this floor, the rooms
    await expect(tr).toHaveAttribute('data-step', 'apt');
    await expect(tr.locator('.tr-pn h1')).toHaveText('2-комнатная');
    await expect(tr.locator('.tr-px b')).toHaveText(/^401\s665 сомони$/);
    await expect(tr.locator('.tr-px span')).toHaveText(/в рассрочку от 11\s715 сомони в месяц/);
    await expect(tr.locator('.tr-rooms li')).toHaveCount(5);
    await expect(tr.locator('.tr-model img')).toBeVisible();
    expect(await axe(page)).toEqual([]);
    expect(await fits(page)).toBeLessThanOrEqual(0);
    await tr.getByRole('button', { name: 'Открыть: Гостиная' }).click();
    // a room, and from it to the next one
    await expect(tr).toHaveAttribute('data-step', 'room');
    await expect(tr.locator('.tr-bar h1')).toContainText('Гостиная');
    await expect(tr.locator('.tr-bar h1')).toContainText('18,14 м²');
    await expect(tr.locator('.tr-bar')).toContainText('Визуализация');
    await tr.locator('.tr-tabs').getByRole('button', { name: 'Спальня' }).click();
    await expect(tr.locator('.tr-bar h1')).toContainText('Спальня');
    await expect(page).toHaveURL(/\/ru\?f=5&z=8&r=1$/);
    expect(await axe(page)).toEqual([]);
    expect(await fits(page)).toBeLessThanOrEqual(0);
    // Esc is one step back, each time
    await page.keyboard.press('Escape');
    await expect(tr).toHaveAttribute('data-step', 'apt');
    await page.keyboard.press('Escape');
    await expect(tr).toHaveAttribute('data-step', 'floor');
    await page.keyboard.press('Escape');
    await expect(tr).toHaveAttribute('data-step', 'house');
    await expect(page).toHaveURL(/\/ru$/);
    expect(await held(page)).toBe(false);
    expect(errors).toEqual([]);
  });

  test('a link opens a room directly; every apartment of every floor has its model and rooms', async ({ page }) => {
    const errors = watch(page);
    await page.goto('/ru?f=9&z=8&r=2');
    const tr = page.locator('.tr');
    await expect(tr).toHaveAttribute('data-step', 'room');
    await expect(tr.locator('.tr-bar h1')).toContainText('Кухня');
    await expect(tr.locator('.tr-bar .tr-k')).toContainText('9 этаж');
    for (const [f, n] of [
      ['5', 14],
      ['9', 14],
      ['ph', 8],
    ] as const)
      for (let z = 0; z < n; z++) {
        await page.goto(`/ru?f=${f}&z=${z}`);
        await expect(tr).toHaveAttribute('data-step', 'apt');
        await expect(tr.locator('.tr-model img'), `${f}/${z}`).toBeVisible();
        await expect(tr.locator('.tr-draw')).toHaveCount(0);
        expect(await tr.locator('.tr-dot').count(), `${f}/${z}`).toBeGreaterThanOrEqual(2);
        // the model's own pictures are there (not a broken image)
        expect(
          await tr
            .locator('.tr-model img')
            .evaluate((img: HTMLImageElement) => img.decode().then(() => img.naturalWidth)),
          `${f}/${z}`,
        ).toBeGreaterThan(0);
      }
    // the penthouse shows its great room too
    await page.goto('/ru?f=ph&z=4');
    await expect(tr.locator('.tr-pn h1')).toHaveText('4-комнатная');
    await tr.getByRole('button', { name: 'Открыть: Зона «Пентхаус»' }).click();
    await expect(tr.locator('.tr-bar h1')).toContainText('Зона «Пентхаус»');
    await expect(tr.locator('.tr-tabs button')).toHaveCount(4);
    expect(errors).toEqual([]);
  });

  test('“get a quote” leaves the house for the enquiry, with the apartment and the price of its floor', async ({
    page,
  }) => {
    await page.route('**/api/leads', (route) => route.fulfill({ json: { enabled: true } }));
    await page.goto('/ru?f=9&z=8&utm_source=test');
    const tr = page.locator('.tr');
    await expect(tr).toHaveAttribute('data-step', 'apt');
    await tr.getByRole('link', { name: 'Получить расчёт' }).click();
    // the stage is the house again, the page goes on to the form; what the address carried besides the place stays
    await expect(tr).toHaveAttribute('data-step', 'house');
    await expect(page).toHaveURL(/\/ru\?utm_source=test#contact$/);
    expect(await held(page)).toBe(false);
    await expect(page.locator('#contact')).toBeInViewport();
    await expect(page.locator('#contact .nx-pk button')).toHaveText([/2-комнатная · 73,03 м²/]);
    // the calculator is on the same apartment, at the price of the 9th floor
    await expect(page.locator('#price .nx-sel')).toHaveValue('b7303');
    await expect(page.locator('#price').getByRole('button', { name: /9 этаж/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('from the catalogue a layout opens in the house; the menu leads back out to the page', async ({ page }) => {
    await page.goto('/ru');
    await page.waitForLoadState('networkidle');
    const a = page.locator('#apartments');
    await a.locator('.nx-it', { hasText: '133,56' }).click();
    await a.getByRole('button', { name: 'Заглянуть внутрь' }).click();
    const tr = page.locator('.tr');
    await expect(tr).toHaveAttribute('data-step', 'apt');
    await expect(tr.locator('.tr-pn h1')).toHaveText('4-комнатная');
    await expect(tr.locator('.tr-pn .tr-k')).toHaveText('Мансардный уровень');
    await expect(page).toHaveURL(/\/ru\?f=ph&z=4$/);
    expect(await held(page)).toBe(true);
    await expect(tr).toBeInViewport();
    // (the one link of the top bar that is there at every width)
    await page.locator('.nx-nav').getByRole('link', { name: 'Заявка' }).click();
    await expect(tr).toHaveAttribute('data-step', 'house');
    await expect(page).toHaveURL(/\/ru#contact$/);
    expect(await held(page)).toBe(false);
    await expect(page.locator('#contact')).toBeInViewport();
  });

  for (const [locale, bad] of [
    ['en', /[А-Яа-яЁё]/],
    ['tg', /[цщыьЦЩЫЬ]/], // Russian letters that Tajik does not use
  ] as const)
    test(`no Russian left in the house on /${locale}`, async ({ page }) => {
      const errors = watch(page);
      for (const q of ['?f=5', '?f=5&z=8', '?f=5&z=8&r=0', '?f=ph&z=4&r=3']) {
        await page.goto(`/${locale}${q}`);
        await page.waitForLoadState('networkidle');
        await expect(page.locator('.tr')).not.toHaveAttribute('data-step', 'house');
        const text = (await page.locator('.tr').innerText()).replace(/LEVAKANT/g, '');
        expect(text.split('\n').filter((l) => bad.test(l))).toEqual([]);
      }
      expect(errors).toEqual([]);
    });
});

test.describe('the way into the house, by finger @phone', () => {
  test('a tap shows the floor’s card, its button opens the floor; the plan stands on end', async ({ page }) => {
    await page.goto('/ru');
    await page.waitForLoadState('networkidle');
    const tr = page.locator('.tr');
    const band = tr.locator('.tr-cover rect').nth(5);
    const b = (await band.boundingBox())!;
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await expect(tr.locator('.tr-fc')).toContainText('14 квартир');
    await expect(tr).toHaveAttribute('data-step', 'house');
    await tr.getByRole('button', { name: 'Открыть этаж' }).tap();
    await expect(tr).toHaveAttribute('data-step', 'floor');
    await expect(tr.locator('.tr-hd h1')).toHaveText('5 этаж');
    // upright: taller than wide on the screen, and inside it
    const plan = (await tr.locator('.tr-plan').boundingBox())!;
    expect(plan.height).toBeGreaterThan(plan.width * 1.5);
    expect(plan.x).toBeGreaterThanOrEqual(0);
    expect(plan.x + plan.width).toBeLessThanOrEqual(390);
    expect(await fits(page)).toBeLessThanOrEqual(0);
    // an apartment: first tap names it, the button opens it
    const z = (await tr.locator('.tr-plan polygon').nth(B7303).boundingBox())!;
    await page.touchscreen.tap(z.x + z.width / 2, z.y + z.height * 0.7);
    await expect(tr.locator('.tr-zc')).toContainText('73,03');
    await tr.locator('.tr-zc').getByRole('button').tap();
    await expect(tr).toHaveAttribute('data-step', 'apt');
    await expect(tr.locator('.tr-px b')).toHaveText(/^401\s665 сомони$/);
    expect(await fits(page)).toBeLessThanOrEqual(0);
    // the model is whole on the screen: its marks are within it, and the panel is a scroll away inside the stage
    for (const dot of await tr.locator('.tr-dot i').all()) {
      const r = (await dot.boundingBox())!;
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width).toBeLessThanOrEqual(390);
    }
    await tr.getByRole('link', { name: 'Получить расчёт' }).scrollIntoViewIfNeeded();
    await expect(tr.getByRole('link', { name: 'Получить расчёт' })).toBeInViewport();
  });
});
