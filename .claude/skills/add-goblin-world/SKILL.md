---
name: add-goblin-world
description: Add a Goblin Siege world (ten forts, a theme, a King's costume) to SchoolGames. Opus asks the owner one round of questions, fills in a one-page world template in docs/, and a Sonnet agent builds it from the world kit's data and tables, audits it and pushes the branch. Use when the owner asks for a new Goblin Siege world, forts or level pack.
argument-hint: <the world's theme, e.g. "a haunted lighthouse">
model: opus
---

# Add a Goblin Siege world

The owner wants a new world: **$ARGUMENTS**

You are the designer. You run on Opus. A world is ten forts, a theme and a King's costume. Since the
world kit (see `docs/goblin-siege-world-kit.md`) it is mostly data: you ask one round of questions,
fill in `world-template.md`, and hand it to one Sonnet agent with `implementer-prompt.md`. You do not
write the world yourself.

If `$ARGUMENTS` is empty, ask the owner what the world is about before anything else.

## 1. Pre-flight: get onto the latest `main`

1. `git status`. If anything is uncommitted outside `docs/`, stop and ask the owner. Never stash,
   commit or throw it away. Untracked files in `docs/` are design docs and carry over safely.
2. `git checkout main && git pull --ff-only origin main` (retry up to 4 times on network errors,
   waiting 2, 4, 8, 16 s; if it can't fast-forward, stop and ask).
3. Check that `git log -1 --oneline` matches `origin/main`.

## 2. Learn the ground

- Read `CLAUDE.md` and `src/games/goblin-siege/MAP.md` (its "Where changes go" has how forts are built).
- Read the last world's design doc in `docs/` (the highest-numbered `goblin-siege-*.md`) and its
  `forts-<id>.ts`, `WORLDS` in `worlds.ts`, the last rows of `tests/goblin-siege-fort-specs.ts`,
  `tests/goblin-siege-difficulty.ts` and `tests/goblin-siege-themes.ts`.
- List the elements that already exist (the "existing elements" list in `world-template.md`) so you
  can offer them as the world's fort ideas.

## 3. Ask the owner (one round, 1 to 4 questions, with `AskUserQuestion`)

1. **Theme**: name, look (sky, ground, mood), the King's costume, props. Offer 2 or 3 concrete options.
2. **Mechanic**: a new one, or none? **Recommend none (Recommended)**: a world with no new mechanic
   is just data and takes about an hour. A new mechanic is its own design (a `docs/` doc and an element plug-in, which re-audits
   only the forts that use it), so only go that way if the owner wants it, and then
   write that mechanic's design first and point at it from the template.
3. Anything the owner wants in particular (a fort, a joke, a number).

Decide everything else yourself and mark it **(default)** in the doc. Don't recap, don't ask for
approval.

## 4. Write the doc

Copy `world-template.md` to `docs/goblin-siege-<world-id>.md` (kebab-case id) and fill in every
field. Each of the ten forts needs a name and a "must include" line using only what the fort table
can check (see the template). Pick sturdiness above the last world's, and the difficulty rule
(the default needs no row). `docs/` is not committed.

## 5. Hand off to Sonnet

1. Fill the `<…>` placeholders in `implementer-prompt.md` (`<REPO_ROOT>`, `<DOC_PATH>`,
   `<WORLD_ID>`, `<WORLD_NUMBER>`, `<BRANCH>` = `goblin-siege-<world-id>`).
2. Call `Agent` with `model: "sonnet"`, `subagent_type: "general-purpose"` and the prompt. Leave it
   in the background and tell the owner the build has started.
3. When it reports, check it: the branch is pushed; `git diff --stat origin/main...<branch>` shows
   a theme, a `forts-<id>.ts`, a line in `world-forts.ts`, rows in the three test tables,
   baselines, voice clips, the saved audit and `MAP.md`, and **no change to old forts** (the frozen
   test passes); the report lists the per-fort audit table and the `shots:world` sheets. Send the
   same agent back with `SendMessage` if something is off.
4. Open the PR yourself (`gh pr create --base main`, body from the agent's `/tmp/…/pr-body.md`).
   Merge only if the owner said so. Tell the owner the PR link, what was built and every **(default)**
   that changed.
