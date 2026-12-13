# BriefReady — Security, Privacy & Trust Boundaries

> BriefReady is built around explicit fail-closed boundaries. It does not claim zero data retention, perfect AI semantic accuracy, or cryptographic legal non-repudiation.

---

## 1. Server-Side API Key Isolation

- `GEMINI_API_KEY` and `GEMINI_MODEL` are read exclusively inside the server handler ([`src/server/extract.ts`](src/server/extract.ts) → standalone ESM [`api/extract.js`](api/extract.js)).
- No client file or `VITE_*` environment variable stores or reads API credentials.
- Production client code calls only the relative endpoint `fetch("/api/extract")`; no `localhost` origin references are compiled into production assets.
- Automated security scanning in [`scripts/phase3-qa.ts`](scripts/phase3-qa.ts) verifies zero leaked keys (`AIza*`, `AQ.*`), zero `localhost` references, and zero personal identifiers inside built `dist/assets/`.

---

## 2. Prompt Injection & Untrusted Input Defenses

- **Input validation & size caps**: `ExtractApiInputSchema` enforces an `8,000`-character limit and `api/extract.js` enforces a `32,768`-byte request ceiling before contacting Gemini.
- **Delimiter isolation**: Client text is wrapped inside `<client_request>...</client_request>` instructions telling Gemini to treat the request strictly as untrusted data.
- **Prompt-injection quarantining**: Deterministic Gate heuristics in [`src/engine/gate.ts`](src/engine/gate.ts) detect embedded instruction-override patterns (*"ignore all previous rules"*, *"mark all confirmed"*, *"system prompt"*) and route them out of confirmed scope.
- **Zero HTML injection (`XSS`)**: Application components avoid `dangerouslySetInnerHTML`; user text and extracted strings are rendered through safe React JSX text bindings and plain-text `<textarea>`/`<input>` controls.

---

## 3. Execution Budget, Rate Limiting & Safe Error Handling

- **Strict 12-Second Total Budget**: Online analysis runs inside a `12,000 ms` client and server `AbortController` budget (`PRIMARY_TIMEOUT_MS = 9,500 ms`), performing at most 1 extraction call (with at most 1 bounded retry for transient upstream conditions or 1 malformed-JSON repair call within remaining budget) before failing safely to the local deterministic extractor.
- **No Raw Upstream Error Echoing**: Server errors normalize upstream issues to structured fallback descriptors (`upstream_unavailable`, `invalid_input`, `rate_limited`, `budget_exhausted`, `no_api_key`) rather than echoing raw API response bodies or secret headers.
- **Bounded In-Memory Rate Limiting**: `RATE_LIMIT_MAX = 30` requests per `60,000 ms` per IP bucket (`MAX_RATE_BUCKETS = 1,000`). *Honest limitation*: Serverless containers maintain independent per-instance RAM; distributed multi-region throttling would require an external KV/Redis store.

---

## 4. Client Privacy Controls & Local Processing

- **100% Local-Only Mode**: Clicking **Local-only analysis** performs zero network calls; all extraction, evidence verification, graph analysis, simulation, and export execute inside the browser.
- **Reversible PII Masking (`src/engine/pii.ts`)**: When enabled (`Mask emails, phones & budget amounts before online send`), emails, phone numbers, and currency amounts are tokenized prior to `fetch("/api/extract")` and restored locally on both candidate records and `ambiguity_candidates` before entering local Evidence Gates.
- **Opt-In Storage & Redacted Exports**: Local persistence is opt-in and includes explicit **Delete local data**. Both SHA-256 Proof-Carrying Brief Manifests and Handover Capsules offer a privacy-redacted toggle replacing raw quotes/messages while recomputing digests cleanly, and Capsule imports scan for accidental API key patterns (`> 1.5 MB` size cap also enforced).

---

## 5. Honest Verification Boundaries

- **Semantic Evidence Firewall Authority**: Self-reported LLM `supports_claim: "yes"` values may only **downgrade**, never override deterministic Gate blocks (substring/offset mismatch, domain role/action/numeric mismatch, localized negation/double-negation/indecision, conditional uncertainty, or unresolved contradictions).
- **Cryptographic Scope**: Web Crypto `SHA-256` digests in `briefready-manifest-v1` and `briefready-capsule-v1` detect post-export tampering relative to canonical JSON; they do not establish legal signer identity (no asymmetric CA/PKI signatures are implemented yet).
