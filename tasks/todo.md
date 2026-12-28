# ATHANOR — Autonomous Research Campaign Platform

**One line:** An agentic platform that runs multi-round scientific research campaigns —
proposes falsifiable hypotheses, tests them against physics-based models, refutes its own
ideas, learns across rounds, and ends with a testable experimental proposal.

**Posture:** sell the vision. Breadth of domain coverage + the self-refuting loop are the pitch.
Scientific honesty is a *feature* and is surfaced in the UI (confidence, OOD flags, proxy labels).

Repo: https://github.com/dylancc5/athanor · Architecture notes: `.claude/project-context.md`

---

## Capability boundary (stated in every closing proposal)
Reaches: anything decided by a few hundred atoms over a few picoseconds.
Does NOT reach: bulk mechanical properties, long-timescale kinetics, device-level
performance, cost/manufacturability — those come from retrieval + heuristics.

---

## Phase 0 — Foundations ✅ DONE
- [x] `Candidate` / `Objective` / `Spec` / `Measurement` / `Hypothesis` / `Artifact` / `Proposal` / `Ledger`
- [x] `Scorer` and `Generator` protocols
- [x] Typed event union + append-only JSONL campaign log
- [x] **Replay mode** — deterministic replay verified (same log → identical state, twice)
- [x] Multi-objective Pareto ranking (non-dominated sort, verified)
- [x] Out-of-process worker harness — forced by `OMP: Error #15` between torch and tblite
- [x] Isolated uv env per scorer (`backend/Makefile`: server / mace / xtb / fairchem)
- [x] TS contracts generated from pydantic, discriminants forced required so the union narrows
- [x] Fixture campaign from real calculations, for frontend development
- [x] Public repo + MIT license + README

### Scorers verified running locally
- [x] MACE-MP-0 `medium`, CPU/float32 (MPS cannot hold the float64 model) — 32-atom energy in ~2 s
- [x] GFN2-xTB via tblite — molecular **and periodic** both work
- [x] RDKit
- [x] Materials Project API
- [x] ODAC23 `EquiformerV2-S2EF-ODAC` checkpoint loads (Python 3.11 / torch 2.4.1 / scipy 1.14.1)

### Hero measurement — validated
- [x] Vacancy-mediated CI-NEB migration barrier: supercell ≥8 Å, vacancy created, **hopping ion pinned**
      during endpoint relaxation, barrier = **maximum uphill climb** (not peak − endpoint, which hides
      the metastable interstitial). **Li₃PS₄ = 0.280 eV vs literature 0.2–0.5.** Li₃ErCl₆ = 0.170 eV.
      Two earlier implementations were silently wrong by orders of magnitude — see project-context.md.

---

## Phase 1: Parallel build ✅ DONE
Campaign loop, agents, scorers, workers, pore geometry, replay UI and six 3D views.

## Phase 2: Campaigns
- [x] MOF water harvesting: recorded with live agents, opens first on the site
- [x] Solid-state Li conductor: recorded, real physics, scripted agent text (disclosed on the site)
- [ ] Drug thermostability: not recorded. Costs API money, so it needs Dylan's go-ahead

## Phase 3: Ship
- [x] Static replay build on Vercel
- [x] README architecture diagram
- [ ] Deploy the 2026-12-27 cleanup

## Phase 4: Video
- [x] Script, recorder, narration timing
- [ ] Re-record: the site and tour have changed since the last take

## Cleanup pass (2026-12-27)
- [x] Verify skill: six flows on both campaigns, screenshots, accessibility scan
- [x] Remove unused files; untrack `.playwright-mcp/`
- [x] New landing card, dashboard and tour
- [x] README
- [x] `docs/PRODUCT.md`, `docs/DESIGN.md`, `docs/SECURITY.md`, linked from `CLAUDE.md`

---

## Decisions
- Name → ATHANOR
- Opening campaign → MOF water harvesting (2026-12-27; was solid-state Li conductor)
- Campaign count → 3, chosen as distinct visual archetypes
- **Campaign 3 → molecular-crystal polymorph stability. NO proteins, docking, or binding affinity;
  Boltz-2 dropped entirely.**
- Stack: Next.js 15 + React 19 + react-three-fiber v9 (single rendering substrate, no 3Dmol.js)
  + FastAPI
- Model split: Opus 5.5 for Strategist/Skeptic/Analyst/Controller, Haiku 5.5 for parsing
- Public demo is replay-only; the goal input politely declines to spend API budget
- CUT: PFAS scavenger (archetype collides with MOF), green ammonia catalyst (slab = flat gray plane)
- AVOID: superconductors (Tc not predictable from MLIPs — would be fiction);
  MACE-OMAT-0 / MACE-OFF23 (academic-only licensing)
- Reserve archetypes: twisted 2D bilayer moiré, rare-earth-free magnets, Mars regolith ISRU

## Review (2026-12-27)
Problems the cleanup found and fixed, beyond looks:
- The MOF replay took about 58 minutes at 1×; it now takes about 96 seconds.
- A build would have published a failed local run. `PUBLISHED` now decides what ships.
- The tour said "refuted" on an inconclusive run.
- eV values were labelled kJ/mol.
- LiAlCl4 was marked a best trade-off while Li3PS4 matched or beat it on both objectives.
- The 3D view showed a forward-only barrier (0.200 eV) where the measurement is 0.282 eV.

The recorded logs are unchanged. The last two are still in them, and the site corrects for both.
