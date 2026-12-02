import type { Pricing } from '@/lib/types';

/**
 * Price model: the approved mockup's figures, confirmed by the owner as the real offer (2026-11-13).
 * Will be replaced by the CMS (PricingSettings).
 */
export const pricing: Pricing = {
  currency: 'TJS',
  pxm: { typ: 5500, f9: 5800, ph: 6200 },
  downMin: 30,
  downStep: 5,
  months: [6, 12, 18, 24],
  discountFull: 5,
};
