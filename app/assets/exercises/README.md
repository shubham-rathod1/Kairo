# Exercise demos

Train shows a looping demo for an exercise when `src/lib/train/media.ts` has an entry for its id
(ids are in `src/lib/train/catalog.ts`). Put files here (`back-squat.gif` or `.webp`, square, about
480 px, under 300 KB each) and add a line:

```ts
'back-squat': { source: require('../../../assets/exercises/back-squat.gif'), credit: 'Name, licence' },
```

Only ship demos Kairo is allowed to use: our own, bought with an app licence, or under an open licence
that allows commercial apps (CC0, CC BY, CC BY-SA with credit shown). Checked so far (Dec 2026):

- yuhonas/free-exercise-db: the code is Unlicense, but its maintainer says the images' source is unknown
  and use is "at your own risk". Not used.
- ExerciseDB GIFs (RapidAPI): commercial licence, not open. Not used.
- wger.de exercise images: CC BY-SA with per-image authors, mostly still drawings, and few animations.
  Usable with credit if we want still pictures.
