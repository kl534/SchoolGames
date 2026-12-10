import { playTopic, type PlayRow } from './rows';

const rows: PlayRow[] = [
  {
    id: 'ss-number',
    prompt: 'Which position?',
    question: 'In the scorebook, every position has a number. Which position is number 6?',
    answer: 'Shortstop',
    wrong: ['Second baseman', 'Third baseman', 'Center fielder'],
    say: 'Number 6 in the scorebook is the shortstop.',
    why: 'Pitcher is 1, catcher 2, first base 3, second base 4, third base 5 and shortstop 6. Left, center and right field are 7, 8 and 9.',
    diagram: { textOnly: true, show: { marks: ['SS'] } },
  },
  {
    id: '2b-number',
    prompt: 'Which position?',
    question: 'In the scorebook, which position is number 4?',
    answer: 'Second baseman',
    wrong: ['Shortstop', 'First baseman', 'Left fielder'],
    say: 'Number 4 in the scorebook is the second baseman.',
    why: 'Count around the infield: pitcher 1, catcher 2, first base 3, second base 4. The shortstop is 6, not 4.',
    diagram: { textOnly: true, show: { marks: ['2B'] } },
  },
  {
    id: 'cf-number',
    prompt: 'Which position?',
    question: 'In the scorebook, which position is number 8?',
    answer: 'Center fielder',
    wrong: ['Right fielder', 'Left fielder', 'Shortstop'],
    say: 'Number 8 in the scorebook is the center fielder.',
    why: 'The outfield goes 7, 8, 9 from left to right: left field 7, center field 8, right field 9.',
    diagram: { textOnly: true, show: { marks: ['CF'] } },
  },
  {
    id: 'ss-where',
    prompt: 'Which position?',
    question: 'Which player plays between second base and third base?',
    answer: 'Shortstop',
    wrong: ['Second baseman', 'Third baseman', 'Pitcher'],
    say: 'The shortstop plays between second and third base.',
    why: 'The shortstop covers the gap on the left side of the infield. The second baseman plays between first and second.',
    diagram: { textOnly: true, show: { marks: ['SS'] } },
  },
  {
    id: 'catcher-signs',
    prompt: 'Which position?',
    question: 'Which player gives the pitcher the sign for each pitch?',
    answer: 'Catcher',
    wrong: ['First baseman', 'Shortstop', 'Center fielder'],
    say: 'The catcher gives the pitcher the signs.',
    why: 'The catcher squats behind the plate and shows the sign with their fingers, where only the pitcher can see it.',
    diagram: { textOnly: true, show: { marks: ['C'] } },
  },
  {
    id: 'cf-boss',
    prompt: 'Whose ball?',
    question:
      'A fly ball goes between the center fielder and the left fielder. Both call for it. Who should catch it?',
    answer: 'Center fielder',
    wrong: ['Left fielder', 'Shortstop', 'Third baseman'],
    say: 'On a fly ball between them, the center fielder takes it.',
    why: 'The center fielder is the captain of the outfield. When the center fielder calls it, everyone else backs off.',
    diagram: { hit: { kind: 'fly', to: 'LC-gap' }, lit: ['CF', 'LF'], show: { marks: ['CF'] } },
  },
  {
    id: 'of-over-if',
    prompt: 'Whose ball?',
    question:
      'A pop fly drops between the shortstop running back and the left fielder running in. Both call for it. Whose ball is it?',
    answer: 'Left fielder',
    wrong: ['Shortstop', 'Third baseman', 'Pitcher'],
    say: 'The left fielder, running in, takes it over the shortstop.',
    why: 'An outfielder running in has the ball in front of them, which is much easier than an infielder running back. Outfielders get it.',
    diagram: { hit: { kind: 'pop', to: 'shallow-LF' }, lit: ['SS', 'LF'], show: { marks: ['LF'] } },
  },
  {
    id: '3b-over-c',
    prompt: 'Whose ball?',
    question:
      'A pop-up goes up near the third base line, between the catcher and the third baseman. Who should catch it?',
    answer: 'Third baseman',
    wrong: ['Catcher', 'Pitcher', 'Shortstop'],
    say: 'The third baseman takes a pop-up over the catcher.',
    why: 'Pop-ups spin back toward the field and are hard to catch in a mask. Infielders take pop-ups over the catcher when they can reach them.',
    diagram: { hit: { kind: 'pop', to: 'foul-3B' }, lit: ['C', '3B'], show: { marks: ['3B'] } },
  },
  {
    id: 'p-covers-1st',
    prompt: 'Who covers?',
    question:
      'A ground ball is hit to the right side. The first baseman runs to his right to get it. Who runs to cover first base?',
    answer: 'Pitcher',
    wrong: ['Second baseman', 'Catcher', 'Right fielder'],
    say: 'On a ball hit to the right side, the pitcher covers first base.',
    why: "On every ball hit to the right side, the pitcher breaks toward first base. If the first baseman can't get back, the pitcher takes the throw.",
    diagram: {
      hit: { kind: 'ground', to: 'hole-right' },
      lit: ['1B'],
      show: {
        throws: [['hole-right', 'first']],
        moves: [
          ['P', 'first'],
          ['1B', 'hole-right'],
        ],
      },
    },
  },
  {
    id: '2b-covers-dp',
    prompt: 'Who covers?',
    question:
      'Runner on first. Ground ball to the shortstop. Who covers second base for the throw?',
    answer: 'Second baseman',
    wrong: ['Shortstop', 'Pitcher', 'First baseman'],
    say: 'Grounder to short: the second baseman covers second.',
    why: "The shortstop has the ball, so the second baseman covers the bag. The fielder who didn't get the ball covers.",
    diagram: {
      runners: ['first'],
      outs: 0,
      hit: { kind: 'ground', to: 'SS' },
      show: { throws: [['SS', 'second']], moves: [['2B', 'second']] },
    },
  },
  {
    id: 'ss-covers-dp',
    prompt: 'Who covers?',
    question:
      'Runner on first. Ground ball to the second baseman. Who covers second base for the throw?',
    answer: 'Shortstop',
    wrong: ['Second baseman', 'Pitcher', 'Third baseman'],
    say: 'Grounder to second: the shortstop covers second.',
    why: "The second baseman has the ball, so the shortstop covers the bag. The fielder who didn't get the ball covers.",
    diagram: {
      runners: ['first'],
      outs: 0,
      hit: { kind: 'ground', to: '2B' },
      show: { throws: [['2B', 'second']], moves: [['SS', 'second']] },
    },
  },
  {
    id: 'steal-cover',
    prompt: 'Who covers?',
    question:
      'Runner on first and a left-handed batter. The runner steals second. Who covers second base?',
    answer: 'Shortstop',
    wrong: ['Second baseman', 'Pitcher', 'Center fielder'],
    say: 'With a lefty batting, the shortstop covers second on a steal.',
    why: 'A left-handed batter usually hits toward the right side, so the second baseman stays in place and the shortstop covers.',
    diagram: {
      runners: ['first'],
      outs: 1,
      show: { throws: [['C', 'second']], moves: [['SS', 'second']], runs: [['first', 'second']] },
    },
  },
  {
    id: 'wild-pitch-home',
    prompt: 'Who covers?',
    question:
      'Runner on third. The pitch gets past the catcher to the backstop. Who covers home plate?',
    answer: 'Pitcher',
    wrong: ['First baseman', 'Third baseman', 'Shortstop'],
    say: 'On a wild pitch with a runner on third, the pitcher covers home.',
    why: 'The catcher has to chase the ball, so the pitcher sprints in to cover home and take the throw.',
    diagram: {
      runners: ['third'],
      outs: 1,
      show: {
        throws: [['backstop', 'home']],
        moves: [
          ['P', 'home'],
          ['C', 'backstop'],
        ],
        runs: [['third', 'home']],
      },
    },
  },
  {
    id: 'c-backs-1st',
    prompt: 'Who backs up?',
    question:
      'Nobody on base. Ground ball to the third baseman. Who runs down the line to back up first base?',
    answer: 'Catcher',
    wrong: ['Pitcher', 'Second baseman', 'Left fielder'],
    say: 'With nobody on, the catcher backs up first on a grounder.',
    why: 'With nobody on base, the catcher has nothing to guard at home, so the catcher runs behind first in case the throw gets away.',
    diagram: {
      outs: 0,
      hit: { kind: 'ground', to: '3B' },
      show: { throws: [['3B', 'first']], moves: [['C', 'behind-1st']] },
    },
  },
  {
    id: 'p-backs-home',
    prompt: 'Where do you go?',
    question:
      "You're the pitcher. Runner on second. Base hit to center field, and the runner heads for home. Where do you go?",
    answer: 'Behind home plate',
    wrong: ['Cover first base', 'Stay on the mound', 'Cover second base'],
    say: 'On a throw home from the outfield, the pitcher backs up home.',
    why: "The pitcher backs up home on a throw from the outfield, so a bad throw doesn't let more runners score.",
    diagram: {
      runners: ['second'],
      outs: 1,
      hit: { kind: 'line', to: 'CF' },
      show: { throws: [['CF', 'home']], moves: [['P', 'backstop']], runs: [['second', 'home']] },
    },
  },
  {
    id: 'p-backs-3rd',
    prompt: 'Where do you go?',
    question:
      "You're the pitcher. Runner on first. Base hit to right field, and the runner tries for third. Where do you go?",
    answer: 'Behind third base',
    wrong: ['Cover first base', 'Behind home plate', 'Stay on the mound'],
    say: 'On a throw to third from the outfield, the pitcher backs up third.',
    why: 'The throw is going to third, so the pitcher backs up third base in case it gets past the third baseman.',
    diagram: {
      runners: ['first'],
      outs: 1,
      hit: { kind: 'line', to: 'RF' },
      show: { throws: [['RF', 'third']], moves: [['P', 'behind-3rd']], runs: [['first', 'third']] },
    },
  },
  {
    id: 'relay-lc',
    prompt: 'Who goes out?',
    question:
      'The ball rolls to the fence in the gap between left and center field. Which infielder runs out to be the relay man?',
    answer: 'Shortstop',
    wrong: ['Second baseman', 'Third baseman', 'Pitcher'],
    say: 'On a ball to left-center, the shortstop goes out as the relay.',
    why: 'The shortstop goes out on balls to the left side of the outfield. The second baseman goes out on balls to the right side.',
    diagram: {
      hit: { kind: 'line', to: 'deep-LC' },
      show: { throws: [['deep-LC', 'relay-left']], moves: [['SS', 'relay-left']] },
    },
  },
  {
    id: 'relay-rc',
    prompt: 'Who goes out?',
    question:
      'The ball rolls to the fence in the gap between right and center field. Which infielder runs out to be the relay man?',
    answer: 'Second baseman',
    wrong: ['Shortstop', 'First baseman', 'Pitcher'],
    say: 'On a ball to right-center, the second baseman goes out as the relay.',
    why: 'The second baseman goes out on balls to the right side of the outfield. The shortstop goes out on balls to the left side.',
    diagram: {
      hit: { kind: 'line', to: 'deep-RC' },
      show: { throws: [['deep-RC', 'relay-right']], moves: [['2B', 'relay-right']] },
    },
  },
  {
    id: 'cutoff-home',
    prompt: 'Who is the cutoff?',
    question:
      'Runner on second. Base hit to right field, and the runner heads home. Who is the cutoff man for the throw home?',
    answer: 'First baseman',
    wrong: ['Second baseman', 'Pitcher', 'Shortstop'],
    say: 'On a throw home from right field, the first baseman is the cutoff.',
    why: 'The first baseman lines up between the outfielder and home. If the throw is too late, he cuts it off and stops the other runners.',
    diagram: {
      runners: ['second'],
      outs: 1,
      hit: { kind: 'line', to: 'RF' },
      show: {
        throws: [['RF', 'cutoff-home']],
        moves: [['1B', 'cutoff-home']],
        runs: [['second', 'home']],
      },
    },
  },
  {
    id: 'ss-3rd-bunt',
    prompt: 'Who covers?',
    question:
      'Runner on second. The batter bunts, and the third baseman charges in to field it. Who covers third base?',
    answer: 'Shortstop',
    wrong: ['Left fielder', 'Pitcher', 'Second baseman'],
    say: 'When the third baseman charges a bunt, the shortstop covers third.',
    why: 'The third baseman left the bag empty, so the shortstop runs over to cover third.',
    diagram: {
      runners: ['second'],
      outs: 0,
      hit: { kind: 'bunt', to: 'bunt-3B' },
      show: {
        moves: [
          ['3B', 'bunt-3B'],
          ['SS', 'third'],
        ],
      },
    },
  },
];

export const baseballPositions = playTopic(
  {
    id: 'baseball-positions',
    title: 'Baseball: positions and jobs',
    subject: 'Sports',
    description: 'Who plays where, who covers, backs up and calls it.',
  },
  rows,
);
