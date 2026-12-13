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

  // 3. Content / hosting ownership in reply (including "IT department handles hosting and maintenance")
  const ownerMatch = findExactMatch(
    reply,
    /\b(?:we(?:'ll| will)?\s+(?:send|provide|write|supply)\s+[^.!?\n,;]+|client\s+(?:provides|sends)\s+[^.!?\n,;]+|you\s+(?:handle|manage)\s+(?:hosting|deployment)|[a-z0-9\s]+(?:department|team|college|org(?:anisation|anization)?|client)\s+(?:handles?|manages?|owns?)\s+(?:hosting|maintenance|deployment)(?:[^.!?\n,;]*))\b/i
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

  // 6. Payment Gateway / Integration Selection ("Razorpay is selected for paid workshops", "Use Stripe")
  const gatewayQuote = findExactMatch(
    reply,
    /\b(?:[a-z0-9\s]+)?(?:razorpay|stripe|paypal|payu|cashfree|phonepe|upi)\b[^.!?\n]*/i
  );
  if (gatewayQuote && !/\b(not\s+decided|undecided|not\s+sure|or)\b/i.test(gatewayQuote)) {
    const gwName = gatewayQuote.match(/\b(razorpay|stripe|paypal|payu|cashfree|phonepe|upi)\b/i)?.[1] ?? gatewayQuote;
    pushProposal(
      (r) =>
        r.category === "payments" &&
        r.status !== "confirmed" &&
        /\b(gateway|upi|card|payment\s+method|razorpay|stripe|refund)\b/i.test(`${r.statement} ${r.source_quote ?? ""}`),
      `Confirmed payment gateway selected: ${gwName} ("${gatewayQuote.trim()}")`,
      gatewayQuote.trim(),
      "required",
      `Payment gateway (${gwName}) confirmed by client follow-up.`,
      "payments",
      "D2_PAYMENTS"
    );
  }

  // 7. Numeric Percentage Threshold Revision ("attendance threshold changes from 75% to 80%")
  const pctChangeExec =
    /(?:[^.!?\n]*?\b(?:changes?|updated?|revised|increased|reduced|raised|lowered|now)\b[^.!?\n]*?(?:from\s+(\d+(?:\.\d+)?%)\s+)?\bto\s+(\d+(?:\.\d+)?%)[^.!?\n]*)/i.exec(
      reply
    );
  if (pctChangeExec) {
    const newPct = pctChangeExec[2];
    const oldPctHint = pctChangeExec[1];
    const existingPctRec = records.find(
      (r) =>
        /\d+(?:\.\d+)?%/.test(`${r.statement} ${r.source_quote ?? ""} ${r.condition_text ?? ""}`) &&
        (!oldPctHint || `${r.statement} ${r.source_quote ?? ""}`.includes(oldPctHint))
    );
    const updatedStmt = existingPctRec
      ? existingPctRec.statement.replace(/\d+(?:\.\d+)?%/g, newPct)
      : `Confirmed updated threshold rule: ${pctChangeExec[0].trim()}`;

    pushProposal(
      (r) => Boolean(existingPctRec && r.id === existingPctRec.id),
      updatedStmt.includes(newPct) ? updatedStmt : `${updatedStmt} (updated to ${newPct})`,
      pctChangeExec[0].trim(),
      "required",
      `Numeric threshold updated ${oldPctHint ? `from ${oldPctHint} ` : ""}to ${newPct}; dependent criteria require re-verification.`,
      existingPctRec?.category ?? "features"
    );
  }

  // 8. Numeric Duration Deadline Revision ("The deadline changes to 21 days" / "Extend the deadline from 15 days to 21 days")
  const durChangeExec =
    /(?:[^.!?\n]*?(?:\b(?:deadline|delivery|timeline|launch)\b[^.!?\n]*?\b(?:changes?|updated?|revised|extend(?:ed)?|moved|now)\b|\b(?:extend(?:ed)?|revise[sd]?|move[sd]?|change[sd]?|update[sd]?)\b[^.!?\n]*?\b(?:deadline|delivery|timeline|launch)\b)[^.!?\n]*?(?:\bto|\bnow)\s+(\d+\s+(?:business\s+|working\s+)?(?:days?|weeks?|months?))[^.!?\n]*)/i.exec(
      reply
    ) ??
    /(?:[^.!?\n]*?\b(?:deadline|delivery|timeline|launch)\b[^.!?\n]*?\b(?:changes?|updated?|revised|extend(?:ed)?|moved|now)\b[^.!?\n]*?\b(\d+\s+(?:business\s+|working\s+)?(?:days?|weeks?|months?))[^.!?\n]*)/i.exec(
      reply
    );
  if (durChangeExec && !dateMatch) {
    const newDur = durChangeExec[1];
    pushProposal(
      (r) => r.category === "timeline" && /\b(\d+\s+(?:days?|weeks?|months?)|asap|next\s+|not\s+specified)/i.test(`${r.statement} ${r.source_quote ?? ""}`),
      `Revised target delivery window: ${newDur} ("${durChangeExec[0].trim()}")`,
      durChangeExec[0].trim(),
      "required",
      `Deadline duration revised to ${newDur} from client follow-up.`,
      "timeline",
      "D5_LAUNCH"
    );
  }

  // 9. Explicit Feature Removal / Cancellation ("Multilingual support is removed entirely")
  const removalRegex =
    /([^.!?\n;]+?)\s+(?:is|are|was|were)\s+(?:removed|dropped|cancelled|canceled|eliminated)(?:\s+entirely|\s+completely)?|(?:remove|drop|cancel|eliminate)\s+([^.!?\n;]+?)(?:\s+entirely|\s+completely)?(?:[.,;!?]|$)/gi;
  let remM: RegExpExecArray | null;
  while ((remM = removalRegex.exec(reply)) !== null) {
    const fullQuote = remM[0].replace(/[.,;!?]+$/, "").trim();
    const subjPhrase = (remM[1] ?? remM[2] ?? "").trim();
    if (!subjPhrase) continue;
    const subjTokens = subjPhrase
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && !/^(feature|support|option|item|requirement|this|that)$/.test(w));

    const matchByTokens = (r: RequirementRecord) => {
      const hay = `${r.statement} ${r.source_quote ?? ""}`.toLowerCase();
      return subjTokens.length > 0 && subjTokens.some((tok) => hay.includes(tok));
    };

    pushProposal(
      matchByTokens,
      `Removed / excluded per client follow-up: ${subjPhrase}`,
      fullQuote,
      "excluded",
      `Client explicitly removed "${subjPhrase}" — moved out of scope.`,
      "features"
    );
  }

  // 10. Conditional role / participant rules ("Allow external non-college participants to register, but certificates remain student-only")
  const roleCondExec =
    /([^.!?\n]*?\b(?:allow(?:ed)?|permit(?:ted)?|enable[sd]?|support(?:ed)?)\b[^.!?\n]*?\bbut\b[^.!?\n]*?\b(?:only\b|student-only|college\s+students?|restricted\s+to)\b[^.!?\n]*)/i.exec(
      reply
    );
  if (roleCondExec) {
    const condClause = roleCondExec[0].replace(/[.,;!?]+$/, "").trim();
    pushProposal(
      (r) =>
        r.status !== "confirmed" &&
        /\b(external|participant|guest|eligibility|role)\b/i.test(`${r.statement} ${r.source_quote ?? ""}`),
      `Confirmed role-scoped rule: ${condClause}`,
      condClause,
      "required",
      "Participant scope and restriction confirmed with explicit conditional boundary.",
      "features"
    );
  }

  // 11. Unchanged Budget / Constraint Confirmation ("The maximum budget remains ₹25,000")
  const budgetRemainsQuote = findExactMatch(
    reply,
    /\b(?:[^.!?\n]*?\bbudget\b[^.!?\n]*?\b(?:remains?|unchanged|same|stays?)\b[^.!?\n]*[₹$€£]\s*\d[\d,]*(?:\.\d+)?)/i
  );
  if (budgetRemainsQuote) {
    const cleanB = budgetRemainsQuote.replace(/[.,;!?]+$/, "").trim();
    pushProposal(
      (r) => r.category === "payments" && /\bbudget\b/i.test(`${r.statement} ${r.source_quote ?? ""}`),
      `Budget constraint reconfirmed unchanged: ${cleanB}`,
      cleanB,
      "required",
      "Existing budget ceiling explicitly reaffirmed unchanged by client reply.",
      "payments"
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
        (f) =>
          f !== "RELATIVE_DATE" &&
          f !== "TENTATIVE" &&
          f !== "CONDITIONAL" &&
          f !== "OPTIONAL_DEFERRED" &&
          f !== "ALTERNATIVE"
      );
      if (isConflictPatch && !nextFlags.includes("CONTRADICTION")) {
        nextFlags.push("CONTRADICTION");
      }

      // Refresh condition_text if a numeric threshold (%) changed inside the revised statement
      let nextCondition = prev.condition_text;
      const newPctMatch = p.proposedStatement.match(/\d+(?:\.\d+)?%/);
      if (newPctMatch && prev.condition_text && /\d+(?:\.\d+)?%/.test(prev.condition_text)) {
        nextCondition = prev.condition_text.replace(/\d+(?:\.\d+)?%/g, newPctMatch[0]);
      }

      updated[idx] = {
        ...prev,
        statement: p.proposedStatement,
        status: p.proposedStatus,
        polarity: p.proposedPolarity,
        condition_text: nextCondition,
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
            ...(prev.tags ?? []).filter((t) => t !== "Needs Re-verification" && t !== "Superseded"),
            isConflictPatch
              ? "Reply Conflict"
              : p.proposedPolarity === "excluded"
              ? "Excluded (v2)"
              : "Confirmed (v2)",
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
