# Listen map (`src/shared/listen/`)

The hear-again button of a sight-word question (`fact.listen`, from `src/shared/topics/sight-words.ts`) and of a baseball question (`fact.play`, read in full; label `Hear it again`). For a sight word the word is only heard, so the bar says `🔊 Which word?` and this round 🔊 button says the line again; for a baseball question the bar has a short line and the button says the whole question again. It sits centred under the question bar (`top: 30%`, 72 px, z-index 6, under the pause overlay); on a phone on its side (landscape, 500 px high or less) it moves to the left edge at mid height, because Batter Up's bar can drop below its scorebug and cover the centre and does not touch the game's timer.

`showFactMap(fact)` in `src/shared/maps/index.ts` shows it for a question (no `marks`) and `hideFactMap()` and a miss (`marks`) hide it. The games whose bar already has its own 🔊 (Penalty Kick, Zombie Blast, Asteroid Run, En Garde, Grape Gobble, Hitting Handballs) call `useOwnHearButton()` once, so only one speaker shows.

## Files

- `index.ts`: `showListenButton(fact)` (hides it for a fact with neither `listen` nor `play`), `hideListenButton()`, `useOwnHearButton(own = true)` (keeps it hidden for the rest of the page). One shared `button.sg-listen`, recreated if removed from the page. `pointerdown` says `promptSpeech(fact)` (taps within `LISTEN_DEBOUNCE_MS` are ignored); `pointerdown`, `pointerup`, `pointercancel` and `click` all stop propagation and prevent default so no game reads the tap as a swing, kick or shot.
- `listen.css`: the button's look
