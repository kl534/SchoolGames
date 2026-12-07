# Goblin Siege map

A catapult game seen side-on in 3D: forts go in order in five worlds of ten (Meadow, Snowy Peaks, Desert Dunes, Spooky Swamp, Volcano: 50 forts); answer right to fling a rock (drag back and down, let go) at a fort of wood, stone, ice, bouncy jelly and TNT blocks with goblins on top; the blocks fall with real physics (cannon-es) and a goblin is knocked out when it hits the ground or takes a hard knock (a helmeted goblin's first knock only clangs the helmet off; the Goblin King takes two; a balloon goblin floats on a string until the rock, a blast or a hard knock pops his balloon, then he falls). A run ends when a world fort (every 10th, guarded by the King) is cleared; clearing fort 50 is the grand finish (a firework show, then results that say "You beat all 50 goblin forts with N rocks!"). A wrong answer gives no rock and the goblins jeer.

## Files

- `main.ts`: the game loop, learning loop, phases, HUD, drag input, the camera, world banners and the scenery swap
- `rules.ts`: pure aiming and rock path, the Mega Boulder rule (`MEGA_AFTER`, `nextDuds`, `isMegaReady`, `MEGA_LINE`), calls, world start lines, banners, results line and fort order (`aimFromDrag`, `pathPoint`, `previewPath`, `callFor`, `CALL_LINES`, `worldStartSpeech`, `outcomeLine`, `nextFort`: loops from the last fort to 0, `finalOutcomeLine`, `isFinalFort`)
- `worlds.ts`: the five worlds as plain data (`WORLDS` themes incl. the King's costume `kingCape`/`kingTrim`/`kingGear` and `stoneTint` (`STONE_GREY`; the Volcano's stone is dark obsidian `0x3a3340`), `worldOf`, `isWorldFort`, `isWorldStart`, `FORTS_PER_WORLD`)
- `forts.ts`: the fort types and helpers (`MAX_THICK`: no block thicker than its kind allows) and `FORTS = [...MEADOW_FORTS, ...SNOWY_FORTS, ...DESERT_FORTS, ...SWAMP_FORTS, ...VOLCANO_FORTS]` (a fort may also have `hooks` (dead-tree anchors), `ropes` (block end to hook) and `links` (plank pairs joined end to end); `isHung` / `ropeEnd` / `hookTreeTop`) (`goblinY`, `goblinSize`, `fortBounds`, `balloonTie`, `FORT_X`, block kinds incl. `tnt` and `jelly`, goblin kinds `plain|helmet|king|balloon`, a balloon goblin's `y`; a world's forts go in its own file, appended at the end of `FORTS`)
- `fort-column.ts`: the `column` stacking helper and the posts-and-planks `frame` / `tower` helpers the world files use (`column` is re-exported by `forts.ts`; a separate file so the world files do not import `forts.ts` back)
- `forts-meadow.ts`, `forts-snowy.ts`, `forts-desert.ts`, `forts-swamp.ts`, `forts-volcano.ts`: one world's ten forts each (`MEADOW_FORTS`, `SNOWY_FORTS`, `DESERT_FORTS`, `SWAMP_FORTS`, `VOLCANO_FORTS`; Desert Dunes is complete: forts 21 to 30, the Sand King's Pyramid is the world fort; jelly first shows in Cactus Corral; Spooky Swamp is forts 31 to 40, ropes first show in Lantern Hollow, the world fort is the Bog King's Tree Fort; its `Parts` helper (exported, with `bridgeFort` and `topOf`) collects blocks, hooks, ropes and links so ropes can name block indices; Volcano is forts 41 to 50, no new mechanic, the hardest: lone `stand`s (a stone post and a plank, each with its own goblin), helmets, balloons, hung platforms, bridges, TNT and jelly mixed; the last, the Goblin King's Volcano Castle, is the biggest fort and the grand finish)
- `views.ts`: pure camera fitting (`fitView`, `lerpView`, `homeBox`, `fortBox`, the pads)
- `physics.ts`: the rock, blocks and goblins as rigid bodies in the plane z = 0, knock-outs (one hard-knock rule: plain out, helmet off, King loses a hit), TNT blasts and chains, balloon goblins (lift, `DistanceConstraint` string, pop, soft landing), jelly blocks (their own contact materials, a bouncy rock, the `jellyBoing` event), ice breaking and settling (`createPhysics`, `Physics`, `SETTLE_MAX`; `snapshot()`/`restore()` put the whole world back exactly (the audit's undo; keep every new piece of state in that one place); `progress()`; `launch(aim, mega)` fires the Mega Boulder `MEGA_R`/`MEGA_MASS`; ropes: a knot body pinned to the block end and a `DistanceConstraint` to a static hook, plank links as `PointToPointConstraint`s, a bridge sags in silence on build; the rock (the Mega Boulder with its bigger reach) within `rockRadius + ROPE_R` of a rope, or a blast near its middle, snaps it (`ropeSnap` event, `ropes()` for drawing, `progress().ropesSnapped`; ropes are in `snapshot()`/`restore()` through `ropeList`))
- `audit.ts`: the sloppy-player audit (cannon-es only, no three.js; run by `tests/goblin-siege-audit.test.ts`): `auditFort(fort, seed)` tries a grid of 56 aims on the real physics with `snapshot`/`restore`, fires the best with a random error and repeats within `shotBudget`; `progressScore`, `AUDIT_*` numbers, `mulberry32`. The Mega Boulder is off in it
- `scenery.ts`: sky, grass, hills, clouds, lights and a world's extras (`WorldTheme.extras`: snow and white hill caps for `'snow'`; low wide dunes, six cacti, a pyramid and a big pale sun for `'desert'`; a grey-green mist (`Fog`), crooked dead trees, dark puddles with lily pads and drifting fireflies for `'swamp'`; a big dark cone at z -46 with a glowing crater, two lava runs, a slow smoke plume, glowing cracks in the ground, drifting embers and grey ash clouds for `'volcano'`); `setWorld` recolours it for a world (`buildScenery`)
- `fireworks.ts`: the grand finish's firework show (`createFireworks`, `fireworkBursts`: nine bursts of coloured sparks over the fort in `FIREWORK_SECONDS` = 3, `sfx.firework()` on each)
- `catapult.ts`: the wooden catapult and its arm (`createCatapult`)
- `blocks.ts`: block (stone takes its world's `stoneTint`; incl. the TNT crate and the jelly with its wobble), rock, the Mega Boulder (`createMegaRock`: gold glow, circling sparkles, trail, dust puff), dead-tree hooks, drawn ropes with frayed snap ends, ice-shard and blast meshes, kept in step with the physics (`createFortView`, `createRock`)
- `goblins.ts`: the goblin figure (plain, helmeted, balloon, the King in a world's costume), its idle, jeer, helmet-off, King hit, balloon pop and pop (`createGoblin(kind, theme)`)
- `dev.ts`: dev query hooks (`devFort`, `devFling`, `devAim`, `devShot`, `devCleared`, `devKing`, `devWorld`, `devBlast`, `devBalloon`/`balloonAim`, `devJelly`/`jellyAim`, `devRope`/`ropeAim`, `devMega`, `devJeer`, `devFinale`)
- `voice.ts`: every spoken line that is not a fact (`VOICE_LINES`, the call lines)

## Dev hooks

- `?fort=<0-49>`: start on that fort (it overrides the saved ladder rung; later forts follow `nextFort`).
- `?fling=1`: the first turn skips its question and opens on the fling (nothing recorded).
- `?aim=<deg>,<power>`: in the fling, hold the catapult wound to that aim with its dotted arc (the drag is off).
- `?shot=<deg>,<power>`: every fling fires by itself with that aim 0.5 s after it opens.
- `?cleared=1`: the first fort starts with no goblins, so the first shot ends in the "Fort cleared!" sequence.
- `?king=1`: start on the latest world fort that exists (index 39, or the world of `?fort=`) with only the King left (the world-cleared call and the results).
- `?finale=1`: start on fort 50 with only the King left: the world-cleared call, the firework show and the "all 50 forts" results (try `?finale=1&fling=1&shot=<aim that hits the King>`).
- `?world=<1-5>`: show that world's scenery on whatever fort (for checking themes).
- `?blast=1`: the first fling's rock is aimed by itself at the fort's first TNT crate (`blastAim`: solved flight, checked in the physics; nothing happens on a fort with no TNT).
- `?balloon=1`: the first fling's rock is aimed by itself at the fort's first balloon (`balloonAim`: solved flight, checked in the physics; nothing happens on a fort with no balloon).
- `?jelly=1`: the first fling's rock is aimed by itself at the fort's first jelly block (`jellyAim`: solved flight, checked in the physics; nothing happens on a fort with no jelly).
- `?rope=1`: the first fling's rock is aimed by itself at the middle of the fort's first rope (`ropeAim`: solved flight, checked in the physics; nothing happens on a fort with no rope).
- `?mega=1`: every rock is the Mega Boulder (try `?mega=1&fling=1&aim=45,0.7` to see it in the bucket with its banner).
- `?jeer=1`: after the intro the first turn plays the jeer and the reveal as if timed out.
- Example: `npm run shots -- "goblin-siege?fling=1&shot=38,0.78" --start`

Progress: `session.recordLadderRung(n)` after each fort (a new visit starts on that fort; clearing the last built fort (now fort 30, a world fort) ends the run first; with forts added later it loops to fort 1, clearing a world fort ends the run and the next visit opens on the next world). Stars come from accuracy (`createFactFeed`, `starsFor`); it is a stars game.

## Where changes go

- Aim feel (angle range, power, pull length) or the calls: `rules.ts` (add any spoken line to `CALL_LINES`).
- A fort: its world's file (`forts-meadow.ts`, `forts-snowy.ts`, `forts-desert.ts`; build it from thin posts, planks and small cubes with `frame`/`tower`: leave gaps so a rock can get in, put TNT where a rock can hit it, never fully enclose a goblin). A new fort must pass the block shape rule (`MAX_THICK`: wood and stone at most 0.5 thick, ice 1, TNT exactly 1 x 1, jelly 1.2) and the full audit (`FULL_TESTS=1 npx vitest run tests/goblin-siege-audit.test.ts`: a sloppy player clears it within goblins + 4 rocks, 3 seeds; the failure prints the shots it chose). The tests also check resting blocks, goblin support, balloon goblins 1.5 m over their tie point and clear of everything, no TNT under a goblin and size up to 12 x 12 m. A fort with ropes: bridges are six chained planks (`links`); the audit counts a rope snap as 3 points, so keep every goblin reachable some other way too. A new world: its theme is already in `worlds.ts`; add a `forts-<world>.ts` with its ten forts (the 10th with the King) and append it to `FORTS`. The Volcano forts are tuned to need about 3 or more rocks each in the audit (single stands, helmets and balloons are separate jobs; a bridge with TNT under it, or a pile that chains, tends to clear a whole fort with one rock). A world's extras (scenery, a new block or goblin kind) come with its phase.
- The Mega Boulder (after `MEGA_AFTER` = 3 rocks in a row that made no progress: no goblin out, helmet off, King hit, balloon pop, rope snap or TNT blast): `rules.ts` for the rule, `physics.ts` for its size and mass, `main.ts` and `blocks.ts` for its look and flow.
- TNT and knock numbers (`TNT_*`, `KNOCK_GAP`, `KING_HITS`): `physics.ts`.
- Nothing may hang in the air (only balloons float): cannon-es never wakes a sleeping body whose support went away, so `wakeUnsupported` in `physics.ts` wakes any sleeping body with nothing under its bottom edge (`SUPPORT_EVERY`, `SUPPORT_GAP`); a body held by a rope or string is left alone.
- Physics feel (masses, knock-out and ice thresholds, settling): `physics.ts`; slow cases are in `tests/goblin-siege-physics.test.ts`.
- Camera framing: `views.ts`. Looks: `scenery.ts`, `catapult.ts`, `blocks.ts`, `goblins.ts`.
- A new state that is hard to reach: add a query hook in `dev.ts`.
- A new fort is built in place and grows into view (`createFortView.build(fort, true)`); dropping one from the air makes the stacks explode in cannon-es, so `build`'s `dropHeight` is not used by the game.

## Tests

- `tests/goblin-siege.test.ts` (rules, forts, views)
- `tests/goblin-siege-physics.test.ts` (slow; stability of every fort, snapshot/restore replay, the Mega Boulder)
- `tests/goblin-siege-audit.test.ts` (the sloppy-player audit: fort 9 and one fort per world in a quick run; all 50 forts x 3 seeds with `FULL_TESTS=1`, about 20 minutes)
