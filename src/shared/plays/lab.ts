/**
 * Dev-only lab for the play card (not part of the build). Query: `topic=<id>` (default
 * `baseball-defense`), `fact=<id>` (default the topic's first), `view=question|miss|all`.
 * `question` shows the centre card over four dummy answers; `miss` shows the miss card over the
 * green answer; `all` lists every fact of the topic as its question diagram and its answer diagram
 * side by side, scrolling.
 */
import { drawDiamond, createPlayMissCardElement, showPlayCard } from '.';
import { seededRandom } from '../random';
import { createTapMarks } from '../tapmarks';
import { answerOptions, getTopic, type Fact } from '../topics';

const params = new URLSearchParams(location.search);
const view = params.get('view') ?? 'question';
const topic = getTopic(params.get('topic') ?? 'baseball-defense') ?? getTopic('baseball-defense')!;
const fact: Fact = topic.facts.find((f) => f.id === params.get('fact')) ?? topic.facts[0];

const div = (className: string, text = ''): HTMLDivElement => {
  const node = document.createElement('div');
  node.className = className;
  if (text) node.textContent = text;
  return node;
};

if (view === 'all') {
  document.body.classList.add('all');
  const grid = document.getElementById('grid')!;
  for (const f of topic.facts) {
    const play = f.play!;
    const cell = div('cell');
    const pair = div('pair');
    const diagram = play.diagram;
    if (diagram && !diagram.textOnly) pair.appendChild(drawDiamond(diagram, 'question', ''));
    else pair.appendChild(div('textonly', 'text only'));
    pair.appendChild(diagram ? drawDiamond(diagram, 'answer', '') : div('textonly', 'no diagram'));
    cell.append(
      div('id', `${f.id}: ${f.answer}`),
      div('q', play.question),
      pair,
      div('why', play.why),
    );
    grid.appendChild(cell);
  }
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
  if (view === 'miss') {
    const marks = createTapMarks();
    marks.show(buttons, green, [bar], undefined, createPlayMissCardElement(fact)!);
    const tick = () => {
      marks.update();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  } else {
    showPlayCard(fact);
  }
}
