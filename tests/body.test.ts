// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { BODY_SHAPES, BODY_VIEWS } from '../src/shared/body/body-data';
import { bodyMissView, bodyPartByName, drawBody, drawBodyInset } from '../src/shared/body';
import { factMapThumb, hideFactMap, showFactMap } from '../src/shared/maps';
import { createPlayMissCardElement } from '../src/shared/plays';
import { seededRandom } from '../src/shared/random';
import { BONES } from '../src/shared/topics/body/bones';
import { ORGANS } from '../src/shared/topics/body/organs';
import { BONE_JOB_ROWS } from '../src/shared/topics/body/bone-jobs';
import { ORGAN_JOB_ROWS } from '../src/shared/topics/body/organ-jobs';
import { bodyBoneJobs, bodyBones, bodyOrganJobs, bodyOrgans } from '../src/shared/topics/body';
import { SCIENCE_TOPICS } from '../src/shared/topics/science';
import { stateLocations } from '../src/shared/topics/locations';
import { answerOptions, validateTopic, type Fact, type Topic } from '../src/shared/topics';
import { runs } from './helpers/full';

const NAME_TOPICS: [Topic, 'organs' | 'bones', typeof ORGANS][] = [
  [bodyOrgans, 'organs', ORGANS],
  [bodyBones, 'bones', BONES],
];
const JOB_TOPICS: [Topic, 'organs' | 'bones', typeof ORGAN_JOB_ROWS][] = [
  [bodyOrganJobs, 'organs', ORGAN_JOB_ROWS],
  [bodyBoneJobs, 'bones', BONE_JOB_ROWS],
];

const fact = (topic: Topic, id: string): Fact => topic.facts.find((f) => f.id === id)!;

afterEach(() => {
  hideFactMap();
  document.body.innerHTML = '';
});

describe('the Science topics', () => {
  it('are four valid topics under Science, with the agreed counts and order', () => {
    expect(SCIENCE_TOPICS.map((t) => t.id)).toEqual([
      'body-organs',
      'body-organ-jobs',
      'body-bones',
      'body-bone-jobs',
    ]);
    expect(SCIENCE_TOPICS.map((t) => t.facts.length)).toEqual([14, 19, 18, 16]);
    for (const topic of SCIENCE_TOPICS) {
      expect(topic.subject).toBe('Science');
      expect(validateTopic(topic)).toEqual([]);
    }
    expect(bodyOrgans.facts[0].id).toBe('brain');
    expect(bodyBones.facts[0].id).toBe('cranium');
    expect(bodyOrganJobs.facts[0].id).toBe('heart-pumps');
    expect(bodyBoneJobs.facts[0].id).toBe('cranium-protects');
  });

  it('ask every part of each layer exactly once, and only parts that exist in it', () => {
    for (const [, layer, rows] of NAME_TOPICS) {
      const inLayer = Object.keys(BODY_SHAPES)
        .filter((id) => BODY_SHAPES[id].layer === layer)
        .sort();
      expect(rows.map((r) => r.part).sort()).toEqual(inLayer);
      for (const row of rows) {
        for (const near of row.near) {
          expect(inLayer).toContain(near);
          expect(near).not.toBe(row.part);
        }
      }
    }
    for (const [, layer, rows] of JOB_TOPICS) {
      for (const row of rows) {
        for (const part of row.parts ?? []) expect(BODY_SHAPES[part]?.layer).toBe(layer);
      }
    }
  });

  it('keep lines short, and a job question never holds its answer', () => {
    for (const topic of SCIENCE_TOPICS) {
      for (const f of topic.facts) {
        expect(f.prompt.length).toBeLessThanOrEqual(24);
        expect(f.answer.length).toBeLessThanOrEqual(20);
      }
    }
    for (const [, , rows] of JOB_TOPICS) {
      for (const row of rows) {
        expect(row.say.length).toBeLessThanOrEqual(80);
        for (const wrong of row.wrong) expect(wrong.length).toBeLessThanOrEqual(20);
        expect(new Set([row.answer, ...row.wrong]).size).toBe(4);
        expect(row.question.toLowerCase()).not.toContain(row.answer.toLowerCase());
      }
    }
  });

  it('say the part, its everyday name and its job', () => {
    expect(fact(bodyBones, 'femur').spokenStatement).toBe(
      'This is the femur, your thigh bone. It is the longest bone in your body.',
    );
    expect(fact(bodyBones, 'femur').statement).toBe('Femur (thigh bone)');
    expect(fact(bodyOrgans, 'heart').statement).toBe('Heart');
    expect(fact(bodyOrgans, 'heart').spokenStatement).toBe(
      'This is the heart. It pumps blood around your whole body.',
    );
    expect(fact(bodyOrgans, 'lungs').spokenStatement).toMatch(/^These are the lungs\. They fill/);
    expect(fact(bodyOrgans, 'heart').wrongLines?.Lungs).toBe('Those are the lungs.');
    expect(fact(bodyOrgans, 'lungs').wrongLines?.Liver).toBe("That's the liver.");
    for (const [topic] of NAME_TOPICS) {
      for (const f of topic.facts) {
        const others = topic.facts.filter((o) => o !== f).map((o) => o.answer);
        expect(Object.keys(f.wrongLines ?? {}).sort()).toEqual(others.sort());
      }
    }
  });

  it('gives a job fact its question, why and green parts', () => {
    const f = fact(bodyOrganJobs, 'heart-pumps');
    expect(f.spokenPrompt).toBe('Which organ pumps blood around your whole body?');
    expect(f.spokenStatement).toBe(`${f.statement} ${f.play!.why}`);
    expect(f.play!.body).toEqual({ layer: 'organs', parts: ['heart'] });
    expect(fact(bodyOrganJobs, 'digestion-starts').play!.body).toBeUndefined();
  });

  it('offer four distinct options: one near neighbour, two from another view', () => {
    const seeds = runs(200, 20);
    for (const [topic, , rows] of NAME_TOPICS) {
      for (const f of topic.facts) {
        const row = rows.find((r) => r.part === f.id)!;
        const byName = new Map(rows.map((r) => [r.name, r]));
        for (let seed = 1; seed <= seeds; seed++) {
          const options = answerOptions(topic, f, 4, seededRandom(seed));
          expect(new Set(options).size).toBe(4);
          expect(options).toContain(f.answer);
          const wrong = options.filter((o) => o !== f.answer).map((o) => byName.get(o)!);
          expect(wrong.filter((w) => row.near.includes(w.part))).toHaveLength(1);
          const own = BODY_SHAPES[row.part].view;
          const far = wrong.filter((w) => !row.near.includes(w.part));
          for (const w of far) expect(BODY_SHAPES[w.part].view).not.toBe(own);
        }
      }
    }
  });
});

describe('the drawing', () => {
  it('has every ring centre inside its view, and square views inside 0..400', () => {
    for (const [id, [x, y, w, h]] of Object.entries(BODY_VIEWS)) {
      expect(w, id).toBe(h);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + w).toBeLessThanOrEqual(400);
      expect(y + h).toBeLessThanOrEqual(400);
    }
    for (const [id, shape] of Object.entries(BODY_SHAPES)) {
      const [x, y, w, h] = BODY_VIEWS[shape.view];
      const [cx, cy] = shape.ring;
      expect(cx, id).toBeGreaterThanOrEqual(x);
      expect(cx, id).toBeLessThanOrEqual(x + w);
      expect(cy, id).toBeGreaterThanOrEqual(y);
      expect(cy, id).toBeLessThanOrEqual(y + h);
    }
  });

  it('picks the miss view so both parts are on screen', () => {
    expect(bodyMissView('femur', 'tibia')).toBe('leg');
    expect(bodyMissView('femur', 'cranium')).toBe('whole');
    expect(bodyMissView('femur')).toBe('leg');
  });

  it('finds a part by its shown name, only in its layer', () => {
    expect(bodyPartByName('bones', 'Femur')).toBe('femur');
    expect(bodyPartByName('organs', 'Small intestine')).toBe('small-intestine');
    expect(bodyPartByName('organs', 'Femur')).toBeUndefined();
  });

  it('draws marked parts last, and rings only where they help', () => {
    const svg = drawBody('bones', { right: ['patella'], wrong: 'radius' }, 'whole', 'x');
    const parts = [...svg.querySelectorAll('[data-part]:not(circle)')];
    expect(
      parts
        .slice(-2)
        .map((p) => p.getAttribute('data-part'))
        .sort(),
    ).toEqual(['patella', 'radius']);
    expect(svg.querySelectorAll('.sg-body-part').length).toBe(parts.length);
    const rings = [...svg.querySelectorAll('.sg-body-ring')].map((r) =>
      r.getAttribute('data-part'),
    );
    expect(rings).toContain('patella');
    // Thin forearm bones get a ring too (RING_MAX), so a miss on them can be found.
    const forearm = drawBody('bones', { right: ['radius'], wrong: 'ulna' }, 'whole', 'x');
    const forearmRings = [...forearm.querySelectorAll('.sg-body-ring')];
    expect(forearmRings.map((r) => r.getAttribute('data-part')).sort()).toEqual(['radius', 'ulna']);
    expect(svg.classList.contains('is-far')).toBe(true);
    expect(
      drawBody('bones', { lit: 'femur' }, 'leg', 'x').querySelector('.sg-body-ring'),
    ).toBeNull();
    expect(svg.getAttribute('aria-label')).toBe('Drawing of the bones');
  });

  it('draws the inset with a dot per marked part', () => {
    const inset = drawBodyInset({ right: ['femur'], wrong: 'cranium' }, 'whole', 'x');
    expect(inset.querySelectorAll('.sg-body-inset-dot').length).toBe(2);
    expect(inset.querySelector('.sg-body-inset-frame')).not.toBeNull();
  });
});

describe('the cards', () => {
  const overlay = (): HTMLElement => document.querySelector<HTMLElement>('.sg-factmap')!;
  const view = (): string =>
    overlay().querySelector('svg.sg-factmap-svg')!.getAttribute('viewBox')!;

  it('shows a question with one lit part and no answer text', () => {
    const f = fact(bodyBones, 'femur');
    expect(showFactMap(f, undefined, { zoomAt: 0 })).toBe(true);
    expect(overlay().classList.contains('is-body')).toBe(true);
    expect(overlay().querySelectorAll('.is-lit.sg-body-part')).toHaveLength(1);
    expect(overlay().querySelector('.is-right')).toBeNull();
    expect(overlay().textContent).not.toMatch(/femur/i);
    expect(overlay().innerHTML).not.toMatch(/aria-label="[^"]*femur/i);
    expect(view()).toBe(BODY_VIEWS.whole.join(' '));
    expect(overlay().querySelector('.sg-body-ring')).not.toBeNull();
  });

  it('ends a zoom at the part view', () => {
    showFactMap(fact(bodyBones, 'femur'), undefined, { zoomAt: 1 });
    expect(view()).toBe(BODY_VIEWS.leg.join(' '));
    showFactMap(fact(bodyBones, 'carpals'), undefined, { zoomAt: 0.5 });
    const width = Number(view().split(' ')[2]);
    expect(width).toBeLessThan(400);
    expect(width).toBeGreaterThan(BODY_VIEWS.hand[2]);
  });

  it('shows a miss with one right part and one wrong part', () => {
    showFactMap(fact(bodyBones, 'patella'), { wrong: 'Radius' });
    expect(overlay().querySelectorAll('.sg-factmap-svg .is-right.sg-body-part')).toHaveLength(1);
    expect(overlay().querySelectorAll('.sg-factmap-svg .is-wrong.sg-body-part')).toHaveLength(1);
    expect(view()).toBe(BODY_VIEWS.whole.join(' '));
    showFactMap(fact(bodyOrgans, 'stomach'), { wrong: 'Liver' });
    expect(view()).toBe(BODY_VIEWS.belly.join(' '));
    expect(overlay().querySelector('.sg-factmap-inset')).not.toBeNull();
  });

  it('drops is-body when a state is shown next', () => {
    showFactMap(fact(bodyBones, 'femur'), undefined, { zoomAt: 1 });
    showFactMap(stateLocations.facts[0]);
    expect(overlay().classList.contains('is-body')).toBe(false);
    expect(overlay().querySelector('.sg-factmap-inset')).toBeNull();
  });

  it('makes a thumb with the name and the everyday name', () => {
    const thumb = factMapThumb(fact(bodyBones, 'femur'))!;
    expect(thumb.querySelector('.sg-mapthumb-name')?.textContent).toBe('Femur');
    expect(thumb.querySelector('.sg-mapthumb-note')?.textContent).toBe('thigh bone');
    expect(thumb.querySelector('svg')).not.toBeNull();
    expect(factMapThumb(fact(bodyOrgans, 'heart'))!.querySelector('.sg-mapthumb-note')).toBeNull();
  });

  it('shows a job question as text with no drawing', () => {
    expect(showFactMap(fact(bodyOrganJobs, 'heart-pumps'))).toBe(true);
    const card = document.querySelector('.sg-play')!;
    expect(card.textContent).toContain('Which organ pumps blood');
    expect(card.querySelector('svg')).toBeNull();
  });

  it('draws the green part on a job miss card, and the why alone when there is none', () => {
    const card = createPlayMissCardElement(fact(bodyOrganJobs, 'heart-pumps'))!;
    expect(card.element.querySelectorAll('svg.sg-play-mini .is-right.sg-body-part')).toHaveLength(
      1,
    );
    expect(card.element.textContent).toContain('strong muscle');
    const plain = createPlayMissCardElement(fact(bodyOrganJobs, 'digestion-starts'))!;
    expect(plain.element.querySelector('svg')).toBeNull();
    expect(plain.element.textContent).toContain('teeth');
  });
});
