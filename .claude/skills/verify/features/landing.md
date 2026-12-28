# Landing card

What a first-time visitor sees: what ATHANOR is, one finding, and two ways in.

## Sub-features
- `landing.finding`: headline and chart match the campaign
- `landing.scripted`: a run with no model calls says its agent text was scripted
- `landing.enter`: "Explore the run" opens the finished campaign

## How to get to it (user POV)
- Open `/`. The first campaign in the manifest shows.
- Open `/?campaign=<id>`.
- Click ATHANOR in the dashboard header.

## Driving it with Playwright
Preconditions: the server is up and `doctor` passes.
- `node $S/flows.mjs landing` checks the headline, the number of chart rows, the scripted note, then enters the run and requires the replay to be at its last event.

## Gotchas
- The headline text lives in `web/lib/findings.ts`, and `findings.test.ts` checks it against the log. Change both together.
- The header route back to the card is not covered by the flow.
