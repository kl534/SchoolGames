# Body drawing map (`src/shared/body/`)

The cartoon kid the four Science topics are asked on (`src/shared/topics/body/`): a blue kid with every organ or every bone drawn on it in one 400 x 400 space. A naming question shows the kid with one part lit yellow (`fact.map`, `kind: 'body'`), opening on the whole kid with a ring on the part, then zooming to the part's close-up view with a small whole kid in a corner. A miss turns the right part green and the picked one red. A job question's miss card shows the kid small with the right part green (`fact.play.body`). The module is shared code; no game changes: `showFactMap` / `hideFactMap` (`src/shared/maps/index.ts`) and `createPlayMissCardElement` (`src/shared/plays/index.ts`) call it.

## Files

- `body-data.ts`: the finished drawing data. `BODY_VIEWS` (nine square close-ups), `BODY_SHAPES` (each part: layer, view, outline `d`, detail `line`, `hole`, and the `ring` [cx, cy, r]), `EXTRA_BONES` (fingers and toes, drawn never asked) and `KID` (limbs, torso, hands, feet, head, ears, hair, shorts). Never redraw by hand.
- `draw.ts`: `drawBody(layer, marks, view, className)` (the kid, the layer's parts with marked ones last, rings on the whole kid), `drawBodyInset` (silhouette, a frame on the view, a dot per marked part), `bodyMissView(right, wrong)`, `bodyPartByName(layer, name)`, `BODY_INSETS` (the clear corner per view) and `RING_MAX` (34: a ring on the whole kid for a lit part always, for a right or wrong part up to this radius).
- `body.css`: colours and outlines, `sg-body-*` classes. Every outline has `vector-effect: non-scaling-stroke`; the svg has `is-far` on the whole kid, where a marked outline is 0.6 px, and 0.8 px in the small pictures (preview chips, results, the play miss card), so thin bones stay coloured.
- `index.ts`: re-exports.
- `lab.html`, `lab.ts`: dev-only lab.

## Dev

- Lab: `npm run shots -- "/src/shared/body/lab.html?view=ask&part=carpals&zoom=0"`; `view=ask|miss|card|all|thumbs`, `part=<id>`, `zoom=0..1` (holds the zoom part way), `wrong=<name>` (miss), `topic=<id>&fact=<id>` (card: a job miss card over the green answer), `layer=organs|bones` (all, thumbs; `all` lists every part lit on the whole kid and in its own view, scrolling).
- Any game, dev build: `?facts=femur` with `?topic=body-bones` opens the round on that part.
