/**
 * Dev-only lab for the kid drawing (not part of the build). Query: `view=ask|miss|card|all|thumbs`.
 * `ask&part=femur&zoom=0..1` shows the question card over four dummy answers (zoom holds the
 * zoom part way); `miss&part=femur&wrong=Cranium` shows the miss picture; `card&topic=body-organ-jobs
 * &fact=heart-pumps` shows the job miss card over the green answer; `all&layer=bones` lists every
 * part lit in its own view, scrolling; `thumbs&layer=bones` shows the preview chips.
 */
import { drawBody, BODY_SHAPES, type BodyLayer } from '.';
import { factMapThumb, showFactMap } from '../maps';
import { createPlayMissCardElement } from '../plays';
import { seededRandom } from '../random';
import { createTapMarks } from '../tapmarks';
import { answerOptions, getTopic, type Fact } from '../topics';

const params = new URLSearchParams(location.search);
const view = params.get('view') ?? 'ask';
const layer: BodyLayer = params.get('layer') === 'organs' ? 'organs' : 'bones';
const part = params.get('part') ?? 'femur';
const defaultTopic = BODY_SHAPES[part]?.layer === 'organs' ? 'body-organs' : 'body-bones';
const topic = getTopic(params.get('topic') ?? defaultTopic) ?? getTopic(defaultTopic)!;
const fact: Fact = topic.facts.find((f) => f.id === (params.get('fact') ?? part)) ?? topic.facts[0];

const div = (className: string, text = ''): HTMLDivElement => {
  const node = document.createElement('div');
  node.className = className;
  if (text) node.textContent = text;
  return node;
};

const layerTopic = getTopic(layer === 'organs' ? 'body-organs' : 'body-bones')!;

if (view === 'all') {
  document.body.classList.add('all');
  const grid = document.getElementById('grid')!;
  for (const f of layerTopic.facts) {
    const cell = div('cell');
    const pair = div('pair');
    const shape = BODY_SHAPES[f.id];
    pair.append(
      drawBody(layer, { lit: f.id }, 'whole', ''),
      drawBody(layer, { lit: f.id }, shape.view, ''),
    );
    cell.append(div('id', `${f.id}: ${f.answer} (${shape.view})`), pair);
    grid.appendChild(cell);
  }
} else if (view === 'thumbs') {
  document.body.classList.add('thumbs');
  const box = document.getElementById('thumbs')!;
  for (const f of layerTopic.facts) box.appendChild(factMapThumb(f)!);
} else {
  const bar = document.getElementById('bar')!;
  bar.textContent = fact.prompt;
  const green = Math.min(Math.max(Number(params.get('green') ?? 2) || 0, 0), 3);
  const texts = answerOptions(topic, fact, 4, seededRandom(7)).filter((t) => t !== fact.answer);
  texts.splice(green, 0, fact.answer);
  const answers = document.getElementById('answers')!;
  const buttons = texts.map((text) => {
    const button = document.createElement('button');
    button.textContent = text;
    answers.appendChild(button);
    return button;
  });
  if (view === 'card') {
    const marks = createTapMarks();
    marks.show(buttons, green, [bar], undefined, createPlayMissCardElement(fact)!);
    const tick = () => {
      marks.update();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  } else if (view === 'miss') {
    showFactMap(fact, { wrong: params.get('wrong') ?? undefined });
  } else {
    const zoom = params.get('zoom');
    showFactMap(fact, undefined, zoom === null ? {} : { zoomAt: Number(zoom) });
  }
}
