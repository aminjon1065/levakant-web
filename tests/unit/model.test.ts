import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The building model the 3D engine loads (public/3d). It is rebuilt by `pnpm model` from tools/model/*.src.glb.
const glb = readFileSync('public/3d/levakant-model.glb');
const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8')) as {
  nodes: { name?: string }[];
  materials: { name?: string }[];
  extensionsRequired?: string[];
};

describe('3D model', () => {
  it('stays within the download budget', () => {
    // 1.07 MB packed (3.1 MB before); the audit's budget is "about 1 MB"
    expect(glb.length).toBeLessThan(1.2 * 1024 * 1024);
    expect(json.extensionsRequired).toContain('EXT_meshopt_compression');
  });

  it('keeps the names the engine finds its parts by', () => {
    const names = json.nodes.map((n) => n.name);
    // FLOORS in src/lib/building.ts + the site
    for (const n of [
      'L-1',
      'L01',
      'L02',
      'L03',
      'L04',
      'L05',
      'L06',
      'L07',
      'L08',
      'L09',
      'L10_mansard',
      'roof',
      'site',
    ])
      expect(names).toContain(n);
    // glass and the site surfaces are recognised by the material names of the design model
    const mats = json.materials.map((m) => m.name || '');
    expect(mats.some((m) => /стекло|glass/i.test(m))).toBe(true);
    expect(mats.some((m) => /трава/i.test(m))).toBe(true);
    expect(mats.some((m) => /асфальт/i.test(m))).toBe(true);
  });
});
