import { playTopic, type PlayRow } from './rows';

const rows: PlayRow[] = [
  {
    id: 'nobody-on',
    prompt: 'Where do you throw?',
    question: 'Nobody on base. Ground ball to the shortstop. Where do you throw?',
    answer: 'First base',
    wrong: ['Second base', 'Third base', 'Home plate'],
    say: 'Nobody on, ground ball: throw to first base.',
    why: 'With nobody on, the only runner is the batter, so the out is at first.',
    diagram: { outs: 0, hit: { kind: 'ground', to: 'SS' }, show: { throws: [['SS', 'first']] } },
  },
  {
    id: 'force-2nd',
    prompt: 'Where do you throw?',
    question: 'Runner on first, no outs. Ground ball to the shortstop. Where do you throw?',
    answer: 'Second base',
    wrong: ['First base', 'Third base', 'Home plate'],
    say: 'Runner on first, grounder to short: throw to second base.',
    why: 'The runner on first is forced to run. Get the lead runner at second, and maybe turn a double play.',
    diagram: {
      runners: ['first'],
      outs: 0,
      hit: { kind: 'ground', to: 'SS' },
      show: { throws: [['SS', 'second']], moves: [['2B', 'second']] },
    },
  },
  {
    id: 'bases-loaded-home',
    prompt: 'Where do you throw?',
    question:
      'Bases loaded, no outs, infield playing in. Ground ball to the third baseman. Where do you throw?',
    answer: 'Home plate',
    wrong: ['First base', 'Second base', 'Third base'],
    say: 'Bases loaded, infield in: throw home.',
    why: 'Every runner is forced, so the throw home is a force out. Stepping on home stops the run from scoring.',
    diagram: {
      runners: ['first', 'second', 'third'],
      outs: 0,
      hit: { kind: 'ground', to: '3B' },
      show: { throws: [['3B', 'home']] },
    },
  },
  {
    id: 'runner-2nd-only',
    prompt: 'Where do you throw?',
    question:
      'Runner on second, one out. Ground ball to the shortstop. The runner stays at second. Where do you throw?',
    answer: 'First base',
    wrong: ['Third base', 'Second base', 'Home plate'],
    say: 'Runner on second who stays: throw to first base.',
    why: 'The runner on second is not forced. Look him back to second, then throw the batter out at first.',
    diagram: {
      runners: ['second'],
      outs: 1,
      hit: { kind: 'ground', to: 'SS' },
      show: { throws: [['SS', 'first']] },
    },
  },
  {
    id: 'two-out-easy',
    prompt: 'What do you do?',
    question:
      'Runner on first, two outs. Ground ball to the first baseman, right next to the bag. What do you do?',
    answer: 'Step on first base',
    wrong: ['Throw to second', 'Throw home', 'Tag the runner'],
    say: 'Two outs, ball near first: step on first base.',
    why: 'With two outs you only need one more out. Take the easiest one: step on first.',
    diagram: {
      runners: ['first'],
      outs: 2,
      hit: { kind: 'ground', to: '1B' },
      show: { moves: [['1B', 'first']] },
    },
  },
  {
    id: 'two-out-closest',
    prompt: 'Where do you throw?',
    question:
      'Runners on first and third, two outs. Ground ball to the shortstop. Where do you throw?',
    answer: 'Second base',
    wrong: ['Home plate', 'Third base', 'First base'],
    say: 'Two outs, runners on first and third: get the force at second.',
    why: "With two outs, any force out ends the inning and the run won't count. Second base is the shortest throw.",
    diagram: {
      runners: ['first', 'third'],
      outs: 2,
      hit: { kind: 'ground', to: 'SS' },
      show: { throws: [['SS', 'second']], moves: [['2B', 'second']] },
    },
  },
  {
    id: 'two-out-batter',
    prompt: 'Where do you throw?',
    question:
      'Runner on third, two outs. Ground ball to the shortstop, and the runner runs home. Where do you throw?',
    answer: 'First base',
    wrong: ['Home plate', 'Third base', 'Second base'],
    say: 'Two outs, runner on third: throw the batter out at first.',
    why: 'With two outs, the batter out at first ends the inning, and the run does not count.',
    diagram: {
      runners: ['third'],
      outs: 2,
      hit: { kind: 'ground', to: 'SS' },
      show: { throws: [['SS', 'first']] },
    },
  },
  {
    id: 'infield-in-home',
    prompt: 'Where do you throw?',
    question:
      'Runner on third, one out, infield playing in. Ground ball to the second baseman, and the runner breaks for home. Where do you throw?',
    answer: 'Home plate',
    wrong: ['First base', 'Third base', 'Second base'],
    say: 'Infield in, runner going home: throw home.',
    why: 'The infield plays in to stop that run. If the runner goes, throw home so the catcher can tag him.',
    diagram: {
      runners: ['third'],
      outs: 1,
      hit: { kind: 'ground', to: '2B' },
      show: { throws: [['2B', 'home']], runs: [['third', 'home']] },
    },
  },
  {
    id: 'step-on-3rd',
    prompt: 'What do you do?',
    question:
      'Runners on first and second, one out. Ground ball to the third baseman, right next to the bag. What do you do?',
    answer: 'Step on third base',
    wrong: ['Throw home', 'Throw to second', 'Hold the ball'],
    say: 'Ball next to third with a force there: step on third.',
    why: 'Both runners are forced. You are standing by third, so step on it for one out, then throw to first for two.',
    diagram: {
      runners: ['first', 'second'],
      outs: 1,
      hit: { kind: 'ground', to: '3B' },
      show: { throws: [['third', 'first']], moves: [['3B', 'third']] },
    },
  },
  {
    id: 'tag-not-force',
    prompt: 'What do you do?',
    question:
      "Runner on second, first base empty. Ground ball to the shortstop, and the runner runs to third. You're the third baseman and catch the throw. What do you do?",
    answer: 'Tag the runner',
    wrong: ['Step on third', 'Throw home', 'Throw to first'],
    say: 'No force at third: tag the runner.',
    why: "The runner was not forced, because first base was empty. When it isn't a force, you must tag the runner.",
    diagram: {
      runners: ['second'],
      outs: 0,
      hit: { kind: 'ground', to: 'SS' },
      show: { throws: [['SS', 'third']], runs: [['second', 'third']] },
    },
  },
  {
    id: 'single-nobody-on',
    prompt: 'Where do you throw?',
    question: 'Nobody on base. Base hit to left field. Where do you throw?',
    answer: 'Second base',
    wrong: ['First base', 'Third base', 'Home plate'],
    say: 'Single with nobody on: throw to second base.',
    why: 'Throw ahead of the runner. A throw to second keeps the batter from stretching it into a double.',
    diagram: { outs: 0, hit: { kind: 'line', to: 'LF' }, show: { throws: [['LF', 'second']] } },
  },
  {
    id: 'single-runner-1st',
    prompt: 'Where do you throw?',
    question:
      'Runner on first. Base hit to right field, and the runner rounds second for third. Where do you throw?',
    answer: 'Third base',
    wrong: ['Second base', 'First base', 'Home plate'],
    say: 'Runner going first to third: throw to third base.',
    why: 'Throw ahead of the lead runner. He is going to third, so that is where the throw goes.',
    diagram: {
      runners: ['first'],
      outs: 1,
      hit: { kind: 'line', to: 'RF' },
      show: { throws: [['RF', 'third']], runs: [['first', 'third']] },
    },
  },
  {
    id: 'single-runner-2nd',
    prompt: 'Where do you throw?',
    question:
      'Runner on second. Base hit to center field, and the runner heads home. Where do you throw?',
    answer: 'Home plate',
    wrong: ['Second base', 'Third base', 'First base'],
    say: 'Runner from second going home: throw home.',
    why: "The runner is trying to score. Throw home, low, through the cutoff man, so it can be cut off if you're too late.",
    diagram: {
      runners: ['second'],
      outs: 1,
      hit: { kind: 'line', to: 'CF' },
      show: {
        throws: [['CF', 'home']],
        moves: [['1B', 'cutoff-home']],
        runs: [['second', 'home']],
      },
    },
  },
  {
    id: 'fly-runner-stays',
    prompt: 'Where do you throw?',
    question:
      'Runner on first. You catch a fly ball in right field, and the runner stays at first. Where do you throw?',
    answer: 'Second base',
    wrong: ['First base', 'Third base', 'Home plate'],
    say: 'After a catch with a runner on first: throw to second.',
    why: "Throw to the base in front of the lead runner, so he can't move up.",
    diagram: {
      runners: ['first'],
      outs: 1,
      hit: { kind: 'fly', to: 'RF' },
      show: { throws: [['RF', 'second']] },
    },
  },
  {
    id: 'tag-up-home',
    prompt: 'Where do you throw?',
    question:
      'Runner on third, one out. You catch a fly ball in left field, and the runner tags up. Where do you throw?',
    answer: 'Home plate',
    wrong: ['Third base', 'Second base', 'First base'],
    say: 'Runner tagging from third: throw home.',
    why: 'The runner is trying to score after the catch. Throw home right away, through the cutoff man.',
    diagram: {
      runners: ['third'],
      outs: 1,
      hit: { kind: 'fly', to: 'LF' },
      show: { throws: [['LF', 'home']], runs: [['third', 'home']] },
    },
  },
  {
    id: 'doubled-off',
    prompt: 'Where do you throw?',
    question:
      'Runner on first, one out. The second baseman catches a line drive. The runner had already run toward second. Where do you throw?',
    answer: 'First base',
    wrong: ['Second base', 'Third base', 'Home plate'],
    say: 'Runner off first on a caught liner: throw to first.',
    why: 'The runner left on the hit and has to get back to first. Beat him there for a double play.',
    diagram: {
      runners: ['first'],
      outs: 1,
      hit: { kind: 'line', to: '2B' },
      show: { throws: [['2B', 'first']] },
    },
  },
  {
    id: 'bunt-sure-out',
    prompt: 'Where do you throw?',
    question:
      'Runner on first, no outs. The batter bunts, and you field it in front of the plate. The runner is already near second. Where do you throw?',
    answer: 'First base',
    wrong: ['Second base', 'Third base', 'Home plate'],
    say: 'On a bunt with the runner near second: take the out at first.',
    why: 'On a bunt, take the sure out at first. Throw to second only when you are sure you can beat the runner.',
    diagram: {
      runners: ['first'],
      outs: 0,
      hit: { kind: 'bunt', to: 'bunt-1B' },
      show: { throws: [['bunt-1B', 'first']] },
    },
  },
  {
    id: 'steal-throw',
    prompt: 'Where do you throw?',
    question:
      "Runner on first is stealing second. You're the catcher and you catch the pitch. Where do you throw?",
    answer: 'Second base',
    wrong: ['First base', 'Third base', 'To the pitcher'],
    say: 'Runner stealing second: the catcher throws to second.',
    why: 'Throw to the base the runner is running to. The fielder covering there makes the tag.',
    diagram: {
      runners: ['first'],
      outs: 1,
      show: { throws: [['C', 'second']], runs: [['first', 'second']] },
    },
  },
  {
    id: 'rundown',
    prompt: 'What do you do?',
    question:
      "A runner is caught between third and home. You're the third baseman and have the ball. Which way should you chase him?",
    answer: 'Back toward third',
    wrong: ['Toward home', 'Throw to first', 'Let him go'],
    say: 'In a rundown, chase the runner back toward third.',
    why: 'Run the runner back toward the base he came from. If something goes wrong, he only gets back to third instead of scoring.',
    diagram: {
      runners: ['3rd-home'],
      outs: 1,
      lit: ['3B'],
      show: { runs: [['3rd-home', 'third']] },
    },
  },
  {
    id: 'dropped-third-throw',
    prompt: 'Where do you throw?',
    question:
      'Nobody on, one out. Strike three gets past you, the catcher, and the batter runs. Where do you throw?',
    answer: 'First base',
    wrong: ['Second base', 'Third base', "Nowhere, he's out"],
    say: 'On a dropped third strike, throw to first.',
    why: 'With first base open, the batter may run on a dropped third strike. Tag him or throw to first to get the out.',
    diagram: {
      outs: 1,
      count: [1, 3],
      show: {
        throws: [['backstop', 'first']],
        moves: [['C', 'backstop']],
        runs: [['home', 'first']],
      },
    },
  },
];

export const baseballDefense = playTopic(
  {
    id: 'baseball-defense',
    title: 'Baseball: where to throw',
    subject: 'Sports',
    description: 'Runners on, outs, ball hit: where does the throw go?',
  },
  rows,
);
