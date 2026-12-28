# ATHANOR web

The replay site. Next.js, React Three Fiber and Zustand; no backend needed.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # every suite
npm run typecheck
npm run lint
```

`public/campaigns/` holds the recorded runs the site plays. `lib/sync-campaigns.mjs`
copies them from `../campaigns/`; its `PUBLISHED` list decides which ones ship and in
what order.

Everything on screen is computed from a campaign's event log, starting in
`lib/campaign-state.ts`. `lib/contracts.ts` is generated from the backend with
`npm run gen:types`, so don't edit it by hand.
