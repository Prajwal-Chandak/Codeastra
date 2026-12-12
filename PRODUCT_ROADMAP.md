# BriefReady — Post-Round 3 Product Roadmap

Every item currently shipped in Round 3 operates cleanly without authentication, external paid databases, or invented probabilities. Future post-hackathon evolution focuses on institutional team workflows:

1. **Empirical Clarification Prior Calibration (TeamOpt-In)**
   - Allow agencies that connect project telemetry to calibrate counterfactual branch weights (`w_b`) from anonymized historical project outcomes rather than fixed conservative heuristic priors (`0.35 / 0.35 / 0.15 / 0.15`), while still separating estimates from confirmed client scope.

2. **Cryptographic Client Sign-Off (Signatures Beyond Hashing)**
   - Upgrade Proof-Carrying Brief manifests (`briefready-manifest-v1`) with asymmetric client co-signing (e.g., WebAuthn / detached JWS signatures) so verification can authenticate **who** approved scope revisions in addition to detecting payload tampering.

3. **Distributed Edge Rate Limiting**
   - Move `/api/extract` per-IP rate limiting from bounded warm-container memory (`MAX_RATE_BUCKETS = 1000`) to distributed Vercel KV / Upstash Redis for consistent enforcement under horizontal serverless scaling.

4. **Bidirectional Ticket Export (Linear / Jira / GitHub Issues)**
   - Export verified requirement IDs, approved Given–When–Then acceptance conditions, and Blast Radius dependency edges directly as structured issue graphs while preserving original client evidence links.

5. **Multilingual & Code-Switched Local Rules**
   - Expand offline deterministic grammar patterns beyond English and basic Hinglish tokens so offline fallback retains strong recall on mixed regional-language WhatsApp threads even when no LLM key is present.
