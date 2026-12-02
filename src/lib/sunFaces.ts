import type { SiteData, Zone } from './types';

/** The four façades of the building: the street (bearing 156°), the courtyard (336°) and the two ends. */
const FACES = ['street', 'yard', 'west', 'east'] as const;
export type Face = (typeof FACES)[number];

/**
 * Which outer walls an apartment has, from its zone on the floor plan (percent of the plan image).
 * The plans are drawn with the courtyard at the top, the street at the bottom and the west end on the left.
 */
export function zoneFaces(z: Pick<Zone, 'x' | 'y' | 'w' | 'h'>): Face[] {
  const on: Record<Face, boolean> = {
    street: z.y + z.h > 90,
    yard: z.y < 10,
    west: z.x < 5,
    east: z.x + z.w > 95,
  };
  return FACES.filter((f) => on[f]);
}

/** Outer walls of a layout over every place it takes on the plans (a mirrored copy stands at the opposite end). */
export function layoutFaces(d: SiteData, id: string): Face[] {
  const seen = new Set<Face>();
  for (const plan of Object.values(d.P))
    for (const z of plan) if (z.id === id) zoneFaces(z).forEach((f) => seen.add(f));
  return FACES.filter((f) => seen.has(f));
}
