# Guided tour

Plays the campaign with captions, opening the tab and 3D view each one describes.

## Sub-features
- `tour.captions`: every caption fires, in chapter order
- `tour.verdict`: the caption says "refutes" only when a hypothesis was refuted

## How to get to it (user POV)
- "Take the guided tour" on the landing card.
- "Guided tour" in the header.
- `/?tour=1`.

## Driving it with Playwright
Preconditions: the server is up and `doctor` passes.
- `node $S/flows.mjs tour` runs it at 4× with short captions and waits for `window.__athanorTour.state` to be `done`.

## Gotchas
- At normal speed the tour takes several minutes. `window.__athanorDwell` shortens captions; `video/record.mjs` uses it too.
