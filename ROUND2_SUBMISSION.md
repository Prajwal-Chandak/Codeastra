# CodeAstra India 2026 — Round 2 Submission Summary

- **Project**: BriefReady — Intelligence Studio (*Clarity before code.*)
- **Tagline**: *Don't build on assumptions. Build on clarity.*
- **Team / Participant**: Team `PC@27` (Solo Builder)

## Core Judge Workflow (Zero Setup / Zero Login)

1. Open BriefReady -> Immediate **Studio Intake** (`Clarity before code.`) with live Vagueness Radar, clipboard paste, quick samples (`Restaurant`, `Healthcare`, `E-commerce`), Obsidian Dark / Warm Paper Light toggle, and `Ctrl/Cmd + K` Command Palette.
2. Click **Analyse request** (or **Local-only analysis** / **Run instant demo**).
3. Work inside the **3-region Intelligence Studio**:
   - **Left Source Panel**: Immutable original request + client reply tabs with bi-directional X-ray highlights and Margin Notes.
   - **Center Workspace**: `Overview` (with Scope Time Machine Lite), `Evidence Review` (clean hairline rows + Silent Assumption Detector), `Scope Lab` (animated branching + interactive previews), `Clarifications` (Assumption Auction budget selector + DAG + Delta-Patcher), `Acceptance` (Given–When–Then DoD), `Final Brief` (Focus Mode + checklist + export), and `Reliability Lab` (11-attack live matrix + quarantine log).
   - **Right Contextual Inspector**: Collapsible quote/offset/gate receipt & revision history panel.

## Key Engineering Reliability Fixes in Round 2

- **Defect 1 Fixed**: Verbatim quote matching now pairs with deterministic entity/feature, action, numeric quantity, actor binding, negation, and specificity validation (`gate.ts`).
- **Defect 2 Fixed**: Editing any requirement invalidates stale quotes and returns status to `unclear`; `compileBrief` enforces confirmation invariants independently of UI state.
- **Multi-Source Delta-Patching**: Reply offsets strictly highlight follow-up reply text (`src_reply_N`) rather than unrelated original characters (`src_orig`).
- **Live Reliability Verification**: 57 unit/regression tests, 52 benchmark cases, 11 Break Me adversarial checks, isolated `npm ci`, and multi-viewport browser QA.
