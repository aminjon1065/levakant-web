// Shapes of the project data: src/content/data.<locale>.json, built by tools/i18n/build-data.mjs from
// src/content/levakant-data.json (the source holds more than the site reads). Field names are the source's.

export type FloorKey = 'typ' | 'f9' | 'ph';
export type PlanKey = FloorKey | 'f1' | 'b';

export interface RoomRow {
  /** room name in the language of the page */
  n: string;
  /** area, formatted for the locale (e.g. "19,04") */
  a: string;
}

export interface Layout {
  id: string;
  /** number of rooms */
  r: 1 | 2 | 4;
  title: string;
  /** total area, m², and the same formatted for the locale */
  total: number;
  as: string;
  /** the floors the layout is on, in words, and as floor groups */
  fl: string;
  fk: FloorKey[];
  /** which way the windows look, in words */
  side: string;
  /** the plan */
  img: string;
  list: RoomRow[];
}

/** An apartment on a floor plan, in percent of the plan image: its box, and the outline in percent of that box. */
export interface Zone {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  poly: string;
  /** centre, percent of the plan's width (the west end of the building is on the left) */
  cx: number;
}

export interface Floor {
  k: string;
  /** short name for a button ("5", "М") and the full one */
  n: string;
  t: string;
  plan: PlanKey;
}

export interface GalleryItem {
  img: string;
  t: string;
  s: string;
}

export type SunDateKey = 'summer' | 'equinox' | 'winter';

export interface SunDay {
  label: string;
  /** sunrise and sunset, minutes of the day */
  riseM: number;
  setM: number;
}

export interface GlData {
  planImgs: Record<FloorKey, string>;
}

export interface SiteData {
  L: Record<string, Layout>;
  order: string[];
  P: Record<FloorKey, Zone[]>;
  floors: Floor[];
  gal: GalleryItem[];
  sun: Record<SunDateKey, SunDay>;
  gl: GlData;
}

/** Price model: price per m² by floor group, instalment rules. Will come from the CMS. */
export interface Pricing {
  currency: 'TJS';
  pxm: Record<FloorKey, number>;
  downMin: number;
  downStep: number;
  months: number[];
  discountFull: number;
}
