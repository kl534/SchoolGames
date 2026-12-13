import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fortFeatures } from '../src/games/goblin-siege/fort-features';
import { FORTS } from '../src/games/goblin-siege/forts';
import { ELEMENTS } from '../src/games/goblin-siege/plugins';
import {
  fingerprintFiles,
  fortFingerprint,
  fortPlugins,
  pluginFiles,
} from './goblin-siege-audit-cache';

const gameDir = join(import.meta.dirname, '../src/games/goblin-siege');

describe('element plug-ins', () => {
  it('are registered once each, with their file in plugins/<id>.ts', () => {
    const ids = ELEMENTS.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(existsSync(join(gameDir, 'plugins', `${id}.ts`)), id).toBe(true);
  });

  it('are listed in MAP.md', () => {
    const map = readFileSync(join(gameDir, 'MAP.md'), 'utf8');
    for (const { id } of ELEMENTS) expect(map, id).toContain(`plugins/${id}.ts`);
  });

  it('keep the audit fingerprint of a fort to the plug-ins of the elements it uses', () => {
    const core = fingerprintFiles().map((f) => f.slice(gameDir.length + 1));
    // The core is the audit, the physics and what they import: no plug-in, no data file.
    expect(core).toContain('physics.ts');
    expect(core).toContain('elements.ts');
    expect(core.filter((f) => f.startsWith('plugins/'))).toEqual([]);
    expect(core.filter((f) => /^(forts-|world-forts|worlds)/.test(f))).toEqual([]);
    FORTS.forEach((fort, index) => {
      const features = fortFeatures(fort);
      const used = ELEMENTS.filter((e) => e.uses(features, fort)).map((e) => e.id);
      expect(
        fortPlugins(index).map(([id]) => id),
        fort.name,
      ).toEqual(used);
    });
    for (const { id } of ELEMENTS) {
      const files = pluginFiles(id).map((f) => f.slice(gameDir.length + 1));
      expect(files, id).toContain(`plugins/${id}.ts`);
      // Only its own plug-in file from the plug-in folder: never another element's.
      expect(
        files.filter((f) => f.startsWith('plugins/')),
        id,
      ).toEqual([`plugins/${id}.ts`]);
    }
  });

  it('give a fort without balloons or ropes a fingerprint that does not look at those plug-ins', () => {
    const plain = FORTS.findIndex((f) => {
      const x = fortFeatures(f);
      return x.balloon === 0 && x.ropes + x.links === 0;
    });
    expect(plain).toBeGreaterThanOrEqual(0);
    const ids = fortPlugins(plain).map(([id]) => id);
    expect(ids).not.toContain('balloons');
    expect(ids).not.toContain('ropes');
    expect(fortFingerprint(plain)).toMatch(/^[0-9a-f]{64}$/);
  });
});
