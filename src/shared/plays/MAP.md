# Play card map (`src/shared/plays/`)

The baseball questions (`fact.play`, from `src/shared/topics/baseball/`): a card in the middle of the screen shows the full question and, for most facts, a drawn diamond with the runners, outs, count, the ball and the fielders the question is about. The HUD shows the short `prompt`, the voice reads the whole `question`, and the round 🔊 (`src/shared/listen/`) says it again. After a miss, `tapFlow` shows the miss card above the green answer: a small diamond with the right play in green and the `why` sentence (the voice reads the `say` line and then the why, from `spokenStatement`). The module is shared code; no game changes. The Science job topics (`src/shared/topics/body/`) use the same card: a text-only question, and after a miss `fact.play.body` draws the kid (`src/shared/body/`) with the right part green in place of the diamond (none: the why alone).

`showFactMap(fact)` (`src/shared/maps/index.ts`) calls `showPlayCard(fact)` for a question of a fact with `play`; `hideFactMap()` and any other `showFactMap` call hide it. `tapflow.ts` `missCard` ends with `createPlayMissCard(fact)`.

## Files

- `geometry.ts`: pure. `SPOT_XY` (every `Spot` on the 400 x 300 drawing), the foul lines and fence arc, `basePath(from, to)` (between two bases the way round the diamond, any other pair a straight line) and `arrowHead(from, to, size)`.
- `draw.ts`: `drawDiamond(diagram, 'question' | 'answer', className)`: grass, dirt, bases, the nine fielders (yellow when `lit`, in question mode), red runners (8 px apart when two share a spot), the ball and its path, OUTS and `B n  S n`; in answer mode the green `show` (throws solid, moves dashed with the dot moved, runs dotted, marks as rings). Arrows start and stop at the edge of a dot, and a ball hit to a fielder stops at the edge of his dot, so the letters stay readable. Classes `sg-play-*`.
- `index.ts`: `showPlayCard(fact)` / `hidePlayCard()` (one `div.sg-play`), `fitPlayText(node, min)`, `createPlayMissCard(fact)` (a `MissPicture` that says nothing and starts at once), `createPlayMissCardElement(fact)` (the `TapCard`; a body fact's picture is `drawBody` in the diamond's place, capped at 220 px wide when stacked; `PLAY_CARD_MAX_WIDTH` 560, the diagram beside the why, above it below 460 px wide; the fit shrinks the diagram, then the font), `devPlayCard()`.
- `plays.css`: the question card (`.sg-play`) and the miss card (`.sg-wc-card.is-play`, on the word card's frame).
- `lab.html`, `lab.ts`: dev-only lab.

## Dev

- `?playcard=off` (any game, dev build): no play miss cards (a play miss keeps the plain caption).
- Lab: `npm run shots -- "/src/shared/plays/lab.html?topic=baseball-defense&fact=force-2nd&view=question"`; `view=question|miss|all` (`all` lists every fact of the topic as its question diagram and its answer diagram, scrolling), `topic=<id>`, `fact=<id>`, `green=0..3`.
