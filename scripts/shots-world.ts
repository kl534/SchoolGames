/**
 * `npm run shots:world -- <world number>`: the standard set of shots for one Goblin Siege world at
 * 844x390, one tiled sheet per group in `.shots/world-<n>-*.jpg`: forts 1 to 5, forts 6 to 10, and
 * the banner with the world fort's results (and the finale in the last world). The shots run one
 * after another, after a throwaway warm-up page (the first page load often times out).
 * Headless WebGL in WSL needs `LD_LIBRARY_PATH` set and `WAYLAND_DISPLAY` unset (see MAP.md).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORLDS } from '../src/games/goblin-siege/worlds';
import { parseShotArgs } from './shots/args';
import { composeSheet, openShots, shoot, type Shot } from './shots/main';
import { worldSheets } from './shots/world';

const root = fileURLToPath(new URL('..', import.meta.url));
const SIZE = { w: 844, h: 390 };

async function main(): Promise<number> {
  const world = Number(process.argv[2]);
  const sheets = worldSheets(world, WORLDS.length);
  const options = parseShotArgs(['goblin-siege', '--start', '--serial']);
  const opened = await openShots();
  let failed = false;
  try {
    const { origin, browser } = opened;
    const take = (target: string, wait: number, label: string) =>
      shoot(browser, origin, target, SIZE, { ...options, wait }, undefined).then((shot): Shot => ({
        ...shot,
        label,
      }));
    // Warm-up: Vite compiles on the first load, which often times out.
    await take(sheets[0].shots[0].target, 1000, 'warm-up');
    const outDir = resolve(root, '.shots');
    await mkdir(outDir, { recursive: true });
    for (const sheet of sheets) {
      const shots: Shot[] = [];
      for (const s of sheet.shots) {
        let shot = await take(s.target, s.wait, s.label);
        if (!shot.png.length) shot = await take(s.target, s.wait, s.label);
        shots.push(shot);
        for (const line of shot.errors.slice(0, 3))
          console.log(`  ${s.label}: ${line.slice(0, 200)}`);
        if (shot.threw) failed = true;
      }
      const file = resolve(outDir, sheet.file);
      await writeFile(file, await composeSheet(browser, shots));
      console.log(`wrote ${file.slice(root.length)} (${shots.length} shots)`);
    }
  } finally {
    await opened.close();
  }
  return failed ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
