import { expect, test } from '@playwright/test';

// Second pass of the 2026-11 audit: the quiet details that make the page feel finished.

test.describe('first screen', () => {
  test('the headline says what the house is, in each language', async ({ page }) => {
    await page.goto('/ru');
    await expect(page.locator('h1')).toHaveText(/Светлый дом\s*в центре Леваканта —\s*для вашей семьи\./);
    await page.goto('/en');
    await expect(page.locator('h1')).toHaveText(/A bright home\s*in central Levakant —\s*for your family\./);
  });
});

test.describe('quiet chrome @phone', () => {
  test('the top bar leaves on the way down, the bottom bar leaves at a 3D stage and at the form', async ({ page }) => {
    await page.goto('/ru');
    await page.waitForLoadState('networkidle');
    const html = page.locator('html');
    const by = async (dy: number, n: number) => {
      for (let i = 0; i < n; i++) {
        await page.evaluate((y) => window.scrollBy(0, y), dy);
        await page.waitForTimeout(80);
      }
    };
    await page.locator('#about').scrollIntoViewIfNeeded();
    await by(160, 4);
    await expect(html).toHaveAttribute('data-nav', 'away');
    await expect(page.locator('.nav')).not.toBeInViewport();
    await by(-60, 2);
    await expect(html).not.toHaveAttribute('data-nav', 'away');
    await expect(page.locator('.nav')).toBeInViewport();
    // a bar on a page with a price list: there; with the model in the middle of the screen: away
    await page.evaluate(() => document.querySelector('#price .pc')!.scrollIntoView({ block: 'center' }));
    await expect(html).not.toHaveAttribute('data-cta', 'away');
    await expect(page.locator('.mcta')).toBeInViewport();
    await page.evaluate(() => document.querySelector('#b3')!.scrollIntoView({ block: 'center' }));
    await expect(html).toHaveAttribute('data-cta', 'away');
    await expect(page.locator('.mcta')).not.toBeInViewport();
    await page.evaluate(() => document.querySelector('#contact .fm')!.scrollIntoView({ block: 'center' }));
    await expect(html).toHaveAttribute('data-cta', 'away');
    // keyboard focus brings the bar back: nothing focusable is ever off the screen
    await page.locator('.mcta a').first().focus();
    await expect(page.locator('.mcta')).toBeInViewport();
  });
});

test.describe('method notes', () => {
  test('where the model comes from and how the sun is calculated: one line until opened', async ({ page }) => {
    await page.goto('/ru');
    const model = page.locator('#building details.mth');
    await model.scrollIntoViewIfNeeded();
    await expect(model.locator('p')).toBeHidden();
    await model.locator('summary').click();
    await expect(model.locator('p')).toBeVisible();
    await expect(model.locator('p')).toContainText('Archicad');
    const sun = page.locator('#sun details.mth');
    await sun.scrollIntoViewIfNeeded();
    await expect(sun.locator('summary')).toHaveText('Как это посчитано');
    await sun.locator('summary').click();
    await expect(sun.locator('p')).toContainText('±3°');
  });
});

test.describe('courtyard legend @all', () => {
  test('the numbers on the picture and in the list are the same; the playground is outside the view', async ({
    page,
  }) => {
    await page.goto('/ru');
    const ls = page.locator('#lifestyle .ls');
    await ls.scrollIntoViewIfNeeded();
    await expect(ls.locator('.pin')).toHaveText(['1', '2', '3', '4', '5']);
    await expect(ls.locator('.li li > b')).toHaveText(['1', '2', '3', '4', '5', '—']);
    await expect(ls.locator('.li li').last()).toContainText('Детская площадка');
  });
});

test.describe('floor rail', () => {
  test('a run along the rail with the button held changes the floor under the pointer', async ({ page }) => {
    await page.goto('/ru');
    const rail = page.locator('#building .fr');
    await rail.scrollIntoViewIfNeeded();
    // hover() takes the button's position at that moment: the page above may still be settling
    const floor = (i: number) => rail.locator('button').nth(i);
    await page.waitForLoadState('networkidle');
    await floor(1).hover();
    await page.mouse.down();
    await floor(2).hover();
    await floor(3).hover();
    await expect(rail.locator('button').nth(3)).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.up();
    await expect(rail.locator('button').nth(3)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#building .b3-i')).toContainText('7 этаж');
  });
});
