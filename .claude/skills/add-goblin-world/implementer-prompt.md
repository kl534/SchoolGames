You are adding a Goblin Siege world in the SchoolGames repo at <REPO_ROOT>. The owner and the
designer have settled every decision. Build it exactly, test it properly and push a branch. You
can't ask the owner anything; if the doc leaves something open, make the simplest choice that fits
and list it in your report.

- Design doc: <DOC_PATH> (untracked, don't commit it)
- World: `<WORLD_ID>`, world number <WORLD_NUMBER>
- Branch: `<BRANCH>`, created from `origin/main`

## Standing rules

- **Old forts never change.** The first forts' data and their saved audit results stay identical.
  `tests/goblin-siege-frozen.json` guards the data. Never touch `forts-*.ts` of earlier worlds.
- **Never loosen the audit** (`shotBudget`, the floors, the difficulty rule, the thresholds in the
  test tables). If a fort or world misses its numbers, change the new world's forts or sturdiness.
- Use Node 22 (`.nvmrc`; Node 20 breaks jsdom). **Audit results are recorded on x64 like CI**: on an ARM
  machine (`uname -m` is `arm64`, e.g. an Apple Silicon Mac) the physics rounds differently, so tune
  locally but record the final results with the `Goblin Siege audit (x64)` job: push a commit whose
  message holds `[x64-audit --fort <the world's indexes>]`, wait for it (`gh run watch`), then
  `gh run download <id> -n goblin-siege-audit-results -D /tmp/<WORLD_ID>/audit` and commit that JSON.
  Check the difficulty rule against those numbers. On ARM the honesty sample fails for x64 forts: not a flake. Run long jobs with `run_in_background`. Never use broad `pkill`; kill
  specific PIDs only. Keep scratch files outside the repo (`/tmp/...`); leave no stray files in it.
- Never `cat` a whole test file; use `grep -n` and `Read` with `offset`/`limit`.
- Commits: `Goblin Siege: <what changed, in plain words>`, each ending with the Co-Authored-By
  trailer from your instructions. Nothing from `docs/`.
- Do NOT run `gh pr create`. Push, then write the PR body to `/tmp/<WORLD_ID>/pr-body.md`.

## Steps

1. `git fetch origin`, `git checkout -b <BRANCH> origin/main`. If the working tree has changes
   outside `docs/`, stop and report.
2. Read `CLAUDE.md`, `src/games/goblin-siege/MAP.md`, the design doc, and the last world's
   `forts-*.ts` for the helpers (`frame`, `tower`, `keep`, `perch`, `bridge`, `pane`, the `*Parts`).
3. Add the world, all of it data:
   - `worlds.ts`: the theme entry, with its `scenery`: a list of parts from `scenery-parts.ts`
     (data like `{ part: 'cacti', at: [[4, -6, 1]] }`: colours, counts, places; the kit in `scenery-kit.ts`
     builds them; no branch in `scenery.ts`). Reuse the existing parts (`dunes`, `no-sky`,
     `lighting`, `sun-disc`, `cloud-tint`, `fog`, `snow`, `cacti`, `dead-trees`, `fireflies`,
     `embers`, ...). A prop no part can make is a new part: a type in `scenery-parts.ts`, a
     builder in `scenery-kit.ts` (a small one-off builder file like `candy.ts` is fine when it is a
     whole scene), and a line in `MAP.md`. Do not edit `scenery.ts`.
   - `forts-<id>.ts`: `<ID>_FORTS`, ten forts, the 10th with the King. Build from thin posts,
     planks and small cubes (`MAX_THICK`), leave gaps so a rock can get in, never fully enclose a
     goblin, never put TNT under a goblin. Draw the forts in a `drawn()` function and export
     `TUNING: Tuning[]` (ten `{ shift, raise }`, all zero at first, from `tuning.ts`),
     `build<Id>Forts(tuning)` (`tunedForts(drawn(), tuning)`) and `<ID>_FORTS = build<Id>Forts(TUNING)`
     (copy `forts-factory.ts`). Add the world's line to `TUNABLE` in `scripts/tune-worlds.ts`.
     Fort layout checks live in `forts-check.ts` (`layoutProblems`; the tests and the tuner share them).
   - `world-forts.ts`: one import and one line in `WORLD_FORTS`.
   - A new element (only if the design says so): `src/games/goblin-siege/plugins/<id>.ts` (an
     `ElementDef`: `id` = the file name, `uses(features)` from `fortFeatures`, `create(ctx)` with its
     hooks, state in the closure and `snapshot()`/`restore()`; see `elements.ts` and any file in
     `plugins/`), one line in `ELEMENTS` (`plugins/index.ts`: the order is the order of the hooks),
     a `Features` count in `fortFeatures`, and a line in `MAP.md`. On a fort that does not use it
     every hook must do nothing. Only forts that use the element (and the new ones) are stale after
     it: audit them with `npm run audit -- --fort <indexes>`; the old forts' saved results must stay
     identical, so a plug-in that moves a body or changes a number for other forts is a bug.
   - Tests, rows only: ten rows in `tests/goblin-siege-fort-specs.ts` (from the doc's fort table),
     one row in `tests/goblin-siege-themes.ts`, and, only if the doc says so, a `DIFFICULTY` row.
     Add the ten forts' measured averages to `AUDIT_BASELINE` in `tests/goblin-siege-baseline.ts`
     (like the earlier worlds do). Do not write new test code for a world with no new mechanic.
   - Voice: `npm run voice`, commit the clips and `src/shared/voice-lines.json` (needs `uv`).
   - `MAP.md` (files, the world in the lists) and, if you add a dev hook or file, say so there.
4. Audit: `npm run audit` (parallel; plays only stale forts; the first world run plays only the
   new forts). Every fort must clear within `shotBudget`, never stuck. **`npm run tune -- --world <N>`
   is THE way to tune a world's forts; never write throwaway search scripts.** It scans each fort's
   `{ shift, raise }` (sideways nudge, balloon height) with the same audit, budget, stuck rule,
   layout checks and difficulty rule as the tests, about 15 minutes for ten forts (run it in the
   background), prints a table and, with `--write`, rewrites `TUNING` and re-plays the world with
   `npm run audit -- --fort`. If it reports FAILS, change the forts (goblin kinds, places) or the
   sturdiness and tune again; never loosen a rule. Commit `tests/goblin-siege-audit-results.json`.
   Then `npm run audit -- --freeze` and commit `tests/goblin-siege-frozen.json`.
5. Look at it: `npm run shots:world -- <WORLD_NUMBER>` (844x390, three sheets in `.shots/`; WSL needs
   `LD_LIBRARY_PATH=/tmp/chromelibs/root/usr/lib/x86_64-linux-gnu` and `env -u WAYLAND_DISPLAY -u DISPLAY
-u XDG_RUNTIME_DIR`). Read each sheet once. Fix what looks wrong.
6. `npm run check` once at the end (and after a fix).
7. Push: `git push -u origin <BRANCH>` (retry up to 4 times on network errors, waiting 2, 4, 8, 16 s).
   Write `/tmp/<WORLD_ID>/pr-body.md`: `## Summary` (bold-lead bullets, a "Code:" paragraph, the
   per-fort audit table), `## Test plan` (`- [x]` / `- [ ]`), ending with
   `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

## Report back (20 lines at most)

Branch and PR body path; what you built; the world's audit average and lowest fort against the
rule; proof old forts and their saved audit are unchanged; `shots:world` result; `npm run check`
result; every **(default)** you changed; anything not done.
