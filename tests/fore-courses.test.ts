import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  COURSES,
  courseById,
  holesOf,
  parOf,
  slotOf,
  type CourseId,
} from '../src/games/fore/courses';
import { devStart } from '../src/games/fore/dev';
import { HOLES } from '../src/games/fore/course';
import { totalVsPar } from '../src/games/fore/rules';

describe('courses', () => {
  it('are the front nine, the back nine and all eighteen', () => {
    expect(COURSES.map((c) => c.id)).toEqual(['front', 'back', 'full']);
    expect(COURSES.map((c) => c.label)).toEqual(['Front 9', 'Back 9', 'Full 18']);
    expect(COURSES.map((c) => [c.first, c.last])).toEqual([
      [0, 8],
      [9, 17],
      [0, 17],
    ]);
    expect(HOLES).toHaveLength(18);
  });

  it('look up by id', () => {
    for (const c of COURSES) expect(courseById(c.id)).toBe(c);
  });

  it('list their holes in order', () => {
    expect(holesOf(courseById('front'))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(holesOf(courseById('back'))).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17]);
    expect(holesOf(courseById('full'))).toHaveLength(18);
    expect(holesOf(courseById('full'))[17]).toBe(17);
  });

  it('are par 36, 36 and 72', () => {
    expect(COURSES.map(parOf)).toEqual([36, 36, 72]);
    // A round of pars is level against each course's own par.
    for (const c of COURSES) {
      const pars = holesOf(c).map((i) => HOLES[i].par);
      expect(totalVsPar(pars, pars)).toBe(0);
    }
  });

  it('keep the front nine best under the old key and the others under their own', () => {
    expect(slotOf(courseById('front'))).toBeUndefined();
    expect(slotOf(courseById('back'))).toBe('back');
    expect(slotOf(courseById('full'))).toBe('full');
  });
});

describe('devStart', () => {
  afterEach(() => vi.unstubAllGlobals());
  const at = (search: string) => {
    vi.stubGlobal('location', { search });
    return devStart();
  };
  const pars = (from: number, to: number) => HOLES.slice(from, to).map((h) => h.par);

  it('starts on the Back 9 for ?hole=12, with the two holes before it at par', () => {
    const start = at('?hole=12');
    expect(start.course?.id).toBe('back');
    expect(start.hole).toBe(11);
    expect(start.scores).toEqual(pars(9, 11));
  });

  it('starts on the Front 9 for a hole from 1 to 9', () => {
    const start = at('?hole=4');
    expect(start.course?.id).toBe('front');
    expect(start.hole).toBe(3);
    expect(start.scores).toEqual(pars(0, 3));
  });

  it('fills holes 1 to 11 as par for ?course=full&hole=12', () => {
    const start = at('?course=full&hole=12');
    expect(start.course?.id).toBe('full');
    expect(start.hole).toBe(11);
    expect(start.scores).toEqual(pars(0, 11));
    expect(start.scores).toHaveLength(11);
  });

  it('moves the total with ?card', () => {
    const start = at('?course=full&hole=14&card=2');
    expect(totalVsPar(start.scores, pars(0, 13))).toBe(2);
  });

  it('plays a named course from its first hole', () => {
    for (const id of ['front', 'back', 'full'] as CourseId[]) {
      const start = at(`?course=${id}`);
      expect(start.course?.id).toBe(id);
      expect(start.hole).toBe(courseById(id).first);
      expect(start.scores).toEqual([]);
    }
  });

  it('shows the course card on a plain page, for ?picker=1 and with no hook', () => {
    expect(at('').course).toBeNull();
    expect(at('?gfx=medium').course).toBeNull();
    expect(at('?course=full&picker=1').course).toBeNull();
    // Another dev hook skips the card and plays the Front 9.
    expect(at('?lie=green').course?.id).toBe('front');
    expect(at('?holes=ok').course?.id).toBe('front');
  });
});
