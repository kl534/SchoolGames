import './plays.css';
import { drawBody } from '../body';
import type { TapCard } from '../tapmarks';
import type { MissPicture } from '../pictures';
import type { Fact } from '../topics';
import { FIT_SCALES } from '../wordcard/card';
import { drawDiamond } from './draw';

export { drawDiamond } from './draw';

let overlay: HTMLDivElement | null = null;
let listening = false;

function ensureOverlay(): HTMLDivElement {
  if (!overlay || !overlay.isConnected) {
    overlay = document.createElement('div');
    overlay.className = 'sg-play';
    overlay.setAttribute('aria-hidden', 'true');
    document.body.appendChild(overlay);
  }
  if (!listening) {
    listening = true;
    window.addEventListener('resize', () => {
      const text = overlay?.querySelector<HTMLElement>('.sg-play-text');
      if (text) fitPlayText(text);
    });
  }
  return overlay;
}

/**
 * Makes a card's text fit: while it overflows its box, the font drops 1 px at a time down to
 * `min`. Starts again from the stylesheet's size, so it also grows back after a resize.
 */
export function fitPlayText(node: HTMLElement, min = 13): void {
  node.style.fontSize = '';
  let size = parseFloat(getComputedStyle(node).fontSize) || min;
  while (node.scrollHeight > node.clientHeight + 1 && size > min) {
    size -= 1;
    node.style.fontSize = `${size}px`;
  }
}

/**
 * Shows the centre card for a fact with `play`: the full question and, unless the fact has no
 * diagram or is `textOnly`, the drawn diamond. Returns false (and hides the card) for any other
 * fact. `showFactMap` calls this, so every game shows it without change.
 */
export function showPlayCard(fact: Fact): boolean {
  const play = fact.play;
  if (!play) {
    hidePlayCard();
    return false;
  }
  const box = ensureOverlay();
  const text = document.createElement('p');
  text.className = 'sg-play-text';
  text.textContent = play.question;
  const diagram = play.diagram;
  const drawn = diagram && !diagram.textOnly;
  box.classList.toggle('is-textonly', !drawn);
  box.replaceChildren(
    ...(drawn ? [drawDiamond(diagram, 'question', 'sg-play-svg'), text] : [text]),
  );
  // Reflow so a card shown right after a hide still fades in.
  void box.offsetWidth;
  box.classList.add('is-shown');
  fitPlayText(text);
  return true;
}

/** Fades the question card out; safe to call any time. */
export function hidePlayCard(): void {
  overlay?.classList.remove('is-shown');
}

/** `?playcard=off` in a dev build: no play miss cards (a play miss keeps the plain caption). */
export function devPlayCard(): 'off' | null {
  if (!import.meta.env.DEV) return null;
  const value = new URLSearchParams(globalThis.location?.search ?? '').get('playcard');
  return value === 'off' ? 'off' : null;
}

const MIN_WIDTH = 220;
/** The play card may be wider than the word card: the green arrows need the room. */
export const PLAY_CARD_MAX_WIDTH = 560;
/** Below this width the diagram sits above the why instead of beside it. */
const STACK_BELOW = 460;
/** Shares of the card the diagram may take, biggest first. */
const SHARES = [46, 40, 34, 28];

/** The miss card's element: the right play drawn small, and the why beside it. */
export function createPlayMissCardElement(fact: Fact): TapCard | null {
  const play = fact.play;
  if (!play) return null;
  const card = document.createElement('div');
  card.className = 'sg-wc-card is-play';
  card.setAttribute('role', 'note');
  const body = !play.diagram && play.body;
  const drawn = play.diagram
    ? drawDiamond(play.diagram, 'answer', 'sg-play-mini')
    : body
      ? drawBody(body.layer, { right: body.parts }, 'whole', 'sg-play-mini is-body')
      : null;
  if (drawn) card.appendChild(drawn);
  const why = document.createElement('p');
  why.className = 'sg-play-why';
  why.textContent = play.why;
  card.appendChild(why);
  if (!drawn) card.classList.add('is-whyonly');
  return {
    element: card,
    fit(maxWidth, maxHeight) {
      const width = Math.min(Math.max(maxWidth, MIN_WIDTH), PLAY_CARD_MAX_WIDTH);
      card.style.width = `${width}px`;
      const stacked = width < STACK_BELOW && !!drawn;
      card.classList.toggle('is-stacked', stacked);
      const shares = stacked ? [78, 64, 50, 40] : SHARES;
      for (const share of shares) {
        card.style.setProperty('--sg-play-share', `${share}%`);
        const fits = FIT_SCALES.some((scale) => {
          card.style.setProperty('--sg-wc-scale', String(scale));
          return card.offsetHeight <= maxHeight;
        });
        if (fits) return;
      }
    },
  };
}

/**
 * The card that explains a missed baseball fact: the right play drawn in green and the why. Null
 * for a fact without `play` or when the dev hook says off. It says nothing and starts at once.
 */
export function createPlayMissCard(fact: Fact): MissPicture | null {
  if (devPlayCard() === 'off') return null;
  const card = createPlayMissCardElement(fact);
  if (!card) return null;
  return {
    card,
    start: (onDone) => onDone(),
    update() {},
    stop() {},
  };
}
