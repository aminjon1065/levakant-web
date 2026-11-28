import type { SiteData, SunDateKey, SunFacade, Zone } from './types';

/** Façades of the building by compass bearing, degrees — the same four the sun table lists. */
export const FACE_BEARING = { street: 156, yard: 336, west: 246, east: 66 } as const;
export type Face = keyof typeof FACE_BEARING;
const FACES = Object.keys(FACE_BEARING) as Face[];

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

/** The sun table's row for a façade on one of the three dates. */
export function faceSun(d: SiteData, face: Face, date: SunDateKey): SunFacade | undefined {
  return d.sun[date].fac.find((f) => parseFloat(f.dir.split('·')[1]) === FACE_BEARING[face]);
}
