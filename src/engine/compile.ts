import type {
  AcceptanceCondition,
  CompiledBriefOutput,
  RankedQuestion,
  RequirementRecord,
} from "./types.ts";

function assertNotHypothetical(record: RequirementRecord): void {
  const raw = record as RequirementRecord & { hypothetical?: boolean };
  if (raw.hypothetical === true || (raw.provenance as string) === "hypothetical") {
    throw new Error(
      `Hypothetical simulator scenario ("${record.id}") cannot be compiled into the project brief.`
    );
  }
}

/**
 * Compiler-level confirmation invariant (Defect 2 protection).
 * Even if UI state sets `status = "confirmed"`, the compiler rejects unverified,
 * stale-evidence, semantic-mismatch, or builder-proposed claims from Confirmed scope.
 */
export function isEligibleForConfirmedBrief(rec: RequirementRecord): boolean {
  assertNotHypothetical(rec);
  if (rec.status !== "confirmed") return false;
  if (rec.provenance === "builder_proposed") return false;
  if (rec.user_edited === true && rec.verified !== true) return false;
  if (rec.evidence_valid === false || rec.stale_evidence === true) return false;
  if (rec.semantic_support === "mismatch" || rec.semantic_support === "unverified") return false;
  if (rec.verified === false) return false;
  if (rec.provenance === "client_quote" && (!rec.source_quote || !rec.offsets)) return false;
  if (rec.provenance === "client_reply" && !rec.reply_quote && !rec.source_quote) return false;
  return true;
}

/**
 * Deterministically compiles the editable brief, deliverables checklist,
 * approved acceptance conditions, and 3-tone client questions. Zero LLM calls.
 */
export function compileBrief(
  originalText: string,
  records: RequirementRecord[],
  activeQuestions: RankedQuestion[],
  options?: {
    acceptanceConditions?: AcceptanceCondition[];
    completedChecklistIds?: Record<string, boolean>;
  }
): CompiledBriefOutput {
  for (const rec of records) {
    assertNotHypothetical(rec);
  }

  let rejectedFromConfirmedCount = 0;

  const confirmedRequired: RequirementRecord[] = [];
  const confirmedExcluded: RequirementRecord[] = [];
  const unclearOrInvalidated: Array<{ rec: RequirementRecord; compilerNote?: string }> = [];
  const missing: RequirementRecord[] = [];

  for (const r of records) {
    if (r.status === "missing") {
      missing.push(r);
      continue;
    }

    if (r.status === "confirmed") {
      if (!isEligibleForConfirmedBrief(r)) {
        rejectedFromConfirmedCount += 1;
        const note =
          r.stale_evidence || r.user_edited
            ? "Stale quote after user edit — re-verification required"
            : r.provenance === "builder_proposed"
            ? "Builder-Proposed — awaiting client confirmation"
            : "Failed compiler confirmation invariant";
        unclearOrInvalidated.push({ rec: r, compilerNote: note });
        continue;
      }

      if (r.polarity === "excluded") {
        confirmedExcluded.push(r);
      } else {
        confirmedRequired.push(r);
      }
    } else {
      unclearOrInvalidated.push({
        rec: r,
        compilerNote:
          r.approval_state === "builder_approved"
            ? "Builder-Approved [Awaiting Client]"
            : r.stale_evidence
            ? "Edited by user — original quote invalidated"
            : undefined,
      });
    }
  }

  const originalRequestQuoted = originalText
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join("\n");

  const lines: string[] = [];
  lines.push("# Project Brief (Draft — Scope Intelligence)");
  lines.push("");
  lines.push("## 1. Confirmed Requirements (Client-Verified Evidence)");
  if (confirmedRequired.length === 0) {
    lines.push("- [To be confirmed] No explicit requirements have passed verification yet.");
  } else {
    for (const r of confirmedRequired) {
      const quoteStr = r.reply_quote
        ? ` _(Client reply: "${r.reply_quote}")_`
        : r.source_quote
        ? ` _(Quote: "${r.source_quote}")_`
        : "";
      const condPart = r.condition_text ? ` _(Scope/Condition: ${r.condition_text})_` : "";
      const tagPart = r.tags?.length ? ` [${r.tags.join(", ")}]` : "";
      lines.push(`- **${r.statement}**${quoteStr}${condPart}${tagPart}`);
    }
  }

  lines.push("");
  lines.push("## 2. Confirmed Exclusions (Out of Scope)");
  if (confirmedExcluded.length === 0) {
    lines.push("- None explicitly excluded in the request.");
  } else {
    for (const r of confirmedExcluded) {
      const quotePart = r.source_quote ? ` _(Quote: "${r.source_quote}")_` : "";
      const condPart = r.condition_text ? ` _(Scope/Condition: ${r.condition_text})_` : "";
      lines.push(`- **Excluded:** ${r.statement}${quotePart}${condPart}`);
    }
  }

  lines.push("");
  lines.push("## 3. Unclear Wording, Edits & Builder Proposals (Needs Confirmation)");
  if (unclearOrInvalidated.length === 0) {
    lines.push("- None flagged.");
  } else {
    for (const { rec: r, compilerNote } of unclearOrInvalidated) {
      // Never print stale original quote as valid support when evidence was invalidated by user edits
      const quotePart =
        !r.stale_evidence && !r.user_edited && r.source_quote
          ? ` _(Quote: "${r.source_quote}")_`
          : r.stale_evidence
          ? " _(Original quote invalidated after edit)_"
          : "";
      const condPart = r.condition_text ? ` _(Condition: ${r.condition_text})_` : "";
      const flagPart = r.flags?.length ? ` [${r.flags.join(", ")}]` : "";
      const notePart = compilerNote ? ` (${compilerNote})` : "";
      lines.push(`- [To be confirmed] ${r.statement}${quotePart}${condPart}${flagPart}${notePart}`);
    }
  }

  lines.push("");
  lines.push("## 4. Missing Decisions ([To be confirmed])");
  if (missing.length === 0) {
    lines.push("- All tracked core decisions are present.");
  } else {
    for (const r of missing) {
      lines.push(`- [To be confirmed] ${r.statement}`);
    }
  }

  const approvedDoD = (options?.acceptanceConditions ?? []).filter(
    (ac) => ac.status === "approved" && !ac.needsReview
  );
  if (approvedDoD.length > 0) {
    lines.push("");
    lines.push("## 5. Approved Acceptance Conditions (Definition of Done)");
    for (const ac of approvedDoD) {
      lines.push(`- **${ac.requirementStatement}**: Given ${ac.given}, when ${ac.when}, then ${ac.then}.`);
    }
  }

  lines.push("");
  lines.push(`## ${approvedDoD.length > 0 ? "6" : "5"}. Original Client Request (Verbatim)`);
  lines.push(originalRequestQuoted);

  // Deliverables checklist: separates Scope Confirmed vs Implementation Completed!
  const completedMap = options?.completedChecklistIds ?? {};
  const checklistItems: CompiledBriefOutput["checklistItems"] = [];

  for (const r of confirmedRequired) {
    const done = Boolean(completedMap[r.id]);
    checklistItems.push({
      id: r.id,
      text: r.statement,
      scopeConfirmed: true,
      completed: done,
      checked: done,
      tbc: false,
    });
  }
  for (const r of confirmedExcluded) {
    const done = Boolean(completedMap[r.id]);
    checklistItems.push({
      id: r.id,
      text: `Out of scope: ${r.statement}`,
      scopeConfirmed: true,
      completed: done,
      checked: done,
      tbc: false,
      excluded: true,
    });
  }
  for (const { rec: r } of [...unclearOrInvalidated, ...missing.map((rec) => ({ rec }))]) {
    const done = Boolean(completedMap[r.id]);
    checklistItems.push({
      id: r.id,
      text: `${r.statement} — [To be confirmed]`,
      scopeConfirmed: false,
      completed: done,
      checked: false,
      tbc: true,
    });
  }

  const checklistMarkdown = [
    "# Deliverables Checklist (Scope vs Implementation Status)",
    ...checklistItems.map((item) => {
      const box = item.completed ? "[x]" : "[ ]";
      const scopeTag = item.scopeConfirmed ? "(Scope Confirmed)" : "(Scope Pending)";
      return `- ${box} ${item.text} ${scopeTag}`;
    }),
  ].join("\n");

  const topQuestions = activeQuestions.slice(0, 5);

  const whatsappLines = [
    "Hi! Thanks for sharing the project details. To make sure we quote and build the exact scope you want, could you confirm these quick points?",
    "",
    ...topQuestions.map((q, i) => {
      const opts = q.options.length > 0 ? `\n   ${q.options.join("  |  ")}` : "";
      return `${i + 1}. [${q.tier}] ${q.prompt}${opts}`;
    }),
  ];

  const emailLines = [
    "Subject: Quick Scope Clarifications Before We Start",
    "",
    "Hi,",
    "",
    "Thank you for sending over your project request. Based on your message, here is what we have confirmed so far:",
    ...(confirmedRequired.length > 0
      ? confirmedRequired.map((r) => `- ${r.statement}`)
      : ["- Core details to be finalized once the items below are confirmed."]),
    "",
    "Before locking the brief and timeline, please clarify these prioritised items:",
    ...topQuestions.map((q, i) => `${i + 1}. [${q.tier}] ${q.prompt}`),
    "",
    "Best regards,",
  ];

  const markdownLines = [
    "## Client Clarification Questions",
    "",
    ...topQuestions.map((q, i) => {
      const opts = q.options.length > 0 ? `\n  - Options: ${q.options.join(" / ")}` : "";
      return `${i + 1}. **[${q.tier} • score ${q.score.toFixed(2)}]** ${q.prompt}${opts}\n  - _Why this rank:_ ${q.whyThisRank}`;
    }),
  ];

  return {
    originalRequestQuoted,
    briefText: lines.join("\n"),
    checklistMarkdown,
    checklistItems,
    questionsByTone: {
      whatsapp: whatsappLines.join("\n"),
      email: emailLines.join("\n"),
      markdown: markdownLines.join("\n"),
    },
    confirmedCount: confirmedRequired.length,
    rejectedFromConfirmedCount,
  };
}
