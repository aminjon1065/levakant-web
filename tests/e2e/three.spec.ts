import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import raw from '@/content/apt-sun.json';
import { clock, sunPeak, sunSpans, type AptSunData } from '@/lib/aptSun';

const sun = raw as unknown as AptSunData;

// Tests run with prefers-reduced-motion: reduce, where the site shows static schemes;
// `?3d=1` forces the live WebGL model (software GL in headless Chromium).

test.describe('3D', () => {
  test.describe.configure({ timeout: 90_000 });

  test('model is not downloaded until the 3D section approaches', async ({ page }) => {
    const glb: string[] = [];
    page.on('request', (r) => {
      if (r.url().endsWith('.glb')) glb.push(r.url());
    });
    await page.goto('/ru?3d=1');
    await page.waitForLoadState('networkidle');
    expect(glb).toEqual([]);
    await page.locator('#building').scrollIntoViewIfNeeded();
    await expect(page.locator('#b3')).toHaveClass(/\bgl\b/, { timeout: 45_000 });
    expect(glb.length).toBe(1);
  });

  test('static scheme when 3D is off (reduced motion / weak device)', async ({ page }) => {
    await page.goto('/ru');
    await page.locator('#building').scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    await expect(page.locator('#b3')).not.toHaveClass(/\bgl\b/);
    await expect(page.locator('#b3 .lv.k-5 .xf')).toBeVisible(); // CSS floor blocks of the static scheme
  });

  test('explode, open a floor, pick an apartment, open its cutaway, night', async ({ page }) => {
    await page.goto('/ru?3d=1');
    const b = page.locator('#building');
    await b.scrollIntoViewIfNeeded();
    await expect(page.locator('#b3')).toHaveClass(/\bgl\b/, { timeout: 45_000 });
    // zoom buttons of the live model (the same camera move as a pinch or Ctrl + wheel)
    await b.getByRole('button', { name: 'Увеличить модель' }).click();
    await b.getByRole('button', { name: 'Уменьшить модель' }).click();
    await b.getByRole('button', { name: /7 этаж — показать план/ }).click();
    await expect(b.locator('.b3-i .n')).toHaveText('7 этаж');
    await b.locator('.b3-i .chips button').first().click();
    const enter = b.getByRole('button', { name: 'Один день в квартире' });
    await expect(enter).toBeVisible();
    await enter.click();
    await expect(b.getByRole('button', { name: 'Вернуться к этажу' })).toHaveAttribute('aria-pressed', 'true');
    await expect(b.locator('.b3-h')).toContainText('Квартира в разрезе, вид сверху');
    // back on the floor the explorer's own controls return
    await b.getByRole('button', { name: 'Вернуться к этажу' }).click();
    await b.getByRole('button', { name: 'Ночь' }).click();
    await expect(b.getByRole('button', { name: 'Ночь' })).toHaveAttribute('aria-pressed', 'true');
    await b.getByRole('button', { name: 'Собрать здание' }).click();
    await expect(b.getByRole('button', { name: 'Разобрать по этажам' })).toBeVisible();
  });

  test('a day in the apartment: date, time, moments, the other side of the building', async ({ page }) => {
    await page.goto('/ru?3d=1');
    const b = page.locator('#building');
    await b.scrollIntoViewIfNeeded();
    await expect(page.locator('#b3')).toHaveClass(/\bgl\b/, { timeout: 45_000 });
    await b.getByRole('button', { name: /5 этаж — показать план/ }).click();
    // the 73 m² corner layout stands at both ends of the street side
    await b.locator('.b3-i .chips button', { hasText: '73,03' }).click();
    await b.getByRole('button', { name: 'Один день в квартире' }).click();
    // the day's controls take the place of the explorer's time of day and views
    const time = b.getByRole('slider', { name: 'Время дня' });
    await expect(time).toBeVisible();
    await expect(b.getByRole('button', { name: 'Ночь' })).toBeHidden();
    await expect(b.getByRole('button', { name: 'Сверху' })).toBeHidden();
    // the west one of the two places: its numbers are the ones counted on the model (zone 8 of the typical plan)
    await b.getByRole('button', { name: 'Западная' }).click();
    await expect(b.getByRole('button', { name: 'Западная' })).toHaveAttribute('aria-pressed', 'true');
    const west = sun.plans.typ[8];
    expect(west.id).toBe('b7303');
    const spans = (k: 'equinox' | 'winter') =>
      sunSpans(west[k], sun.step)
        .map((r) => clock(r.from) + '–' + clock(r.to))
        .join(', ');
    await expect(b.locator('.dy-i')).toContainText('Солнце на полу комнат · 22 сентября');
    await expect(b.locator('.dy-n span')).toHaveText(spans('equinox'));
    // it opens on the day's best moment: there is light on the floor
    const best = sunPeak(west.equinox, sun.step)!;
    await expect(b.locator('.dy-sl b')).toHaveText(clock(best.t));
    await expect(b.locator('.dy-r')).toContainText('пола комнат на солнце');
    await expect(time).toHaveAttribute(
      'aria-valuetext',
      new RegExp('^' + clock(best.t) + '\\. .+ м² пола комнат на солнце$'),
    );
    // December has its own hours and its own best moment
    await b.getByRole('button', { name: '21 декабря' }).click();
    await expect(b.locator('.dy-n span')).toHaveText(spans('winter'));
    await expect(b.locator('.dy-sl b')).toHaveText(clock(sunPeak(west.winter, sun.step)!.t));
    // a step of that day without any light on the floor (the first one: the sun is still behind the house)
    const dark = west.winter.t0 + west.winter.a.indexOf(0) * sun.step;
    await time.fill(String(dark));
    await expect(b.locator('.dy-sl b')).toHaveText(clock(dark));
    await expect(b.locator('.dy-r')).toContainText('Прямого солнца в комнатах сейчас нет');
    // a moment of the day brings the light back
    await b.getByRole('button', { name: /Больше всего света/ }).click();
    await expect(b.getByRole('button', { name: /Больше всего света/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(b.locator('.dy-r')).toContainText('пола комнат на солнце');
    // the day's controls pass the accessibility rules like the rest of the page
    const axe = await new AxeBuilder({ page })
      .include('#building .b3-ct')
      .include('#building .dy-i')
      .include('#building .dy-r')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(axe.violations.map((x) => `${x.id} — ${x.nodes[0]?.target.join(' ')}`)).toEqual([]);
    // the played day moves the clock
    const shown = await b.locator('.dy-sl b').textContent();
    await b.getByRole('button', { name: 'Прокрутить день' }).click();
    await expect(b.getByRole('button', { name: 'Пауза' })).toBeVisible();
    await expect(b.locator('.dy-sl b')).not.toHaveText(shown!, { timeout: 10_000 });
    await b.getByRole('button', { name: 'Пауза' }).click();
    // how it is counted is said next to the numbers
    await b.locator('.dy-x summary').click();
    await expect(b.locator('.dy-x')).toContainText('Без мебели, штор');
    await b.getByRole('button', { name: 'Вернуться к этажу' }).click();
    await expect(time).toBeHidden();
    await expect(b.getByRole('button', { name: 'Ночь' })).toBeVisible();
  });

  test('the layout card opens a day in that apartment', async ({ page }) => {
    await page.goto('/ru?3d=1&apt=b6709#apartments');
    const card = page.locator('#apartments .cv');
    await expect(card.locator('.cv-h .n')).toContainText('67,09');
    await card.getByRole('link', { name: 'Один день в этой квартире' }).click();
    const b = page.locator('#building');
    await expect(page.locator('#b3')).toHaveClass(/\bgl\b/, { timeout: 45_000 });
    await expect(b.getByRole('slider', { name: 'Время дня' })).toBeVisible();
    await expect(b.locator('.b3-x')).toContainText('67,09');
    await expect(b.locator('.dy-i')).toContainText('Солнце на полу комнат');
    // one place on the floor: nothing to choose between
    await expect(b.getByRole('button', { name: 'Западная' })).toHaveCount(0);
  });

  test('live sun scene', async ({ page }) => {
    await page.goto('/ru?3d=1');
    const s = page.locator('#lifestyle');
    await s.locator('.sun-f').scrollIntoViewIfNeeded();
    await expect(s.locator('.sun-f')).toHaveClass(/\bgl\b/, { timeout: 45_000 });
    await s.getByRole('button', { name: '21 декабря' }).click();
    await s.locator('.sun-hr button', { hasText: /^10$/ }).click();
    await expect(s.locator('.sun-sl b')).toHaveText('10:00');
    await s.getByRole('button', { name: 'Прокрутить день' }).click();
    await expect(s.getByRole('button', { name: 'Пауза' })).toBeVisible();
    await expect(s.locator('.sun-sl b')).not.toHaveText('10:00', { timeout: 10_000 });
  });
});
