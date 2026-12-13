# BriefReady — Post-Round 3 Product Roadmap

Every feature currently shipped in BriefReady operates zero-login without external paid databases, invented budgets, or fabricated durations. Future institutional evolution focuses on team workflows:

1. **Empirical Clarification Prior Calibration (Team Opt-In)**
   - Allow agencies connecting anonymized historical project telemetry to calibrate counterfactual branch weights ($w_b$) per domain instead of static conservative priors (`0.35 / 0.35 / 0.15 / 0.15`), while still keeping projections separate from confirmed client scope.

2. **Asymmetric Cryptographic Client Sign-Off (Detached JWS / WebAuthn)**
   - Extend SHA-256 Proof-Carrying Manifests (`briefready-manifest-v1`) and Handover Capsules (`briefready-capsule-v1`) with client digital signatures so verification proves **who** approved scope negotiations and final briefs—beyond tamper detection alone.

3. **Distributed Edge Rate Limiting**
   - Move `/api/extract` IP rate limiting from bounded per-instance memory (`MAX_RATE_BUCKETS = 1000`) to distributed Vercel KV / Upstash Redis for consistent throttling under concurrent serverless scaling.

4. **Bidirectional Issue Graph Export (Linear / Jira / GitHub Issues)**
   - Sync verified requirement IDs, approved Given–When–Then Acceptance Conditions, chosen Negotiation Package buckets, and Blast Radius dependency edges directly to issue trackers while preserving client evidence provenance links.

5. **Expanded Multilingual & Code-Switched Local Grammars**
   - Strengthen deterministic offline extraction rules beyond English and basic Hinglish terms so zero-API fallback retains higher recall on regional code-switched WhatsApp threads.
