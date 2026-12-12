// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showWorldPicker } from '../src/games/goblin-siege/world-picker';
import { WORLDS } from '../src/games/goblin-siege/worlds';

// jsdom has no layout, so no scrollIntoView.
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => document.body.replaceChildren());

describe('the world picker', () => {
  it('shows every world, with the ones not reached yet locked', () => {
    const onPick = vi.fn();
    showWorldPicker({ open: 3, current: 2, currentFort: 24, onPick });
    const cards = [...document.querySelectorAll<HTMLButtonElement>('.gs-world')];
    expect(cards).toHaveLength(WORLDS.length);
    cards.forEach((card, i) => {
      expect(card.disabled, `world ${i + 1}`).toBe(i >= 3);
      expect(card.classList.contains('locked'), `world ${i + 1}`).toBe(i >= 3);
    });
    expect(cards[2].classList.contains('current')).toBe(true);
    expect(cards[2].textContent).toContain('Fort 25');
    expect(cards[3].textContent).toContain('Locked');
    expect(cards[3].getAttribute('aria-label')).toContain('locked');
  });

  it('starts an open world on a tap and ignores a tap on a locked one', () => {
    const onPick = vi.fn();
    showWorldPicker({ open: 2, current: 1, currentFort: 12, onPick });
    const cards = [...document.querySelectorAll<HTMLButtonElement>('.gs-world')];
    cards[5].click();
    expect(onPick).not.toHaveBeenCalled();
    expect(document.querySelector('.gs-picker')).not.toBeNull();
    cards[0].click();
    expect(onPick).toHaveBeenCalledWith(0);
    expect(document.querySelector('.gs-picker')).toBeNull();
  });
});
