# Security

## What's protected
The Anthropic and Materials Project keys, and the money a live campaign spends.

## Rules
- Keys live in `.env`, which git ignores. Never commit, log or print them.
- The public site is static: no backend, no keys, no accounts, no visitor data.
- Live campaigns run only when `ATHANOR_LIVE=1` is set. Otherwise the API returns 403.
- The backend is a local tool. Don't put it on the public internet.
- Text from a campaign log is shown as text, never as HTML.

## Reporting a problem
Open a GitHub issue. Leave keys and personal details out of it.
