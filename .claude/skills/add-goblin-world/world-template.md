# Goblin Siege: World <N>, <Name> (forts <first>–<last>) — design

Status: agreed with the owner on <YYYY-MM-DD>. Implement exactly this. Anything marked **(default)**
was not discussed and may be adjusted if it plays or looks badly; say so in the summary.

Read `CLAUDE.md`, `src/games/goblin-siege/MAP.md` and `.claude/skills/add-goblin-world/implementer-prompt.md`.
Mirror the last world (`<last world doc>`). Old forts never change.

## 1. Mechanic

<"None: only elements that exist." (recommended) or a pointer to the mechanic's design doc and the
milestone that builds it first.>

Existing elements a fort can use: wood, stone, ice, tnt, jelly, glass blocks; plain, helmet,
balloon, shield and King goblins; hooks and ropes, links (rope bridges), bounce pads, movers
(`axis`, `range`, `period`), low gravity zones, boulders and ramps, portals, conveyor belts (each is an element plug-in in `src/games/goblin-siege/plugins/`).

## 2. Theme row (`worlds.ts`)

```
{ name: '<Name>', sky: 0x……, ground: 0x……, dirt: 0x……, hills: [0x……, 0x……, 0x……],
  scenery: [<parts>], kingCape: 0x……, kingTrim: 0x……, kingGear: '<gear>', stoneTint: 0x……,
  sturdiness: <last world's + something> }
```

- Props and mood (the `scenery` parts: <part, with its counts, places and colours>).
- King's gear: <costume>.
- Reuse the kit's parts where they fit (`SceneryPart` in `scenery-parts.ts`: `snow`, `dunes`,
  `no-sky`, `lighting`, `sun-disc`, `cloud-tint`, `fog`, `cacti`, `dead-trees`, `puddles`,
  `fireflies`, `volcano`, `cracks`, `embers`, `cloud-bank`, `islands`, `birds`, and the one-off
  scenes). Anything it cannot make is a new part (a type in `scenery-parts.ts`, a builder in
  `scenery-kit.ts`): say what it looks like.

## 3. Difficulty

Default rule (no row in `tests/goblin-siege-difficulty.ts`): the world's saved average is at least
the previous world's + 0.2 rocks, and no fort under 4.5 rocks. State a different rule here and
add a `DIFFICULTY` row only if the owner asked for one. The agent tunes with `npm run tune -- --world <N>`
(each fort's `TUNING`), then sturdiness and fort details if that is not enough; it never loosens the audit.

## 4. Forts (`forts-<id>.ts`, `<ID>_FORTS`, one per row; the 10th has the King)

| #         | Name            | Must include (what the fort table can check)                                     |
| --------- | --------------- | -------------------------------------------------------------------------------- |
| <first+1> | `<Name>`        | warm-up, 5 goblins                                                               |
| …         | …               | e.g. `helmet: 2`, `balloon: 1`, `tnt: 1`, `links: 1`, `movers: 1`, `height ≥ 11` |
| <last+1>  | `<King's fort>` | every element so far, 7 goblins, the King on top                                 |

Each row becomes a `FORT_SPECS` row (`needs`, `exactly`, `atMost`, `kingOnTop`: see
`tests/goblin-siege-fort-specs.ts`). Goblin counts: 4 or more each, 12 × 12 m at most.

## 5. Voice (from `WORLDS`, nothing to write)

`World <N>: <Name>!` and `You beat the Goblin King! <Name> cleared!`. Run `npm run voice` and commit
the clips and `voice-lines.json`.

## 6. Definition of done

1. `npm run check` passes (unrelated load timeouts: rerun those files alone and report; the
   `tests/maps.test.ts` zoom test fails on main too).
2. `npm run audit` results committed; the difficulty rule met; per-fort table in the PR; old forts'
   saved results byte-identical.
3. `npm run audit -- --freeze` run last; `npm run shots:world -- <N>` sheets looked at.
4. Push the branch; write the PR body to a file and report its path.
