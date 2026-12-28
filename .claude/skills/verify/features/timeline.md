# Timeline replay

Plays the recorded log and scrubs to any moment.

## Sub-features
- `timeline.play`: play, pause and speed
- `timeline.scrub`: drag, or use the arrow, Home and End keys

## How to get to it (user POV)
- The Play button and slider under the header.
- Space, arrow keys, Home and End, when focus is not in a field.

## Driving it with Playwright
Preconditions: the server is up and `doctor` passes.
- `node $S/flows.mjs timeline` rewinds to 0, requires the empty state, plays until a hypothesis appears, pauses, presses End and counts the verdicts.

## Gotchas
- Agent notes stream as thousands of events. `web/lib/pacing.ts` plays each passage in at most 30 steps, so event numbers jump during notes.
