# Word card map (`src/shared/wordcard/`)

After a miss on a vocabulary fact (`fact.meaning`, built in `src/shared/topics/vocabulary/index.ts` from `meanings-grade-<id>.ts`), `tapFlow` shows this card where the math miss pictures go: the asked word and its part of speech, a short definition, an example sentence with the word in yellow, and the answer ("Synonym: glad"). It says nothing: the miss reading is unchanged and `start(onDone)` calls `onDone` at once. A word without a meaning keeps the plain caption.

A missed sight-word fact (`fact.sight`, from `src/shared/topics/sight-words.ts`) gets the sight card instead: the word big and in lower case as written, and its sentence with the word in yellow. It says nothing either: the reveal reads the fact's line (`statementSpeech`).

## Files

- `index.ts`: `createWordCard(fact)` (a `MissPicture`: the sight card for `fact.sight`, the meaning card for `fact.meaning`, else null) and `devWordCard()`
- `card.ts`: `createWordCardElement(meaning, answer)`: the DOM (`sg-wc-` classes) and its `fit` (font scales `FIT_SCALES`, drops the answer line then the part of speech when short of room), `WORD_CARD_MAX_WIDTH`
- `card.ts` also has `createSightCardElement(sight)`: the sight card (`sg-wc-card is-sight`, same `fit` scales)
- `wordcard.css`: the card's look
- `lab.html`, `lab.ts`: dev-only lab

## Dev

- `?wordcard=off` (any game, dev build): no word cards.
- Lab: `npm run shots -- "/src/shared/wordcard/lab.html?word=happy&kind=synonym"`; `kind=synonym|antonym`, `answers=row|grid`, `green=0..3`; `view=all&grade=<id>` lists every card of a grade.
- Sight lab: `/src/shared/wordcard/lab.html?sight=their` (the card over four look-alike answers); `view=sight&list=pre-primer|primer|first|second|third` lists every sight card of a list. `?wordcard=off` hides the sight card too.
