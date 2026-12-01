# Batter Up map

Baseball over six innings: answer right, then time a tap on the power bar to hit when batting and to pitch when fielding; every play is planned and acted out by the whole team.

## Files

- `main.ts`: the game loop, learning loop, batting half and wiring of everything below
- `rules.ts`: pure game state, hits, outs, base running, calls and spoken lines (`swingResult`, `pitchResult`, `makeOut`, `groundPlay` (the ground ball table), `chainLabel`, `thrownLineStep` (the thrown-out call waits for the hit's own call and the play waits for it), `advance`, `applyHit`, `applyOut`, `newGame`, `HIT_KINDS`)
- `advance.ts`: which runners take the extra base on a hit and whether a throw gets one (`sendRunners`, `throwTime`, `runnerTime`): judged by the same throw that is acted out (`throwArrival` in `choreo.ts`), with nothing hidden added
- `power.ts`: the power bar's maths and zones (`barPower`, `barSweep`, `batZone`, `pitchZone`, `passTime`)
- `powerbar.ts`: the power bar on screen and its tap (`createPowerBar`, `barWord`, `barZones`)
- `gait.ts`: how people speed up from standing (`runTime`, `runDistance`, `speedToCover`)
- `pitching.ts`: the bottom half, where we pitch (`createPitching`, `PitchingHost`)
- `choreo.ts`: the script of a play: runs, throws and ball (`planPlay`, `checkScript`, `roundRoute`)
- `defense.ts`: who fields, relays, covers and backs up, from the textbook (`assignDefense` for hits and outs, `REACTION`, `POSITIONS`, `baseSpot`)
- `batted.ts`: batted-ball paths for every hit and out kind (`planBatted`, `isFair`, `BattedKind`)
- `flight.ts`: ball paths and field measurements (`BASE_SPOTS`, `MOUND`, `POSITION_SPOTS`, `groundHeight`)
- `play.ts`: runs a planned play on the real people (`createPlayRunner`, `PlayHost`): curved routes (`viaFor`), the pose each ball calls for (`refinePose`), glove to hand (`transferBlend`), every fielder's eyes on the ball, the wide turn at a bag (`wideTurn`), a bend that never crowds another fielder (`safeVia`), runners looking back at the ball between bags, and the return of the ball to the pitcher after the play (the last second, which a tap skips)
- `actions.ts`: fielding actions such as scoop, charge, short hop, throw (overhand, sidearm, crow hop), catch (basket, over the shoulder, sliding), dive, stretch, pivot and tag (`createActions`, `buildPose`, `FIELDER_POSES`, `posesHead`)
- `mover.ts`: running (speeding up from standing), the head following the ball (`headGoal`, `stepHead`), first steps, banking, gathering and curved routes (`arcVia`, `routeVia`, `RunOptions`) for people (`createMover`, `yawTo`, `lunge`)
- `person.ts`: the jointed person rig (`createPerson`, `Pose`, `PERSON_SCALE`)
- `characters.ts`: ball, pitcher, catcher, umpire and the batter (`createBall`, `createPitcher`, `createCatcher`, `SWING_CONTACT`)
- `teams.ts`: rival teams, colours and team lines (`TEAMS`, `pickRival`, `coloursOf`, `ourAbbr`)
- `field.ts`: ballpark, scoreboard and sky (`buildField`, `boardDotCentres`)
- `layout.ts`: camera views and HUD layout (`homeView`, `wideView`, `moundView`, `hudLayout`, `playBand`)
- `hud.ts`: scoreboard, bases, banners and the question panel (`createHud`, `BannerKind`)
- `effects.ts`: fireworks and other particles (`createEffects`, `fireworkColour`)
- `dev.ts`: dev query hooks (`forcedPlay`, `devStart`, `devPower`, `devBar`, `devSweep`, `devSwing`, `devPlayAt`, `devRandom`, `devChain`)
- `voice.ts`: every spoken line that is not a fact (`VOICE_LINES`)

## Dev hooks

- `?play=<kind>`: force every ball in play to that kind. Hits: `single-liner`, `single-grounder`, `single-bloop`, `single-chopper`, `double-gap`, `double-line`, `double-wall`, `triple-corner`, `triple-gap`, `homer-liner`, `homer-moonshot`, `homer-scraper`. Outs: `pop`, `foul-pop`, `fly`, `liner`, `diving`, `ground`, `double-play`, `force-second`, `force-third`, `force-home`, `tag-home`, `double-off`.
- `?start=top|bottom&bases=101&outs=1`: begin in that half with runners on first, second, third (three digits) and 1 or 2 outs.
- `?power=<0..1>`: the power bar is held at that height; a tap (or `swing=1`) hits there.
- `?bar=bat|pitch`: 1 s after the first question, the bar opens with no answer recorded (`pitch` needs `start=bottom`).
- `?swing=1`: with `bar`, taps by itself 0.5 s after the bar opens. `?sweep=<s>`: forces the bar's seconds for one empty-to-full swing.
- `?seed=<n>`: seeds every dice roll of a play. `?playAt=<s>`: freezes the play (people, ball, runners) at that time until reloaded (the people hold too: they only move as far as the play has run, so a held frame is the real pose). Change `playAt` in the address with `history.replaceState` to step a play frame by frame.
- `?chain=6-4-3`: forces that ground play (scorebook label: `5U-3`, `1-2-3`, `3-6-3`, `6-4`...) when the bases and outs allow it (e.g. `chain=1-2-3&bases=111`, `5U-3&bases=110`, `6-4-3&bases=100`, `6-2&bases=001` for the tag at home).
- `?inning=<1..6>` (with `start=top|bottom`) begins in that inning; `?us=<n>&them=<n>` sets each side's runs so far. Together they reach a walk-off: `?inning=6&start=bottom&us=3&them=2&bases=011&outs=1`.
- `?play=<kind>` works in both halves (a right answer forces that hit or out).
- Example: `npm run shots -- "batter-up?play=double-play&start=bottom&bases=110&outs=1" --start --wait 6000` (the "Play ball!" banner covers the first 2.5 s)

## Where changes go

- A new kind of hit or out: type and weights in `rules.ts`, path in `batted.ts`, fielder script in `choreo.ts` and `defense.ts`, hook name in `dev.ts`.
- Who covers or relays a ball: `defense.ts` (`assignDefense`, hits and outs; `checkScript` in `choreo.ts` fails a play where a position idles, two fielders run into each other or a tag has no ball first).
- Idle infielders the ball goes past (dive-miss, leap) and the batter on a ball in the air: `planHit` and `planOut` in `choreo.ts`. `checkScript` also fails two fielders closer than 0.8 on any play (hits too), and a fielder who dives or leaps within 0.8 of the ball or in a throw's way.
- Which ground play a fielder makes for the bases and outs: `groundPlay` in `rules.ts` (a table of the textbook plays, with `GroundPlay.steps` that `applyOut` and `planOut` follow). Whether a runner takes an extra base or is thrown out: `sendRunners` in `advance.ts`.
- A new fielder action or pose: `actions.ts` (and `person.ts` if a limb needs it); the script says `scoop`, `settle` or `receive` and `refinePose` in `play.ts` picks the pose that fits the ball. How people move (head, first step, bank, gather, slide, peel off): `mover.ts` and `characters.ts`; none of it changes when anyone arrives (`gait.ts` keeps that), and `via` only bends the way there.
- How close a play at a base is: the ball's path and its `kick` off the wall in `batted.ts` (it decides when the fielder has it), the gathers (`GATHER`, `GATHER_WALL`, `GATHER_FLY`), `MOST_DELAY` and `throwArrival` in `choreo.ts`. A triple is always a throw to third the batter just beats; `checkScript` fails a hit where a throw could have beaten a runner, or the ball goes to the pitcher while one is running.
- Innings, mercy rule or base running: `rules.ts`. The odds of a swing or pitch by bar height: `swingResult` and `pitchResult` in `rules.ts`, the zones in `power.ts`.
- How fast people run or balls fly: `gait.ts`, the speed constants in `defense.ts` and `flight.ts`, `BATTED_SLOWER` in `batted.ts`.
- Camera or screen fit: `layout.ts`.
- Team names, colours or lines: `teams.ts`, then `voice.ts` and `npm run voice`.

## Tests

- `tests/batter-up.test.ts` (the bar, the odds and the pace are in its last sections)
- `tests/voice.test.ts` (inning, lead and final speech lines)
