// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { hideFactMap, showFactMap } from '../src/shared/maps';
import { drawDiamond } from '../src/shared/plays/draw';
import { arrowHead, basePath, SPOT_XY } from '../src/shared/plays/geometry';
import { createPlayMissCard, fitPlayText } from '../src/shared/plays';
import { hideListenButton } from '../src/shared/listen';
import { locationFact } from '../src/shared/topics/locations';
import { STATE_CAPITALS } from '../src/shared/topics/capitals';
import { mathFact } from '../src/shared/topics/math';
import { baseballDefense } from '../src/shared/topics/baseball';
import type { Fact, PlayDiagram } from '../src/shared/topics';

afterEach(() => {
  hideFactMap();
  hideListenButton();
  document.body.replaceChildren();
});

const playFact = baseballDefense.facts.find((f) => f.id === 'force-2nd')!;
const mapFact: Fact = locationFact(STATE_CAPITALS[0]);

describe('geometry', () => {
  it('runs first to third through second, and third to home in two points', () => {
    expect(basePath('first', 'third')).toEqual([SPOT_XY.first, SPOT_XY.second, SPOT_XY.third]);
    expect(basePath('third', 'home')).toHaveLength(2);
    expect(basePath('home', 'second')).toHaveLength(3);
    expect(basePath('SS', 'first')).toEqual([SPOT_XY.SS, SPOT_XY.first]);
  });

  it('draws an arrow head of three points with the tip at the target', () => {
    const head = arrowHead([0, 0], [100, 0], 10);
    expect(head).toHaveLength(3);
    expect(head[0]).toEqual([100, 0]);
    expect(head[1][0]).toBeLessThan(100);
    expect(head[1][1]).toBeCloseTo(-head[2][1]);
  });
});

describe('drawDiamond', () => {
  const diagram: PlayDiagram = {
    runners: ['first', 'second'],
    outs: 1,
    count: [3, 2],
    hit: { kind: 'ground', to: 'SS' },
    lit: ['CF'],
    show: { throws: [['SS', 'second']], moves: [['2B', 'second']] },
  };

  it('draws runners, outs, the count and the lit fielder in a question', () => {
    const svg = drawDiamond(diagram, 'question', 'x');
    expect(svg.querySelectorAll('.sg-play-runner')).toHaveLength(2);
    expect(svg.querySelectorAll('.sg-play-out.is-out')).toHaveLength(1);
    expect(svg.querySelectorAll('.sg-play-out')).toHaveLength(2);
    expect(svg.querySelector('.sg-play-count')!.textContent).toBe('B 3  S 2');
    expect(svg.querySelectorAll('.sg-play-fielder.is-lit')).toHaveLength(1);
    expect(svg.querySelectorAll('.sg-play-fielder')).toHaveLength(9);
    expect(svg.querySelectorAll('.sg-play-green')).toHaveLength(0);
  });

  it('draws one green arrow for a throw and one for a move in an answer', () => {
    const svg = drawDiamond(diagram, 'answer', 'x');
    expect(svg.querySelectorAll('.sg-play-arrow')).toHaveLength(2);
    expect(svg.querySelectorAll('.sg-play-fielder.is-moved')).toHaveLength(1);
    expect(svg.querySelectorAll('.sg-play-fielder.is-lit')).toHaveLength(0);
  });

  it('draws two runners 8 px apart when they share a spot', () => {
    const svg = drawDiamond({ runners: ['second', 'second'] }, 'question', 'x');
    const [a, b] = [...svg.querySelectorAll('.sg-play-runner')].map((c) =>
      Number(c.getAttribute('cx')),
    );
    expect(Math.abs(a - b)).toBe(8);
  });
});

describe('the play card', () => {
  it('shows for a play fact and hides again', () => {
    expect(showFactMap(playFact)).toBe(true);
    const card = document.querySelector('.sg-play')!;
    expect(card.classList.contains('is-shown')).toBe(true);
    expect(card.textContent).toContain(playFact.play!.question);
    expect(card.querySelector('svg')).not.toBeNull();
    hideFactMap();
    expect(card.classList.contains('is-shown')).toBe(false);
  });

  it('shows text only when the fact says so', () => {
    const fact = baseballDefense.facts[0];
    const textOnly: Fact = { ...fact, play: { ...fact.play!, diagram: { textOnly: true } } };
    showFactMap(textOnly);
    expect(document.querySelector('.sg-play svg')).toBeNull();
  });

  it('gives way to a map fact, and a miss of a play fact shows no question card', () => {
    showFactMap(playFact);
    expect(showFactMap(mapFact)).toBe(true);
    expect(document.querySelector('.sg-play')!.classList.contains('is-shown')).toBe(false);
    showFactMap(playFact);
    expect(showFactMap(playFact, {})).toBe(false);
    expect(document.querySelector('.sg-play')!.classList.contains('is-shown')).toBe(false);
  });

  it('shows the hear-again button for a play fact, not for a plain one', () => {
    showFactMap(playFact);
    const button = document.querySelector('.sg-listen')!;
    expect(button.classList.contains('is-shown')).toBe(true);
    expect(button.getAttribute('aria-label')).toBe('Hear it again');
    showFactMap(mathFact('add', 2, 3));
    expect(button.classList.contains('is-shown')).toBe(false);
  });

  it('fits text without a layout (no change when nothing overflows)', () => {
    const p = document.createElement('p');
    document.body.appendChild(p);
    fitPlayText(p);
    expect(p.style.fontSize).toBe('');
  });
});

describe('the play miss card', () => {
  it('holds the why and the answer diamond', () => {
    const picture = createPlayMissCard(playFact)!;
    expect(picture.card.element.textContent).toContain(playFact.play!.why);
    expect(picture.card.element.querySelector('svg')).not.toBeNull();
    let done = false;
    picture.start(() => (done = true));
    expect(done).toBe(true);
  });

  it('is null for a fact with no play', () => {
    expect(createPlayMissCard(mathFact('add', 2, 3))).toBeNull();
  });
});
