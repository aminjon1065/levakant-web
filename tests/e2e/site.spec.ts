import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Tests run with prefers-reduced-motion: reduce: the scenes of the first screen change at once, without the camera's
// moves and films (the way into the house itself: tests/e2e/tour.spec.ts).
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const go = async (page: Page, path = '/ru') => {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
};
const watch = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
};
const leads = (page: Page, post: { status?: number; json: unknown } = { json: { ok: true } }) =>
  page.route('**/api/leads', (route) =>
    route.request().method() === 'GET' ? route.fulfill({ json: { enabled: true } }) : route.fulfill(post),
  );

test.describe('page @all', () => {
  test('one thought per screen, in the order of the buyer’s path', async ({ page }) => {
    await go(page);
    await expect(page.locator('h1')).toHaveText('Светлый дом в центре Леваканта — для вашей семьи.');
    expect(await page.locator('#lr-root [id]:is(section, footer)').evaluateAll((els) => els.map((e) => e.id))).toEqual([
      'top',
      'about',
      'apartments',
      'price',
      'gallery',
      'trust',
      'place',
      'commerce',
      'contact',
    ]);
    const dead = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]
        .map((a) => a.getAttribute('href')!)
        .filter((h) => h.length > 1 && !document.getElementById(h.slice(1))),
    );
    expect(dead).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test('/ opens the Russian page; the other languages are a link away', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/ru$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await page.locator('.nx-lang a', { hasText: 'EN' }).click();
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1')).toContainText('home');
    await go(page, '/tg');
    await expect(page.locator('html')).toHaveAttribute('lang', 'tg');
    await expect(page.locator('.nx-lang a[aria-current]')).toHaveText('TJ');
  });

  for (const l of ['ru', 'tg', 'en'])
    test(`/${l}: no console errors, no hydration mismatches, WCAG A/AA`, async ({ page }) => {
      test.setTimeout(90_000);
      const errors = watch(page);
      await leads(page);
      await go(page, `/${l}`);
      const found: string[] = [];
      const audit = async (label: string, only?: string, except?: string) => {
        let b = new AxeBuilder({ page }).withTags(TAGS);
        if (only) b = b.include(only);
        if (except) b = b.exclude(except);
        const r = await b.analyze();
        found.push(
          ...r.violations.map((x) => `${label}: ${x.id} ×${x.nodes.length} — ${x.nodes[0]?.target.join(' ')}`),
        );
      };
      await audit('initial');
      // the top bar on its strip of paper, at rest (a little way down, after a move up: it is on screen)
      await page.evaluate(() => window.scrollTo(0, window.innerHeight * 1.6));
      await expect(page.locator('.nx-nav')).toHaveClass(/\bon\b/);
      await page.evaluate(() => window.scrollBy(0, -40));
      await expect(page.locator('.nx-nav')).not.toHaveClass(/\baway\b/);
      await page.waitForTimeout(900);
      await audit('top bar', '.nx-nav');
      // an empty enquiry: both fields say what is missing (the bar is on its way out of the screen here, and a
      // contrast check of something half gone measures nothing)
      await page.locator('#contact button[type=submit]').click();
      await expect(page.locator('#f-name-e')).toBeVisible();
      await audit('form errors', undefined, '.nx-nav');
      expect(found).toEqual([]);
      expect(errors).toEqual([]);
    });

  for (const [locale, bad] of [
    ['en', /[А-Яа-яЁё]/],
    ['tg', /[цщыьЦЩЫЬ]/], // Russian letters that Tajik does not use
  ] as const)
    test(`no Russian left on /${locale}`, async ({ page }) => {
      await leads(page);
      await go(page, `/${locale}`);
      const texts = () =>
        page.evaluate(() => {
          const root = document.getElementById('lr-root')!;
          const out: string[] = [];
          const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          let n: Node | null;
          while ((n = w.nextNode())) {
            const v = n.nodeValue!.replace(/\s+/g, ' ').trim();
            if (v) out.push(v);
          }
          root.querySelectorAll('[aria-label],[alt],[placeholder],[title]').forEach((el) =>
            ['aria-label', 'alt', 'placeholder', 'title'].forEach((a) => {
              const v = el.getAttribute(a);
              if (v?.trim()) out.push(`@${a}: ${v}`);
            }),
          );
          return out;
        });
      const found = new Set<string>();
      const scan = async () => {
        // (the developer's name stays as it is in every language)
        for (const t of await texts()) if (bad.test(t.replace(/акаи Муъмин/g, ''))) found.add(t);
      };
      await scan();
      await page.locator('#contact button[type=submit]').click();
      // (the form moves the focus to the first field that is wrong: typing starts once it has landed)
      await expect(page.locator('#f-name')).toBeFocused();
      await scan();
      await page.locator('#f-name').fill('Anvar');
      await page.locator('#f-tel').fill('+992 90 123 45 67');
      await page.locator('#contact button[type=submit]').click();
      await expect(page.locator('#contact .nx-ok')).toBeVisible();
      await scan();
      expect([...found]).toEqual([]);
    });

  test('nothing invented: no placeholder contacts, documents say where they stand', async ({ page }) => {
    await go(page);
    const html = await page.content();
    expect(html).not.toContain('000-00-00');
    expect(html).not.toContain('levakant_residence');
    await expect(page.locator('a[href*="wa.me"], a[href^="tel:"]')).toHaveCount(0); // only with verified numbers
    await expect(page.locator('#trust .nx-docs em')).toHaveText([
      'По запросу',
      'Ожидается · IV кв. 2026', // permit and state review: the current step of the schedule
      'Ожидается · IV кв. 2026',
      'Ожидается',
      'Ожидается',
    ]);
    await expect(page.locator('#trust .nx-docs a')).toHaveCount(0); // a link only for a published PDF
    await expect(page.locator('footer')).not.toContainText('примеры для макета');
  });

  test('security headers; enquiries from this site only', async ({ page, request }) => {
    const r = await page.goto('/ru');
    const h = r!.headers();
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['x-frame-options']).toBe('SAMEORIGIN');
    expect(h['content-security-policy']).toContain("frame-ancestors 'self'");
    const bad = await request.post('/api/leads', { headers: { origin: 'https://evil.example' }, data: {} });
    expect(bad.status()).toBe(403);
  });
});

test.describe('first screen', () => {
  test('the house is the first paint; a film is fetched only at the apartment it belongs to, and only if wanted', async ({
    page,
  }) => {
    const films: string[] = [];
    page.on('request', (r) => {
      if (r.url().endsWith('.mp4')) films.push(new URL(r.url()).pathname);
    });
    await go(page);
    // the picture of the house is asked for before the page's scripts run
    await expect(page.locator('link[rel=preload][as=image]')).toHaveAttribute(
      'imagesrcset',
      /\/tour\/house-1600\.avif/,
    );
    await expect(page.locator('.tr-cover img')).toBeVisible();
    await go(page, '/ru?f=5&z=8');
    await expect(page.locator('.tr')).toHaveAttribute('data-step', 'apt');
    await expect(page.locator('.tr-film')).toHaveCount(0);
    expect(films).toEqual([]);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await go(page, '/ru?f=5&z=8');
    await expect(page.locator('.tr-film')).toHaveCount(3);
    await expect.poll(() => films).toContain('/tour/b7303/to-living.mp4');
  });
});

test.describe('layouts and price', () => {
  test('a type, a layout, its price — and the calculator opens on it', async ({ page }) => {
    await go(page);
    const a = page.locator('#apartments');
    await expect(a.locator('.nx-it')).toHaveCount(18);
    await a.getByRole('button', { name: '2-комн.' }).click();
    await expect(a.locator('.nx-it')).toHaveCount(9);
    await a.locator('.nx-it', { hasText: '67,09' }).click();
    await expect(a.locator('.nx-ap-i h3')).toContainText('67,09');
    await expect(a.locator('.nx-px b')).toHaveText(/^от 368\s995 сомони$/);
    const p = page.locator('#price');
    await expect(p.locator('.nx-sel')).toHaveValue('b6709');
    await expect(p.locator('.nx-res-n')).toContainText(/10\s762/);
    await p.getByRole('button', { name: '12 мес.' }).click();
    await expect(p.locator('.nx-res-n')).toContainText(/21\s525/);
  });

  test('100 % down: the full-payment discount, no instalment terms', async ({ page }) => {
    await go(page);
    const p = page.locator('#price');
    await p.getByRole('slider', { name: 'Первый взнос, процентов' }).fill('100');
    await expect(p.locator('.nx-res .nx-k')).toHaveText('Оплата сразу со скидкой 5%');
    await expect(p.getByRole('button', { name: '24 мес.' })).toBeDisabled();
    // 63,29 м² × 5 500 = 348 095; with 5 % off — 330 690
    await expect(p.locator('.nx-res-n')).toContainText(/330\s690/);
  });

  test('what was picked on the way goes into the enquiry', async ({ page }) => {
    await go(page);
    await page.locator('#apartments .nx-it', { hasText: '80,29' }).click();
    await page.locator('#apartments').getByRole('link', { name: 'Узнать цену и рассрочку' }).click();
    const c = page.locator('#contact');
    await expect(c.locator('.nx-pk button')).toHaveText([/2-комнатная · 80,29 м²/]);
    await page.locator('#price').getByRole('link', { name: 'Получить график платежей' }).click();
    await expect(c.locator('.nx-pk button')).toHaveCount(2);
    await expect(c.locator('.nx-pk button').nth(1)).toContainText('Расчёт: 2-комнатная 80,29 м²');
    // and can be taken back out
    await c.locator('.nx-pk button').first().click();
    await expect(c.locator('.nx-pk button')).toHaveCount(1);
  });

  test('a shared link opens on its layout; the share page has its own preview', async ({ page, request }) => {
    // what a messenger's preview robot reads: the tags of the share page, no redirect
    const res = await request.get('/en/a/b6709', { maxRedirects: 0 });
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain('/og/en/apt-b6709.jpg');
    expect(html).toMatch(/<meta property="og:title" content="2-room, 67\.09 m² — LEVAKANT RESIDENCE"/);
    expect(html).toMatch(/<meta name="robots" content="noindex, follow"/);
    expect(await (await request.get('/ru/a/nope')).text()).not.toContain('/og/ru/apt-nope.jpg');
    // what a person gets: the layout itself
    await page.goto('/ru/a/b6709');
    await expect(page).toHaveURL(/\/ru\?apt=b6709#apartments$/);
    await expect(page.locator('#apartments .nx-ap-i h3')).toContainText('67,09');
  });
});

test.describe('the pick for a family @all', () => {
  test('three answers leave three layouts with their reasons; one opens, all go into the enquiry', async ({ page }) => {
    await go(page);
    const f = page.locator('.nx-fit');
    await f.getByRole('button', { name: 'Подобрать' }).click();
    await expect(f.locator('.nx-fit-w')).toHaveText('Осталось 3 вопроса — подбор появится здесь.');
    await f.getByRole('button', { name: 'Семья с ребёнком' }).click();
    await f.getByRole('button', { name: /до 12\s000/ }).click();
    await expect(f.locator('.nx-fit-w')).toHaveText('Остался 1 вопрос — подбор появится здесь.');
    await f.getByRole('button', { name: 'Солнце в комнатах' }).click();
    await expect(f.locator('.nx-fit-s')).toHaveText('Самые близкие к вашим ответам — 3 планировки из 18.');
    const first = f.locator('.nx-fit-l > li').first();
    await expect(first.locator('a b')).toHaveText('73,03 м²');
    // the reasons are facts of this layout: its bedroom, its payment, its sun as counted on the model
    await expect(first.locator('ul li')).toHaveText([
      'Отдельная спальня 20,28 м² и гостиная',
      /^Платёж от 11\s715 сомони в месяц при взносе 30 %$/,
      'Солнце на полу комнат — в среднем 7 ч 50 мин в день',
    ]);
    await expect(f.locator('.nx-fit-n').last()).toContainText('не по свободным квартирам');
    // (a chip changes colour over 0.3 s: the contrast is measured once the pressed ones have arrived)
    await f.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {}))));
    const axe = await new AxeBuilder({ page }).include('.nx-fit').withTags(TAGS).analyze();
    expect(axe.violations.map((x) => `${x.id} — ${x.nodes[0]?.target.join(' ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    expect(
      await f.evaluate((el) =>
        [...el.querySelectorAll('*')].every((x) => x.getBoundingClientRect().right <= window.innerWidth + 1),
      ),
    ).toBe(true);
    // one opens in the card below; all three go into the enquiry
    await first.locator('a').click();
    await expect(page.locator('#layout h3')).toContainText('73,03');
    await f.getByRole('link', { name: 'Получить расчёт по этим планировкам' }).click();
    await expect(page.locator('#contact .nx-pk button')).toHaveCount(3);
  });

  test('a link carries the answers; a payment nothing fits is answered honestly', async ({ page }) => {
    await go(page, '/ru?fit=big.9000.quiet#apartments');
    const f = page.locator('.nx-fit');
    await expect(f.getByRole('button', { name: 'Большая семья' })).toHaveAttribute('aria-pressed', 'true');
    await expect(f.locator('.nx-fit-s')).toHaveText(
      'В такой платёж планировки для вашей семьи не укладываются. Ближайшая:',
    );
    await expect(f.locator('.nx-fit-l > li')).toHaveCount(1);
    await expect(f.locator('.nx-fit-l ul li').nth(1)).toHaveText(/на 1\s153 выше названного$/);
    await expect(f.locator('.nx-fit-r')).toContainText(
      /Для сравнения: 4-комнатная начинается от 24\s152 сомони в месяц\./,
    );
    await f.getByRole('button', { name: 'Сбросить ответы' }).click();
    await expect(f.locator('.nx-fit-l')).toHaveCount(0);
    await expect(f.locator('.nx-fit-w')).toContainText('Осталось 3 вопроса');
  });
});

test.describe('enquiry @all', () => {
  test('without a delivery channel: an honest notice, nothing sent', async ({ page }) => {
    let posted = false;
    page.on('request', (r) => {
      if (r.url().endsWith('/api/leads') && r.method() === 'POST') posted = true;
    });
    await go(page);
    const f = page.locator('#contact');
    await expect(f.locator('#f-off')).toContainText('Отправка заявок с сайта пока не подключена');
    await f.locator('#f-name').fill('Анвар');
    await expect(f.locator('button[type=submit]')).toBeDisabled();
    await expect(f.locator('.nx-ok')).toHaveCount(0);
    expect(posted).toBe(false);
  });

  test('with a channel: the two fields, then success only after the server confirms', async ({ page }) => {
    let body: Record<string, unknown> | null = null;
    await page.route('**/api/leads', async (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: { enabled: true } });
      body = route.request().postDataJSON();
      return route.fulfill({ json: { ok: true } });
    });
    await go(page);
    const f = page.locator('#contact');
    await f.locator('button[type=submit]').click();
    await expect(f.locator('#f-name-e')).toHaveText('Укажите имя — как к вам обращаться');
    await expect(f.locator('#f-tel-e')).toHaveText('Укажите номер телефона полностью');
    await expect(f.locator('#f-name')).toBeFocused();
    await f.locator('#f-name').fill('Анвар');
    await f.locator('#f-tel').fill('+992 90 123 45 67');
    await f.getByRole('button', { name: 'WhatsApp' }).click();
    await f.locator('button[type=submit]').click();
    await expect(f.getByRole('status')).toContainText('Анвар', { timeout: 10_000 });
    await expect(f.getByRole('status')).toContainText('WhatsApp');
    expect(body).toMatchObject({
      name: 'Анвар',
      phone: '+992 90 123 45 67',
      method: 'whatsapp',
      locale: 'ru',
      company: '',
    });
  });

  test('a delivery failure says so and keeps what was typed', async ({ page }) => {
    await leads(page, { status: 502, json: { error: 'delivery_failed' } });
    await go(page);
    const f = page.locator('#contact');
    await f.locator('#f-name').fill('Анвар');
    await f.locator('#f-tel').fill('+992 90 123 45 67');
    await f.locator('button[type=submit]').click();
    await expect(f.getByRole('alert')).toContainText('Не удалось отправить заявку');
    await expect(f.locator('#f-name')).toHaveValue('Анвар');
    await expect(f.locator('.nx-ok')).toHaveCount(0);
  });
});

test.describe('widths in between', () => {
  for (const [w, h] of [
    [360, 740],
    [768, 1024],
    [1024, 768],
    [1280, 800],
  ])
    test(`${w}px: nothing sideways, no errors`, async ({ page }) => {
      const errors = watch(page);
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/ru');
      const total = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < total; y += h * 0.8) {
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.waitForTimeout(40);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(
        0,
      );
      expect(errors).toEqual([]);
    });
});
