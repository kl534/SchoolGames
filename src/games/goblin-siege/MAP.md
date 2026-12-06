# Goblin Siege map

A catapult game seen side-on in 3D: a run lasts until all six forts are cleared, in order; answer right to fling a rock (drag back and down, let go) at a fort of wood, stone and ice blocks with goblins on top; the blocks fall with real physics (cannon-es) and a goblin is knocked out when it hits the ground or takes a hard knock. A wrong answer gives no rock and the goblins jeer.

## Files

- `main.ts`: the game loop, learning loop, phases, HUD, drag input and the camera
- `rules.ts`: pure aiming and rock path, calls, results line and fort order (`aimFromDrag`, `pathPoint`, `previewPath`, `callFor`, `CALL_LINES`, `outcomeLine`, `nextFort`: 0 to 5, then null)
- `forts.ts`: the six hand-built forts as plain data (`FORTS`, `goblinY`, `fortBounds`, `FORT_X`)
- `views.ts`: pure camera fitting (`fitView`, `lerpView`, `homeBox`, `fortBox`, the pads)
- `physics.ts`: the rock, blocks and goblins as rigid bodies in the plane z = 0, knock-outs, ice breaking and settling (`createPhysics`, `Physics`, `SETTLE_MAX`)
- `scenery.ts`: sky, grass, hills, clouds and lights (`buildScenery`)
- `catapult.ts`: the wooden catapult and its arm (`createCatapult`)
- `blocks.ts`: block, rock and ice-shard meshes, kept in step with the physics (`createFortView`, `createRock`)
- `goblins.ts`: the goblin figure, its idle, jeer and pop (`createGoblin`)
- `dev.ts`: dev query hooks (`devFort`, `devFling`, `devAim`, `devShot`, `devCleared`, `devCastle`, `devJeer`)
- `voice.ts`: every spoken line that is not a fact (`VOICE_LINES`, the call lines)

## Dev hooks

- `?fort=<0-5>`: start on that fort (it overrides the saved ladder rung; later forts follow `nextFort`).
- `?fling=1`: the first turn skips its question and opens on the fling (nothing recorded).
- `?aim=<deg>,<power>`: in the fling, hold the catapult wound to that aim with its dotted arc (the drag is off).
- `?shot=<deg>,<power>`: every fling fires by itself with that aim 0.5 s after it opens.
- `?cleared=1`: the first fort starts with no goblins, so the first shot ends in the "Fort cleared!" sequence.
- `?castle=1`: start on the Goblin Castle with one goblin left (the win call and the results).
- `?jeer=1`: after the intro the first turn plays the jeer and the reveal as if timed out.
- Example: `npm run shots -- "goblin-siege?fling=1&shot=38,0.78" --start`

Progress: `session.recordLadderRung(n)` after each fort (a new visit starts on that fort; a won run saves 0). Stars come from accuracy (`createFactFeed`, `starsFor`); it is a stars game.

## Where changes go

- Aim feel (angle range, power, pull length) or the calls: `rules.ts` (add any spoken line to `CALL_LINES`).
- A fort: `forts.ts` (the tests check resting blocks, goblin support, size and that every goblin can be reached).
- Physics feel (masses, knock-out and ice thresholds, settling): `physics.ts`; slow cases are in `tests/goblin-siege-physics.test.ts`.
- Camera framing: `views.ts`. Looks: `scenery.ts`, `catapult.ts`, `blocks.ts`, `goblins.ts`.
- A new state that is hard to reach: add a query hook in `dev.ts`.
- A new fort is built in place and grows into view (`createFortView.build(fort, true)`); dropping one from the air makes the stacks explode in cannon-es, so `build`'s `dropHeight` is not used by the game.

## Tests

- `tests/goblin-siege.test.ts` (rules, forts, views)
- `tests/goblin-siege-physics.test.ts` (slow; the full reachability grid only with `npm run test:all`)
