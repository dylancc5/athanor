# 3D viewer

Turns the structures, pores, candidate map and hypothesis tree.

## Sub-features
- `viewer.views`: each offered view draws something
- `viewer.offer`: views the campaign has no data for are not offered

## How to get to it (user POV)
- The buttons above the 3D scene.
- `/?view=structure|trajectory|void|space|tree`.

## Driving it with Playwright
Preconditions: the server is up and `doctor` passes.
- `node $S/flows.mjs viewer` opens every view, fails if one shows its empty message, and saves a screenshot of each.

## Gotchas
- The check cannot tell a badly framed scene from a good one. Look at the `view-*.png` files.
- MOF offers five views and lithium four.
