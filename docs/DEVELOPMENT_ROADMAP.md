# Development Roadmap

**Deadline: Round 1 submission closes 22 Dec 2026, 23:59 IST.** Plan dated 18 Dec. Dates below are targets; if the work slips, cut from the bottom of the list, never the top.

## Non-code deliverables (also scored; the business case is 70%)
- **Campus research**: a 10-question student survey (Google Form) sent out on 18 Dec, with 30+ responses collected by 20 Dec, plus 3 short interviews. Highlight one key insight and say how it shaped the design.
- 5-slide deck: Campus Insight, Solution, User Journey, Business Impact, Execution Plan (pilot, cost, risks, metrics).
- Video walkthrough of the prototype.

## Phases
| Phase | Target | Work | Depends on |
|---|---|---|---|
| 0 | 18 Dec | Visual check of repos, scaffold frontend and backend, DB on Neon, seed data, survey sent | none |
| 1 | 18 to 19 Dec | Port C's UI on our API (browse, menu, cart), auth, deploy skeleton to Vercel and Render | 0 |
| 2 | 19 to 20 Dec | **R1 group cart and split** (end to end) | 1 |
| 3 | 20 Dec | **R2 scheduler** with cutoff and cancellation quote | 1 |
| 4 | 21 Dec | **R3 partner dashboard** and badge; **R4 QR return and earn** | 1 (R4 uses delivery from R3) |
| 5 | 21 Dec | Swiggy MCP adapter (localhost), polish, responsive pass | 1 |
| 6 | 21 to 22 Dec | Record video, finish deck with survey findings, final deploy check | 2 to 5 |
| Buffer | 22 Dec | Submit by the evening, not at 23:55 | all |

## Milestones
- M1 Browse, cart and login working on the deployed URL.
- M2 Group split demo works with 3 users.
- M3 Scheduler enforces the 10-day cutoff and shows fee and refund.
- M4 Partner dashboard plus QR return awards points.
- M5 Video and deck submitted.

## Cut order if short on time
1. Swiggy MCP live calls (keep the code path; show the seed fallback).
2. Optional extras X1 to X4 (not started by default).
3. Admin verification UI (seed verified partners).
