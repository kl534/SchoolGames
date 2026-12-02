import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HOLES } from '../src/games/fore/course';
import { CHEER_AFTER_CUP, CUP_SOUND_DELAY, strikeSound } from '../src/games/fore/sounds';
import { planShot } from '../src/games/fore/shot';
import { GOLF_CLIPS, GOLF_STRIKES, sfx } from '../src/shared/audio';

describe('Fore sounds', () => {
  it('has every golf clip in public/sfx/golf, small, and lists it in SOURCES.md', () => {
    const dir = resolve(import.meta.dirname, '../public/sfx/golf');
    const sources = readFileSync(resolve(dir, 'SOURCES.md'), 'utf8');
    for (const files of Object.values(GOLF_CLIPS)) {
      for (const f of files) {
        const file = resolve(dir, `${f}.mp3`);
        expect(existsSync(file), f).toBe(true);
        expect(readFileSync(file).length).toBeLessThan(20_000);
        expect(sources).toContain(`${f}.mp3`);
      }
    }
  });

  it('every strike plays recordings that exist', () => {
    for (const s of Object.values(GOLF_STRIKES)) {
      expect(GOLF_CLIPS[s.clips].length).toBeGreaterThan(0);
      expect(s.rate).toBeGreaterThan(0.5);
      expect(s.volume).toBeLessThanOrEqual(1);
    }
  });

  it('picks the strike by club, lie and how it was hit', () => {
    const h = HOLES[0];
    const from = { x: h.line[0].x, z: 0 };
    const far = { x: h.line[0].x, z: 230 };
    expect(strikeSound(planShot(h, from, 'tee', far), 'tee', 'perfect').kind).toBe('driver');
    expect(strikeSound(planShot(h, from, 'tee', far), 'tee', 'duff').kind).toBe('topped');
    const iron = planShot(h, from, 'fairway', { x: from.x, z: 150 });
    expect(strikeSound(iron, 'fairway', 'perfect').kind).toBe('iron');
    const chip = planShot(h, from, 'sand', { x: from.x, z: 30 });
    expect(strikeSound(chip, 'sand', 'perfect').kind).toBe('sand');
    const near = { x: h.pin.x, z: h.pin.z - 3 };
    const putt = planShot(h, near, 'green', h.pin);
    const s = strikeSound(putt, 'green', 'perfect');
    expect(s.kind).toBe('putt');
    expect(s.power).toBeGreaterThan(0);
    expect(s.power).toBeLessThan(0.5);
  });

  it('has the sounds in the shared kit, and the cheer waits for the cup', () => {
    expect(typeof sfx.golfStrike).toBe('function');
    expect(typeof sfx.cupDrop).toBe('function');
    expect(CHEER_AFTER_CUP).toBeGreaterThan(CUP_SOUND_DELAY + 0.2);
  });
});
