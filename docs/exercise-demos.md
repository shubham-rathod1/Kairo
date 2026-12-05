# Exercise demo clips (Train)

Train shows a looping demo for every exercise that has a clip, in the exercise library, the day
template's Exercises tab and the live workout's play button. Exercises without one keep
"Demo coming soon" and the short text tips.

Clips are bundled in the app (work offline, ship with the APK or an OTA update) and only decode when a
demo is opened. With Reduce motion on, a demo rests on its first frame until tapped.

## Add more clips

1. Make the GIF: same model, plain grey studio, 640x360, about 30 frames at 100 ms, loop.
   Keep the source GIF in the project's `exercise-gifs/` folder.
2. Find the exercise id in `app/src/lib/train/catalog.ts` (for example `glute-bridge`). If the move is not
   in the library yet, add one `ex(...)` line there first.
3. Clean and convert (once: `pip3 install pillow numpy opencv-python-headless`):

   ```sh
   python3 scripts/exercise-demos/make-demo.py ~/Downloads/"glute bridge.gif" glute-bridge
   ```

   This removes the Gemini sparkle in the bottom-right corner (it finds it even when it is a few px
   off, and leaves a foot or bar that overlaps it untouched) and writes
   `app/assets/exercises/glute-bridge.webp`. Aim for 100-300 KB; if it says over 300 KB, rerun with
   `--quality 65`. Add `--check` to save a before/after zoom of the corner.
4. Add one line to `CLIPS` in `app/src/lib/train/media.ts`:

   ```ts
   'glute-bridge': require('../../../assets/exercises/glute-bridge.webp'),
   ```

   Two ids may share a clip when the move looks the same (`db-rdl` uses `romanian-deadlift.webp`).
5. `cd app && pnpm test` checks every line names a real exercise and an existing file, that no clip is
   unused, and that each is under 350 KB. Then `pnpm run update:android` from the repo root.

Rules: file name = exercise id + `.webp`, lowercase with hyphens. Only ship clips Kairo made or may use.

## Size

Batches 1-4 (Dec 2026): 22 exercises, 21 clips, about 3.1 MB. Each OTA update that adds clips downloads only
the new files. At about 150 KB a clip, all ~55 built-in exercises would add about 8 MB to the APK.

## Current clips

back-squat, push-up, db-bench-press, barbell-row, db-shoulder-press, romanian-deadlift (also db-rdl),
db-curl, bicycle-crunch, deadlift, lat-pulldown, leg-press, walking-lunge, plank, pull-up, triceps-pushdown, chest-fly (cable), lateral-raise, hammer-curl,
mountain-climbers, calf-raise, hip-thrust.
