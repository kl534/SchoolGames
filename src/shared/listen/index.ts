import './listen.css';
import { speak } from '../audio';
import { promptSpeech, type Fact } from '../topics';

/** Taps closer together than this are ignored. */
export const LISTEN_DEBOUNCE_MS = 400;

let button: HTMLButtonElement | null = null;
let current: Fact | null = null;
let lastTap = -Infinity;
let ownButton = false;

/**
 * For a game whose question bar already has its own 🔊 (it says `promptSpeech(fact)` for any
 * fact): the shared button stays hidden for the rest of the page, so only one speaker shows.
 * Pass false to show it again (tests).
 */
export function useOwnHearButton(own = true): void {
  ownButton = own;
  if (own) hideListenButton();
}

function onTap(event: Event): void {
  event.stopPropagation();
  event.preventDefault();
  if (event.type !== 'pointerdown' || !current) return;
  const now = performance.now();
  if (now - lastTap < LISTEN_DEBOUNCE_MS) return;
  lastTap = now;
  speak(promptSpeech(current));
}

function ensureButton(): HTMLButtonElement {
  if (!button || !button.isConnected) {
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'sg-listen';
    button.setAttribute('aria-label', 'Hear it again');
    button.textContent = '🔊';
    for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click']) {
      button.addEventListener(type, onTap);
    }
    document.body.appendChild(button);
  }
  return button;
}

/**
 * Shows the round hear-again button for a fact whose prompt is only heard (`fact.listen`) or a
 * baseball question read in full (`fact.play`); any
 * other fact hides it. Tapping it says the prompt again and nothing else (the tap goes no further,
 * so no game reads it as a swing or a kick). `showFactMap` / `hideFactMap` call this.
 */
export function showListenButton(fact: Fact): void {
  if (!(fact.listen || fact.play) || ownButton) {
    hideListenButton();
    return;
  }
  current = fact;
  lastTap = -Infinity;
  ensureButton().classList.add('is-shown');
}

export function hideListenButton(): void {
  current = null;
  button?.classList.remove('is-shown');
}
