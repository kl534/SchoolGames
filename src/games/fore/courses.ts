/** The three courses a round can be played on. Pure: no DOM, no three.js. */
import { HOLES } from './course';

export type CourseId = 'front' | 'back' | 'full';

export interface Course {
  id: CourseId;
  label: 'Front 9' | 'Back 9' | 'Full 18';
  /** 0-based HOLES indices, first and last, inclusive. */
  first: number;
  last: number;
}

export const COURSES: readonly Course[] = [
  { id: 'front', label: 'Front 9', first: 0, last: 8 },
  { id: 'back', label: 'Back 9', first: 9, last: 17 },
  { id: 'full', label: 'Full 18', first: 0, last: 17 },
];

export const courseById = (id: CourseId): Course => COURSES.find((c) => c.id === id) ?? COURSES[0];

/** The HOLES indices a course plays, in order. */
export const holesOf = (c: Course): number[] =>
  Array.from({ length: c.last - c.first + 1 }, (_, i) => c.first + i);

/** The course's par: 36, 36 or 72. */
export const parOf = (c: Course): number => holesOf(c).reduce((sum, i) => sum + HOLES[i].par, 0);

/** Score slot for the best: the front nine keeps the old key (carry-over). */
export const slotOf = (c: Course): string | undefined => (c.id === 'front' ? undefined : c.id);
