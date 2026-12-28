---
name: verify
description: Prove a change to the ATHANOR replay site works. Builds and serves the site locally, drives it in headless Playwright the way a visitor would, and saves screenshots. Use after any change under web/, before saying a UI change is done, or to screenshot the landing card, dashboard, tour or 3D viewer.
---

# Verify the ATHANOR replay site

Covers the web replay: no API keys, model weights or spend. It does not cover live campaigns, which cost money and need `ATHANOR_LIVE=1`; ask Dylan first. Backend changes are checked with `cd backend && make test && make lint`.

All commands run from the repo root. `S=.claude/skills/verify/scripts`.

## Launch
- `$S/serve.sh start` builds `web/` and serves it on port 3111. It prints `ready:` once campaigns load. Set `PORT` for another port.
- After any code change: `$S/serve.sh stop && $S/serve.sh start`. The server serves the last build, not your edits.
- It writes `web/.next`, so don't run it beside `npm run dev`.
- Use `http://athanor.localhost:3111`. On plain `localhost` the app also looks for a backend on port 8000 and logs an error when there is none.

## Doctor
`$S/serve.sh doctor` is read-only. It fails unless this script's own server is up, and lists the campaigns being served.

## Drive
- `node $S/flows.mjs` plays all six flows on both campaigns, in about 35 seconds. Name one to run it alone: `node $S/flows.mjs tour`.
- `node $S/shots.mjs <label>` captures the landing card and dashboard at phone, laptop and wide sizes, with an accessibility scan of each.
- `cd web && npm test && npm run typecheck && npm run lint` covers the logic.
- What each flow proves: [features/README.md](features/README.md).

## Evidence
- `.verify/flows/` and `.verify/<label>/`, both gitignored. Flows also save the printed proposal as a PDF.
- **Open the screenshots.** The flows once passed while three sections overlapped; layout needs eyes.
- A flow fails on any console error, page error or failed request.

## Cleanup
`$S/serve.sh stop` stops only the server it started. Evidence stays.
