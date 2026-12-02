import type { MissPicture } from '../pictures';
import type { Fact } from '../topics';
import { createSightCardElement, createWordCardElement } from './card';

/** `?wordcard=off` in a dev build: no word cards (a word miss keeps the plain caption). */
export function devWordCard(): 'off' | null {
  if (!import.meta.env.DEV) return null;
  const value = new URLSearchParams(globalThis.location?.search ?? '').get('wordcard');
  return value === 'off' ? 'off' : null;
}

/**
 * The card that explains a missed word fact: the sight card for a sight-word fact (`fact.sight`),
 * else the meaning card. Null when it has neither (a math or other fact, a word without a meaning
 * yet) or the dev hook says off. It says nothing and starts at once.
 */
export function createWordCard(fact: Fact): MissPicture | null {
  if (devWordCard() === 'off') return null;
  const meaning = fact.meaning;
  const card = fact.sight
    ? createSightCardElement(fact.sight)
    : meaning
      ? createWordCardElement(meaning, fact.answer)
      : null;
  if (!card) return null;
  return {
    card,
    start: (onDone) => onDone(),
    update() {},
    stop() {},
  };
}
