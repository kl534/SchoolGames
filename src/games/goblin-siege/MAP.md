# Goblin Siege map

A catapult game seen side-on in 3D: forts go in order in worlds of ten (Meadow, Snowy Peaks, ... five worlds planned, 16 forts built); answer right to fling a rock (drag back and down, let go) at a fort of wood, stone, ice and TNT blocks with goblins on top; the blocks fall with real physics (cannon-es) and a goblin is knocked out when it hits the ground or takes a hard knock (a helmeted goblin's first knock only clangs the helmet off; the Goblin King takes two). A run ends when a world fort (every 10th, guarded by the King) is cleared. A wrong answer gives no rock and the goblins jeer.

## Files

- `main.ts`: the game loop, learning loop, phases, HUD, drag input, the camera, world banners and the scenery swap
- `rules.ts`: pure aiming and rock path, calls, world start lines, banners, results line and fort order (`aimFromDrag`, `pathPoint`, `previewPath`, `callFor`, `CALL_LINES`, `worldStartSpeech`, `outcomeLine`, `nextFort`: loops from the last fort to 0)
- `worlds.ts`: the five worlds as plain data (`WORLDS` themes, `worldOf`, `isWorldFort`, `isWorldStart`, `FORTS_PER_WORLD`)
- `forts.ts`: the fort types and helpers and `FORTS = [...MEADOW_FORTS, ...SNOWY_FORTS]` (`goblinY`, `goblinSize`, `fortBounds`, `FORT_X`, block kinds incl. `tnt`, goblin kinds `plain|helmet|king`; a world's forts go in its own file, appended at the end of `FORTS`)
- `fort-column.ts`: the `column` stacking helper the world files use (re-exported by `forts.ts`; a separate file so the world files do not import `forts.ts` back)
- `forts-meadow.ts`, `forts-snowy.ts`: one world's ten forts each (`MEADOW_FORTS`, `SNOWY_FORTS`)
- `views.ts`: pure camera fitting (`fitView`, `lerpView`, `homeBox`, `fortBox`, the pads)
- `physics.ts`: the rock, blocks and goblins as rigid bodies in the plane z = 0, knock-outs (one hard-knock rule: plain out, helmet off, King loses a hit), TNT blasts and chains, ice breaking and settling (`createPhysics`, `Physics`, `SETTLE_MAX`)
- `scenery.ts`: sky, grass, hills, clouds, snow and lights; `setWorld` recolours it for a world (`buildScenery`)
- `catapult.ts`: the wooden catapult and its arm (`createCatapult`)
- `blocks.ts`: block (incl. the TNT crate), rock, ice-shard and blast meshes, kept in step with the physics (`createFortView`, `createRock`)
- `goblins.ts`: the goblin figure (plain, helmeted, the King), its idle, jeer, helmet-off, King hit and pop (`createGoblin`)
- `dev.ts`: dev query hooks (`devFort`, `devFling`, `devAim`, `devShot`, `devCleared`, `devKing`, `devWorld`, `devBlast`, `devJeer`)
- `voice.ts`: every spoken line that is not a fact (`VOICE_LINES`, the call lines)

## Dev hooks

- `?fort=<0-15>`: start on that fort (it overrides the saved ladder rung; later forts follow `nextFort`).
- `?fling=1`: the first turn skips its question and opens on the fling (nothing recorded).
- `?aim=<deg>,<power>`: in the fling, hold the catapult wound to that aim with its dotted arc (the drag is off).
- `?shot=<deg>,<power>`: every fling fires by itself with that aim 0.5 s after it opens.
- `?cleared=1`: the first fort starts with no goblins, so the first shot ends in the "Fort cleared!" sequence.
- `?king=1`: start on the current world's world fort (index 9 for now) with only the King left (the world-cleared call and the results).
- `?world=<1-5>`: show that world's scenery on whatever fort (for checking themes).
- `?blast=1`: the first fling's rock is aimed by itself at the fort's first TNT crate (`blastAim`: solved flight, checked in the physics; nothing happens on a fort with no TNT).
- `?jeer=1`: after the intro the first turn plays the jeer and the reveal as if timed out.
- Example: `npm run shots -- "goblin-siege?fling=1&shot=38,0.78" --start`

Progress: `session.recordLadderRung(n)` after each fort (a new visit starts on that fort; clearing the last built fort loops to fort 1, clearing a world fort ends the run and the next visit opens on the next world). Stars come from accuracy (`createFactFeed`, `starsFor`); it is a stars game.

## Where changes go

- Aim feel (angle range, power, pull length) or the calls: `rules.ts` (add any spoken line to `CALL_LINES`).
- A fort: `forts.ts` (the tests check resting blocks, goblin support, no TNT under a goblin, size up to 12 x 12 m and that every goblin can be reached). A new world: its theme is already in `worlds.ts`; add its forts at the end of `FORTS` (10 per world, the 10th with the King) and its extras with its phase.
- TNT and knock numbers (`TNT_*`, `KNOCK_GAP`, `KING_HITS`): `physics.ts`.
- Physics feel (masses, knock-out and ice thresholds, settling): `physics.ts`; slow cases are in `tests/goblin-siege-physics.test.ts`.
- Camera framing: `views.ts`. Looks: `scenery.ts`, `catapult.ts`, `blocks.ts`, `goblins.ts`.
- A new state that is hard to reach: add a query hook in `dev.ts`.
- A new fort is built in place and grows into view (`createFortView.build(fort, true)`); dropping one from the air makes the stacks explode in cannon-es, so `build`'s `dropHeight` is not used by the game.

## Tests

- `tests/goblin-siege.test.ts` (rules, forts, views)
- `tests/goblin-siege-physics.test.ts` (slow; the full reachability grid only with `npm run test:all`)
