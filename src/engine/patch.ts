import { ensureUniqueRecordIds } from "./gate.ts";
import type {
  DeltaPatchResult,
  ProposedPatch,
  RankedQuestion,
  RequirementRecord,
  RevisionEntry,
} from "./types.ts";

function findExactMatch(text: string, regex: RegExp): string | null {
  const m = regex.exec(text);
  return m ? m[0] : null;
}

function extractPageNum(text: string): number | null {
  const words: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
  };
  const m = text
    .toLowerCase()
    .match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[-\s]+pages?\b/);
  if (!m) return null;
  if (/^\d+$/.test(m[1])) return parseInt(m[1], 10);
  return words[m[1]] ?? null;
}

/**
 * Step 1 of Delta-Patcher: Propose changes WITHOUT mutating records or brief.
 * Anchors reply spans strictly to `replySourceId` (`reply_offsets`) so reply offsets
 * never highlight unrelated text in the original request. Also flags conflicting client replies.
 */
export function proposeClientReplyPatches(
  records: RequirementRecord[],
  activeQuestions: RankedQuestion[],
  clientReplyText: string,
  replySourceId = "src_reply_1"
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
    resolvedDecisionId?: string,
    proposedStatus: RequirementRecord["status"] = "confirmed"
  ) => {
    const existing = records.find(predicate);
    const quoteIdx = reply.indexOf(replyQuote);
    const replyOffsets: [number, number] | null =
      quoteIdx >= 0 ? [quoteIdx, quoteIdx + replyQuote.length] : null;

    proposals.push({
      patchId: `patch_${seq++}`,
      targetId: existing ? existing.id : `new_${fallbackCategory}_${replySourceId}_${seq}`,
      targetLabel: existing ? existing.statement : `Missing ${fallbackCategory.replace(/_/g, " ")}`,
      targetCategory: existing ? existing.category : fallbackCategory,
      previousStatus: existing ? existing.status : "missing",
      proposedStatement,
      proposedStatus,
      proposedPolarity,
      originalQuote: existing?.source_quote ?? null,
      replySourceId,
      replyQuote,
      replyOffsets,
      resolvedDecisionId,
      explanation,
      decisionState: "pending",
    });
  };

  // 1. Page count in reply (including conflict detection against existing confirmed page scope)
  const pageMatch = findExactMatch(
    reply,
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[-\s]+pages?\b/i
  );
  if (pageMatch) {
    const replyPageNum = extractPageNum(pageMatch);
    const existingConfirmedPage = records.find(
      (r) =>
        r.category === "scope_pages" &&
        r.status === "confirmed" &&
        extractPageNum(r.statement + " " + (r.source_quote ?? "")) !== null
    );
    const prevPageNum = existingConfirmedPage
      ? extractPageNum(existingConfirmedPage.statement + " " + (existingConfirmedPage.source_quote ?? ""))
      : null;

    if (existingConfirmedPage && prevPageNum !== null && replyPageNum !== null && prevPageNum !== replyPageNum) {
      pushProposal(
        (r) => r.id === existingConfirmedPage.id,
        `Conflicting page count (${prevPageNum} vs reply ${replyPageNum} pages) — confirm final count`,
        pageMatch,
        "required",
        `Conflict detected: prior confirmed scope specified ${prevPageNum} page(s), reply says "${pageMatch}". Marked unclear until confirmed.`,
        "scope_pages",
        undefined,
        "unclear"
      );
    } else {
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
        (r) => r.status === "unclear" && /order|alternative|flow|booking/i.test(r.statement),
        `Confirmed workflow choice: ${label}`,
        chosenQuote,
        "required",
        `Resolved ${q1.id} from client reply.`,
        q1.targetCategory,
        "D1_FLOW"
      );
    }
  }

  // 5. Conflicting payment / login negation or confirmation
  const noMatch = findExactMatch(
    reply,
    /\b(?:no\s+(?:chatbot|login|payments?|payment\s+gateway)|skip\s+(?:chatbot|login|payments?))\b/i
  );
  const yesMatch = findExactMatch(reply, /\b(?:yes(?:,\s*include\s+[^.!?\n,;]+)?)\b/i);

  if (noMatch) {
    const conflictsConfirmedPayment =
      /payment/i.test(noMatch) &&
      records.some((r) => r.category === "payments" && r.status === "confirmed" && r.polarity === "required");
    if (conflictsConfirmedPayment) {
      pushProposal(
        (r) => r.category === "payments" && r.status === "confirmed",
        `Conflicting payment requirement vs reply ("${noMatch}") — confirm if excluded`,
        noMatch,
        "excluded",
        `Conflict detected: prior payment requirement vs reply "${noMatch}". Marked unclear until confirmed.`,
        "payments",
        undefined,
        "unclear"
      );
    } else if (records.some((r) => r.polarity === "tentative" && r.status === "unclear")) {
      pushProposal(
        (r) => r.polarity === "tentative" && r.status === "unclear",
        `Excluded after client reply: ${noMatch}`,
        noMatch,
        "excluded",
        "Tentative item explicitly declined by client reply.",
        "features"
      );
    }
  } else if (yesMatch && records.some((r) => r.polarity === "tentative" && r.status === "unclear")) {
    pushProposal(
      (r) => r.polarity === "tentative" && r.status === "unclear",
      `Confirmed optional item: ${yesMatch}`,
      yesMatch,
      "required",
      "Tentative item explicitly confirmed by client reply.",
      "features"
    );
  }

  return proposals;
}

/**
 * Step 2 of Delta-Patcher: Applies ONLY explicitly approved proposals.
 * Preserves original `source_id` / `source_quote` / `offsets` separate from
 * `reply_source_id` / `reply_quote` / `reply_offsets`.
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
    const isConflictPatch = p.proposedStatus === "unclear";
    const nextVersion = idx >= 0 ? (updated[idx].version ?? 1) + 1 : 1;

    const rev: RevisionEntry = {
      version: nextVersion,
      timestamp: new Date().toISOString(),
      action: "patched",
      previousStatement: idx >= 0 ? updated[idx].statement : undefined,
      newStatement: p.proposedStatement,
      note: p.explanation,
    };

    if (idx >= 0) {
      const prev = updated[idx];
      const nextFlags = (prev.flags ?? []).filter(
        (f) => f !== "RELATIVE_DATE" && f !== "TENTATIVE" && f !== "CONDITIONAL"
      );
      if (isConflictPatch && !nextFlags.includes("CONTRADICTION")) {
        nextFlags.push("CONTRADICTION");
      }

      updated[idx] = {
        ...prev,
        statement: p.proposedStatement,
        status: p.proposedStatus,
        polarity: p.proposedPolarity,
        // Keep original source span strictly untouched; record reply span separately!
        source_id: prev.source_quote ? prev.source_id ?? "src_orig" : p.replySourceId,
        source_quote: prev.source_quote,
        offsets: prev.source_quote ? prev.offsets : null,
        reply_source_id: p.replySourceId,
        reply_quote: p.replyQuote,
        reply_offsets: p.replyOffsets,
        provenance: "client_reply",
        evidence_valid: !isConflictPatch,
        semantic_support: isConflictPatch ? "partial" : "verified",
        stale_evidence: false,
        user_edited: false,
        verified: !isConflictPatch && p.proposedStatus === "confirmed",
        approval_state: !isConflictPatch && p.proposedStatus === "confirmed" ? "client_confirmed" : "unreviewed",
        version: Math.max(2, nextVersion),
        flags: nextFlags,
        tags: [
          ...new Set([
            ...(prev.tags ?? []).filter((t) => t !== "Needs Re-verification"),
            isConflictPatch ? "Reply Conflict" : "Confirmed (v2)",
          ]),
        ],
        edit_history: [...(prev.edit_history ?? []), rev],
      };
    } else {
      updated.push({
        id: p.targetId,
        category: p.targetCategory,
        statement: p.proposedStatement,
        status: p.proposedStatus,
        polarity: p.proposedPolarity,
        source_id: p.replySourceId,
        source_quote: p.replyQuote,
        offsets: p.replyOffsets,
        reply_source_id: p.replySourceId,
        reply_quote: p.replyQuote,
        reply_offsets: p.replyOffsets,
        dependencies: [],
        provenance: "client_reply",
        evidence_valid: !isConflictPatch,
        semantic_support: isConflictPatch ? "partial" : "verified",
        verified: !isConflictPatch && p.proposedStatus === "confirmed",
        approval_state: !isConflictPatch && p.proposedStatus === "confirmed" ? "client_confirmed" : "unreviewed",
        version: 2,
        tags: [isConflictPatch ? "Reply Conflict" : "Confirmed (v2)"],
        edit_history: [rev],
      });
    }

    if (p.resolvedDecisionId && !isConflictPatch) {
      resolvedDecisionIds.add(p.resolvedDecisionId);
    }
    patchesApplied.push({
      targetId: p.targetId,
      previousStatus: p.previousStatus,
      newStatus: p.proposedStatus,
      replyQuote: p.replyQuote,
      explanation: p.explanation,
    });
  }

  return {
    updatedRecords: ensureUniqueRecordIds(updated),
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
  clientReplyText: string,
  replySourceId = "src_reply_1"
): DeltaPatchResult {
  const proposals = proposeClientReplyPatches(
    records,
    activeQuestions,
    clientReplyText,
    replySourceId
  ).map((p) => ({ ...p, decisionState: "approved" as const }));
  return applyApprovedPatches(records, proposals);
}
