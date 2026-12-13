# BriefReady — User Guide (Guided & Expert Modes)

> **Clarity before code.**
> Open BriefReady directly in the browser — **no login, account, or configuration required**.

---

## 1. Quick Start (First 60 Seconds)

1. **Enter or load a client request (`Screen0Intake`)**:
   - Paste an email, WhatsApp chat, or note into **Your Client Request** (up to **8,000 characters**).
   - Or click **Try Interactive Demo**, **Sample templates** (Restaurant, Clinic, E-Commerce, CampusConnect Event Portal, Healthcare, SaaS/B2B, Booking, Break Me), or **Import Capsule** to reopen an exported `.capsule.json` project file.
2. **Real-Time Vagueness Radar**:
   - As you type or paste, the local Vagueness Radar highlights subjective aesthetic terms (*modern, sleek*), vague timelines (*ASAP, soon*), and missing ownership cues before any network request runs.
3. **Optional Privacy Controls**:
   - Toggle **Mask emails, phones & budget amounts before online send** (`maskPiiBeforeSend`) to replace PII with reversible `[EMAIL_N]`, `[PHONE_N]`, and `[AMOUNT_N]` tokens before calling `/api/extract`.
   - Choose **Start Analysing** (online Gemini + deterministic Evidence Gates, falling back automatically inside a 12s budget) or **Local-only analysis** (100% browser-side deterministic engine; sends zero data off-device).

---

## 2. Guided Mode (Default Progressive 6-Stage Journey)

Guided Mode keeps everyday decisions clear and progressive without exposing raw graph internals unless you open **Expand details**:

1. **Stage 1 — Project Summary (`Overview`)**: View heuristic Readiness Score, positive contributors vs penalties, top improvements, open blockers, and one-click **Next Best Action**.
2. **Stage 2 — Understood Scope (`Evidence Review`)**: Browse requirements grouped by area, verify source quotes with X-ray highlighting, confirm verified client quotes (including bulk **Confirm Quote-Verified**), check **Source Coverage Audit** for any uncaptured clauses, review **Cross-Message Conflicts** from client replies, and dismiss or queue **Silent Assumptions**.
3. **Stage 3 — Potential Problems (`Stress Test & Mutation Lab & Reliability Lab`)**: Test budget/deadline/hosting/privacy feasibility without invented dollar or hour quotes, inspect semantic mutation test gaps against acceptance criteria, and inspect quarantined claims in **Gate Receipt / Break Me**.
4. **Stage 4 — Important Questions (`Scope Lab & Clarifications`)**: Compare hypothetical Option A vs Option B collision paths visually, rank client clarification questions under your question budget (`P0 / P1 / P2`), copy WhatsApp/Email/Markdown pings, and paste client replies into the **Delta-Patcher** for explicit change approval.
5. **Stage 5 — Plan Project (`Blast Radius, Negotiation & Acceptance`)**: Preview dependency ripple effects before committing scope changes, compare **Essential Launch / Balanced Delivery / Complete Vision** packages, and review/approve **Given–When–Then** acceptance criteria (including boundary cases and missing measurable NFR warnings).
6. **Stage 6 — Verified Brief (`Final Brief`)**: Inspect the formatted **Client View** or editable Markdown, switch across **5 Stakeholder Perspectives** (*Client, Developer, Designer, Tester/QA, Project Manager*), copy or export `.md` / `.txt` / Print PDF / SHA-256 **Proof-Carrying Manifest**, or export/import a signed **`.capsule.json` Handover Capsule**.

---

## 3. Expert Mode & Shortcuts

Toggle **Expert** in the top bar at any time without losing project state:

- **`Ctrl / Cmd + K`**: Open **Command Palette** to jump directly across sections or actions.
- **`1`–`8`**: Keyboard shortcuts across studio sections (`Overview`, `Evidence`, `Scope Lab`, `Clarifications`, `Blast Radius`, `Acceptance`, `Final Brief`, `Reliability Lab`).
- **Scope Time Machine**: Compare diffs between any historical snapshot (`v1 -> vN`) and non-destructively restore a prior baseline.
- **Opt-In Local Persistence**: Workspace continuity is saved only if explicitly enabled; click **Delete local data** anytime to clear saved state completely.
