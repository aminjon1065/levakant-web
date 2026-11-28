import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cards, stamp } from '../../tools/og-cards.mjs';

// The link previews of the layouts carry the price and the monthly payment as a picture (public/og). They are drawn
// by `pnpm og`; this test fails when a price, a plan or the wording has changed and the pictures were not redrawn.
describe('link previews of the layouts', () => {
  const list = cards();

  it('there is a card for every layout in every language', () => {
    expect(list).toHaveLength(54);
    for (const c of list) expect(existsSync(`public/og/${c.locale}/apt-${c.id}.jpg`), `${c.locale}/${c.id}`).toBe(true);
  });

  it('the pictures show the current prices and wording — otherwise run `pnpm og`', () => {
    const saved = JSON.parse(readFileSync('tools/og.stamp.json', 'utf8')) as { stamp: string };
    expect(saved.stamp).toBe(stamp(list));
  });

  it('a card says the price in the language of the link', () => {
    const ru = list.find((c) => c.locale === 'ru' && c.id === 'a35')!;
    expect(ru.price).toMatch(/^от \d{3}\s\d{3} сомони$/);
    expect(ru.monthly).toMatch(/^в рассрочку от \d\s\d{3} сомони в месяц$/);
    expect(list.find((c) => c.locale === 'en' && c.id === 'a35')!.price).toMatch(/^from \d{3},\d{3} somoni$/);
  });
});
