import type {
  DeltaPatchResult,
  ProposedPatch,
  RankedQuestion,
  RequirementRecord,
} from "./types.ts";

function findExactMatch(text: string, regex: RegExp): string | null {
  const m = regex.exec(text);
  return m ? m[0] : null;
}

/**
 * Step 1 of Delta-Patcher: Propose changes WITHOUT mutating records or brief.
 * Keeps original quote and client reply quote separate until the user approves each patch.
 */
export function proposeClientReplyPatches(
  records: RequirementRecord[],
  activeQuestions: RankedQuestion[],
  clientReplyText: string
): ProposedPatch[] {
  const reply = clientReplyText.trim();
  if (!reply) return [];

  const proposals: ProposedPatch[] = [];
  let seq = 1;

  const pushProposal = (
    predicate: (r: RequirementRecord) => boolean,
    proposedStatement: string,
    replyQuote: string,
    proposedPolarity: RequirementRecord["polarity"],
    explanation: string,
    fallbackCategory: RequirementRecord["category"],
    resolvedDecisionId?: string
  ) => {
    const existing = records.find(predicate);
    const quoteIdx = reply.indexOf(replyQuote);
    const replyOffsets: [number, number] | null =
      quoteIdx >= 0 ? [quoteIdx, quoteIdx + replyQuote.length] : null;

    proposals.push({
      patchId: `patch_${seq++}`,
      targetId: existing ? existing.id : `new_${fallbackCategory}_${seq}`,
      targetLabel: existing ? existing.statement : `Missing ${fallbackCategory.replace(/_/g, " ")}`,
      targetCategory: existing ? existing.category : fallbackCategory,
      previousStatus: existing ? existing.status : "missing",
      proposedStatement,
      proposedStatus: "confirmed",
      proposedPolarity,
      originalQuote: existing?.source_quote ?? null,
      replyQuote,
      replyOffsets,
      resolvedDecisionId,
      explanation,
      decisionState: "pending",
    });
  };

  // 1. Page count in reply
  const pageMatch = findExactMatch(
    reply,
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[-\s]+pages?\b/i
  );
  if (pageMatch) {
    pushProposal(
      (r) => r.category === "scope_pages" && r.status !== "confirmed",
      `Confirmed page scope: ${pageMatch}`,
      pageMatch,
      "required",
      "Page count resolved from client reply.",
      "scope_pages",
      "D4_PAGES"
    );
  }

  // 2. Exact calendar date in reply
  const dateMatch = findExactMatch(
    reply,
    /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?)\b/i
  );
  if (dateMatch) {
    pushProposal(
      (r) => r.category === "timeline" && r.status !== "confirmed",
      `Confirmed target launch date: ${dateMatch}`,
      dateMatch,
      "required",
      "Exact calendar date resolved from client reply.",
      "timeline",
      "D5_LAUNCH"
    );
  }

  // 3. Content / hosting ownership in reply
  const ownerMatch = findExactMatch(
    reply,
    /\b(?:we(?:'ll| will)?\s+(?:send|provide|write|supply)\s+[^.!?\n,;]+|client\s+(?:provides|sends)\s+[^.!?\n,;]+|you\s+(?:handle|manage)\s+(?:hosting|deployment))\b/i
  );
  if (ownerMatch) {
    pushProposal(
      (r) => r.category === "content_owner" && r.status !== "confirmed",
      `Confirmed ownership: ${ownerMatch}`,
      ownerMatch,
      "required",
      "Content/asset ownership resolved from client reply.",
      "content_owner",
      "D6_CONTENT"
    );
  }

  // 4. Option letters (A / B) or explicit workflow words
  const q1 = activeQuestions.find((q) => q.id === "Q1_FLOW") ?? activeQuestions[0];
  if (q1) {
    const optAMatch = findExactMatch(
      reply,
      /\b(?:1[.)]?\s*A\b|option\s*A\b|whatsapp\s*(?:order|form)?)\b/i
    );
    const optBMatch = findExactMatch(
      reply,
      /\b(?:1[.)]?\s*B\b|option\s*B\b|online\s*checkout|full\s*cart)\b/i
    );
    const chosenQuote = optAMatch ?? optBMatch;
    if (chosenQuote) {
      const label = optAMatch ? q1.options[0] ?? "Option A" : q1.options[1] ?? "Option B";
      pushProposal(
        (r) => r.status === "unclear" && /order|alternative|flow/i.test(r.statement),
        `Confirmed workflow choice: ${label}`,
        chosenQuote,
        "required",
        `Resolved ${q1.id} from client reply.`,
        q1.targetCategory,
        "D1_FLOW"
      );
    }
  }

  // 5. Yes / no confirmation for tentative items
  const yesMatch = findExactMatch(reply, /\b(?:yes(?:,\s*include\s+[^.!?\n,;]+)?)\b/i);
  const noMatch = findExactMatch(
    reply,
    /\b(?:no\s+(?:chatbot|login|payments?)|skip\s+(?:chatbot|login))\b/i
  );
  if (yesMatch && records.some((r) => r.polarity === "tentative" && r.status === "unclear")) {
    pushProposal(
      (r) => r.polarity === "tentative" && r.status === "unclear",
      `Confirmed optional item: ${yesMatch}`,
      yesMatch,
      "required",
      "Tentative item explicitly confirmed by client reply.",
      "features"
    );
  } else if (noMatch && records.some((r) => r.polarity === "tentative" && r.status === "unclear")) {
    pushProposal(
      (r) => r.polarity === "tentative" && r.status === "unclear",
      `Excluded after client reply: ${noMatch}`,
      noMatch,
      "excluded",
      "Tentative item explicitly declined by client reply.",
      "features"
    );
  }

  return proposals;
}

/**
 * Step 2 of Delta-Patcher: Applies ONLY explicitly approved proposals,
 * preserving the original request quote in `source_quote` and storing `reply_quote` separately.
 */
export function applyApprovedPatches(
  records: RequirementRecord[],
  approvedPatches: ProposedPatch[]
): DeltaPatchResult {
  const updated = records.map((r) => ({ ...r }));
  const resolvedDecisionIds = new Set<string>();
  const patchesApplied: DeltaPatchResult["patchesApplied"] = [];

  for (const p of approvedPatches) {
    if (p.decisionState !== "approved") continue;
    const idx = updated.findIndex((r) => r.id === p.targetId);

    if (idx >= 0) {
      const prev = updated[idx];
      updated[idx] = {
        ...prev,
        statement: p.proposedStatement,
        status: p.proposedStatus,
        polarity: p.proposedPolarity,
        source_quote: prev.source_quote ?? p.replyQuote,
        reply_quote: p.replyQuote,
        offsets: prev.offsets ?? p.replyOffsets,
        provenance: "client_quote",
        verified: true,
        version: 2,
        flags: (prev.flags ?? []).filter(
          (f) => f !== "RELATIVE_DATE" && f !== "TENTATIVE" && f !== "CONDITIONAL"
        ),
        tags: [...new Set([...(prev.tags ?? []), "Confirmed (v2)"])],
      };
    } else {
      updated.push({
        id: p.targetId,
        category: p.targetCategory,
        statement: p.proposedStatement,
        status: p.proposedStatus,
        polarity: p.proposedPolarity,
        source_quote: null,
        reply_quote: p.replyQuote,
        offsets: p.replyOffsets,
        dependencies: [],
        provenance: "client_quote",
        verified: true,
        version: 2,
        tags: ["Confirmed (v2)"],
      });
    }

    if (p.resolvedDecisionId) resolvedDecisionIds.add(p.resolvedDecisionId);
    patchesApplied.push({
      targetId: p.targetId,
      previousStatus: p.previousStatus,
      newStatus: p.proposedStatus,
      replyQuote: p.replyQuote,
      explanation: p.explanation,
    });
  }

  return {
    updatedRecords: updated,
    resolvedDecisionIds: Array.from(resolvedDecisionIds),
    patchesApplied,
  };
}

/**
 * Convenience helper for automated pipelines/tests (proposes & approves all matched patches).
 */
export function applyClientReplyPatch(
  records: RequirementRecord[],
  activeQuestions: RankedQuestion[],
  clientReplyText: string
): DeltaPatchResult {
  const proposals = proposeClientReplyPatches(records, activeQuestions, clientReplyText).map(
    (p) => ({ ...p, decisionState: "approved" as const })
  );
  return applyApprovedPatches(records, proposals);
}
