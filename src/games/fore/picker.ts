/** The course card: Front 9, Back 9 or Full 18, shown over the course view before a round. */
import { COURSES, parOf, type Course, type CourseId } from './courses';

const SMALL: Record<CourseId, string> = {
  front: 'Holes 1–9',
  back: 'Holes 10–18',
  full: 'Holes 1–18 · long',
};

/**
 * Shows the card; `onPick` gets the course tapped. `last` is the previous round's pick (it gets a
 * yellow border) or null. Returns a dispose that removes the card.
 */
export function showCoursePicker(last: CourseId | null, onPick: (c: Course) => void): () => void {
  const panel = document.createElement('div');
  panel.className = 'fg-picker';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Which course today?');
  const title = document.createElement('div');
  title.className = 'fg-picker-title';
  title.textContent = 'Fore!';
  const ask = document.createElement('div');
  ask.className = 'fg-picker-ask';
  ask.textContent = 'Which course today?';
  panel.append(title, ask);

  let done = false;
  const unbind: (() => void)[] = [];
  for (const course of COURSES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'fg-course';
    button.dataset.course = course.id;
    if (course.id === last) button.classList.add('last');
    const label = document.createElement('span');
    label.className = 'fg-course-label';
    label.textContent = course.label;
    const par = document.createElement('span');
    par.className = 'fg-course-par';
    par.textContent = `Par ${parOf(course)}`;
    const small = document.createElement('span');
    small.className = 'fg-course-small';
    small.textContent = SMALL[course.id];
    button.append(label, par, small);
    const pick = () => {
      if (done) return;
      done = true;
      onPick(course);
    };
    const onUp = (e: PointerEvent) => {
      if (e.isPrimary && e.button === 0) pick();
    };
    // Keyboard activation fires a click with detail 0; a pointer click was handled on release.
    const onClick = (e: MouseEvent) => {
      if (e.detail === 0) pick();
    };
    const stop = (e: Event) => e.stopPropagation();
    button.addEventListener('pointerdown', stop);
    button.addEventListener('pointerup', onUp);
    button.addEventListener('click', onClick);
    unbind.push(() => {
      button.removeEventListener('pointerdown', stop);
      button.removeEventListener('pointerup', onUp);
      button.removeEventListener('click', onClick);
    });
    panel.append(button);
  }
  document.body.append(panel);
  return () => {
    unbind.forEach((fn) => fn());
    panel.remove();
  };
}
