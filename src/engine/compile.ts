import type {
  CompiledBriefOutput,
  RankedQuestion,
  RequirementRecord,
} from "./types";

function assertNotHypothetical(record: RequirementRecord): void {
  const raw = record as RequirementRecord & { hypothetical?: boolean };
  if (raw.hypothetical === true || (raw.provenance as string) === "hypothetical") {
    throw new Error(
      `Hypothetical simulator scenario ("${record.id}") cannot be compiled into the project brief.`
    );
  }
}

/**
 * Deterministically compiles the editable brief, deliverables checklist,
 * and 3-tone client questions from verified RequirementRecords + ranked questions.
 * Zero LLM calls. Rejects any hypothetical simulator scenario.
 */
export function compileBrief(
  originalText: string,
  records: RequirementRecord[],
  activeQuestions: RankedQuestion[]
): CompiledBriefOutput {
  for (const rec of records) {
    assertNotHypothetical(rec);
  }

  const confirmedRequired = records.filter(
    (r) => r.status === "confirmed" && r.polarity === "required"
  );
  const confirmedExcluded = records.filter(
    (r) => r.status === "confirmed" && r.polarity === "excluded"
  );
  const unclear = records.filter((r) => r.status === "unclear");
  const missing = records.filter((r) => r.status === "missing");

  const originalRequestQuoted = originalText
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join("\n");

  const lines: string[] = [];
  lines.push("# Project Brief (Draft — Scope Intelligence)");
  lines.push("");
  lines.push("## 1. Confirmed Requirements");
  if (confirmedRequired.length === 0) {
    lines.push("- [To be confirmed] No explicit requirements have passed verification yet.");
  } else {
    for (const r of confirmedRequired) {
      const quotePart = r.source_quote ? ` _(Quote: "${r.source_quote}")_` : "";
      const tagPart = r.tags?.length ? ` [${r.tags.join(", ")}]` : "";
      lines.push(`- **${r.statement}**${quotePart}${tagPart}`);
    }
  }

  lines.push("");
  lines.push("## 2. Confirmed Exclusions (Out of Scope)");
  if (confirmedExcluded.length === 0) {
    lines.push("- None explicitly excluded in the request.");
  } else {
    for (const r of confirmedExcluded) {
      const quotePart = r.source_quote ? ` _(Quote: "${r.source_quote}")_` : "";
      lines.push(`- **Excluded:** ${r.statement}${quotePart}`);
    }
  }

  lines.push("");
  lines.push("## 3. Unclear Wording & Conditional Items (Needs Clarification)");
  if (unclear.length === 0) {
    lines.push("- None flagged.");
  } else {
    for (const r of unclear) {
      const quotePart = r.source_quote ? ` _(Quote: "${r.source_quote}")_` : "";
      const flagPart = r.flags?.length ? ` [${r.flags.join(", ")}]` : "";
      lines.push(`- [To be confirmed] ${r.statement}${quotePart}${flagPart}`);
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

  lines.push("");
  lines.push("## 5. Original Client Request (Verbatim)");
  lines.push(originalRequestQuoted);

  // Deliverables checklist: confirmed required checked; unclear & missing marked [To be confirmed]
  const checklistItems: CompiledBriefOutput["checklistItems"] = [];
  for (const r of confirmedRequired) {
    checklistItems.push({
      id: r.id,
      text: r.statement,
      checked: true,
      tbc: false,
    });
  }
  for (const r of confirmedExcluded) {
    checklistItems.push({
      id: r.id,
      text: `Out of scope: ${r.statement}`,
      checked: true,
      tbc: false,
      excluded: true,
    });
  }
  for (const r of [...unclear, ...missing]) {
    checklistItems.push({
      id: r.id,
      text: `${r.statement} — [To be confirmed]`,
      checked: false,
      tbc: true,
    });
  }

  const checklistMarkdown = [
    "# Deliverables Checklist",
    ...checklistItems.map((item) =>
      item.checked
        ? `- [x] ${item.text}`
        : `- [ ] ${item.text}`
    ),
  ].join("\n");

  // Top 5 prioritised active questions across 3 tones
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
      : ["- Initial project intent received (details pending confirmation)."]),
    "",
    "Before we lock in a timeline and start building, could you please clarify the items below?",
    "",
    ...topQuestions.map((q, i) => `${i + 1}. (${q.tier}) ${q.prompt}`),
    "",
    "Once confirmed, we will finalise the deliverables checklist and kick off.",
    "",
    "Best regards,",
  ];

  const markdownLines = [
    "# Client Clarification Questions (Prioritised)",
    "",
    ...topQuestions.map(
      (q, i) =>
        `${i + 1}. **[${q.tier}]** ${q.prompt}\n   - Options: ${q.options.join(", ")}\n   - _Why this rank:_ ${q.whyThisRank}`
    ),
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
  };
}
