/**
 * The world picker shown before a run: a card for every world. The worlds reached can be tapped and
 * start there; the ones not reached yet are shown greyed out with a lock and cannot be picked.
 */
import { FORTS_PER_WORLD, WORLDS } from './worlds';

export interface WorldPicker {
  dispose(): void;
}

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

export function showWorldPicker(options: {
  /** How many worlds the player may start in (the first `open` of `WORLDS`). */
  open: number;
  /** The world of the saved fort: its card is marked and says which fort it goes on from. */
  current: number;
  /** The saved fort (0-based), shown on the current world's card. */
  currentFort: number;
  onPick: (world: number) => void;
}): WorldPicker {
  const root = document.createElement('div');
  root.className = 'gs-picker';
  const title = document.createElement('h1');
  title.className = 'gs-picker-title';
  title.textContent = 'Pick a world';
  const cards = document.createElement('div');
  cards.className = 'gs-picker-cards';
  root.append(title, cards);

  WORLDS.forEach((world, i) => {
    const locked = i >= options.open;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'gs-world';
    card.classList.toggle('current', i === options.current && !locked);
    card.classList.toggle('locked', locked);
    card.disabled = locked;
    card.style.setProperty('--sky', hex(world.sky));
    card.style.setProperty('--ground', hex(world.ground));
    const number = document.createElement('span');
    number.className = 'gs-world-number';
    number.textContent = `World ${i + 1}`;
    const name = document.createElement('span');
    name.className = 'gs-world-name';
    name.textContent = world.name;
    const forts = document.createElement('span');
    forts.className = 'gs-world-forts';
    forts.textContent = locked
      ? '🔒 Locked'
      : i === options.current
        ? `▶ Fort ${options.currentFort + 1}`
        : `Forts ${i * FORTS_PER_WORLD + 1}–${(i + 1) * FORTS_PER_WORLD}`;
    if (locked) card.setAttribute('aria-label', `World ${i + 1}, ${world.name}: locked`);
    card.append(number, name, forts);
    if (!locked) {
      card.addEventListener('click', () => {
        root.remove();
        options.onPick(i);
      });
    }
    cards.appendChild(card);
  });

  document.body.appendChild(root);
  root.querySelector<HTMLElement>('.gs-world.current')?.scrollIntoView({ block: 'center' });
  return { dispose: () => root.remove() };
}
