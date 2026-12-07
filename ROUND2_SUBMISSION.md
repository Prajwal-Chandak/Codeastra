# CodeAstra India 2026 — Round 2 Submission Summary

- **Project**: BriefReady — Scope Intelligence
- **Tagline**: *Don't build on assumptions. Build on clarity.*
- **Team / Participant**: Team `PC@27` (Solo Builder)

## Core Judge Workflow (Zero Setup / Zero Login)

1. Open BriefReady -> Screen 0 immediately displays the Redline Desk intake editor, live Vagueness Radar, and sample chips.
2. Paste any vague client message -> Click **Mark it up** (or **Local-only analysis**).
3. Inspect the left immutable marked-up paper pane (`Confirmed`, `Unclear`, `Excluded + "not wanted"`, `Tentative`) tethered to Evidence Inspector audit cards on the right.
4. Open **Scope Lab (`2`)** to interactively test competing **Option A vs Option B** interpretations on the same customer task without contaminating confirmed scope.
5. Open **Questions (`3`)** to view the adaptive DAG, Greedy Marginal-Coverage ranking formula, WhatsApp/Email/Markdown pings, and Delta-Patcher.
6. Open **Brief (`4`)** to approve Given–When–Then acceptance conditions, update completion checkboxes, edit requirements or brief text, and copy/export `.md` / `.txt` / Print PDF.

## Key Engineering Reliability Fixes in Round 2

- **Defect 1 Fixed**: Verbatim quote matching now pairs with deterministic entity/feature, action, numeric quantity, actor binding, negation, and specificity validation (`gate.ts`).
- **Defect 2 Fixed**: Editing any requirement invalidates stale quotes and returns status to `unclear`; `compileBrief` enforces confirmation invariants independently of UI state.
- **Multi-Source Delta-Patching**: Reply offsets strictly highlight follow-up reply text (`src_reply_N`) rather than unrelated original characters (`src_orig`).
- **Live Reliability Verification**: 53 unit/regression tests, 52 benchmark cases, 11 Break Me adversarial checks, and browser E2E verification.
