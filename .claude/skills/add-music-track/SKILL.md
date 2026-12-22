---
name: add-music-track
description: Add or change a procedural music track in space-rocks (src/music.js sequencer, playMusic calls, SONGS.md). Use when the task mentions music, a soundtrack, a theme for a state or level, or tempo/melody changes.
argument-hint: "[track name and mood, and when it should play]"
---

# Add or change a music track

Task: $ARGUMENTS

## Read first
1. `SONGS.md`: sequencer architecture, the note tuple format `[freq, dur, vol, type]`, the existing tracks and the state diagram.
2. `src/music.js`: the `TRACKS` object, `playMusic` and `stopMusic`.
3. Existing `playMusic(` call sites in `src/game.js` and `src/station.js` (grep), to see where tracks switch.

## Steps
1. Add a `name: { stepTime, steps[] }` entry to `TRACKS` in `src/music.js`. `steps` loop continuously; `[]` is a rest; several tuples in one step play together. Keep each note's `dur` ≤ `stepTime`, and keep volumes in line with the existing tracks (they share one master bus).
2. Wire `playMusic('<name>')` into the right state transition in `src/game.js`. `playMusic` no-ops if that track is already playing, so calling it every frame is safe but wasteful. Prefer calling it on transitions.
3. Document the track in `SONGS.md` using the same format as the others (quote line, description, then a property table with Tempo / Loop / voices / Trigger), and update the state diagram if the flow changed.
4. Verify:
   - Run `npm test` to catch runtime errors.
   - Audio can't be checked headless. Tell the user to listen with `npm run dev`, and give the `?level=N` URL that reaches the track fastest (dev server only).
