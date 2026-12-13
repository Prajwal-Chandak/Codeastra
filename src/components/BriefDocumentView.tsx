import { AlertTriangle, CheckCircle2, FileCheck2, HelpCircle, ShieldAlert } from "lucide-react";
import type { AcceptanceCondition, CompiledBriefOutput, RequirementRecord } from "../engine/types";
import { friendlyCategoryLabel } from "../utils/plainEnglish";

interface BriefDocumentViewProps {
  uiMode?: "guided" | "expert";
  records: RequirementRecord[];
  compiled: CompiledBriefOutput;
  acceptanceConditions: AcceptanceCondition[];
  editedBriefText: string;
  isBriefManuallyEdited: boolean;
  originalText: string;
}

function renderFormattedInline(line: string): JSX.Element[] {
  const parts = line.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).filter(Boolean);
  return parts.map((chunk, i) => {
    if (chunk.startsWith("**") && chunk.endsWith("**")) {
      return <strong key={i}>{chunk.slice(2, -2)}</strong>;
    }
    if (chunk.startsWith("_") && chunk.endsWith("_")) {
      return (
        <em key={i} style={{ color: "var(--ink-secondary)" }}>
          {chunk.slice(1, -1)}
        </em>
      );
    }
    return <span key={i}>{chunk}</span>;
  });
}

export function BriefDocumentView({
  records,
  acceptanceConditions,
  editedBriefText,
  isBriefManuallyEdited,
  originalText,
}: BriefDocumentViewProps) {
  const confirmedRequired = records.filter(
    (r) =>
      r.status === "confirmed" &&
      r.polarity === "required" &&
      !r.stale_evidence &&
      r.provenance !== "builder_proposed"
  );
  const confirmedExcluded = records.filter(
    (r) =>
      r.status === "confirmed" &&
      r.polarity === "excluded" &&
      !r.stale_evidence
  );
  const unclearItems = records.filter(
    (r) =>
      r.status !== "missing" &&
      (r.status === "unclear" || r.stale_evidence || r.provenance === "builder_proposed")
  );
  const missingItems = records.filter((r) => r.status === "missing");
  const approvedDoD = acceptanceConditions.filter(
    (ac) => ac.status === "approved" && !ac.needsReview
  );

  // If the user edited the raw brief in Edit View, safely parse their edits into clean formatted JSX
  if (isBriefManuallyEdited) {
    const lines = editedBriefText.split(/\r?\n/);
    return (
      <article className="space-y-2.5 text-sm leading-relaxed" style={{ color: "var(--ink)" }}>
        {lines.map((raw, idx) => {
          const line = raw.trimEnd();
          if (!line.trim()) return <div key={idx} className="h-1" />;
          if (line.startsWith("# ")) {
            return (
              <h2 key={idx} className="text-xl font-bold tracking-tight pt-1 border-b pb-2" style={{ borderColor: "var(--rule)" }}>
                {line.slice(2)}
              </h2>
            );
          }
          if (line.startsWith("## ")) {
            return (
              <h3 key={idx} className="text-sm font-bold uppercase tracking-wider pt-3" style={{ color: "var(--teal)" }}>
                {line.slice(3)}
              </h3>
            );
          }
          if (line.startsWith("> ")) {
            return (
              <blockquote
                key={idx}
                className="pl-3 border-l-2 font-serif-paper italic text-[13px]"
                style={{ borderColor: "var(--teal)", color: "var(--ink-secondary)" }}
              >
                {line.slice(2)}
              </blockquote>
            );
          }
          if (line.startsWith("- ")) {
            return (
              <div key={idx} className="flex items-start gap-2 pl-2 text-[13px]">
                <span style={{ color: "var(--teal)" }}>&bull;</span>
                <div>{renderFormattedInline(line.slice(2))}</div>
              </div>
            );
          }
          return (
            <p key={idx} className="text-[13px]">
              {renderFormattedInline(line)}
            </p>
          );
        })}
      </article>
    );
  }

  return (
    <article
      className="rounded border p-5 sm:p-8 space-y-6 animate-fade-in max-w-5xl mx-auto leading-relaxed"
      style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)", color: "var(--ink)" }}
    >
      {/* Document Cover Header */}
      <header className="pb-4 border-b space-y-3" style={{ borderColor: "var(--rule)" }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: "var(--teal)" }}>
              <FileCheck2 className="w-4 h-4" aria-hidden="true" />
              <span>Verified Project Scope Document</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight mt-1">
              Project Requirements &amp; Clarity Brief
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs font-medium">
            <span className="px-2.5 py-1 rounded border" style={{ borderColor: "var(--teal)", backgroundColor: "var(--teal-soft)", color: "var(--teal)" }}>
              {confirmedRequired.length} Confirmed
            </span>
            <span className="px-2.5 py-1 rounded border" style={{ borderColor: "var(--amber)", backgroundColor: "var(--amber-soft)", color: "var(--amber)" }}>
              {unclearItems.length + missingItems.length} Open / Unclear
            </span>
            <span className="px-2.5 py-1 rounded border" style={{ borderColor: "var(--rule-strong)", color: "var(--ink-secondary)" }}>
              {confirmedExcluded.length} Excluded
            </span>
          </div>
        </div>
        <p className="text-xs sm:text-[13px] leading-relaxed" style={{ color: "var(--ink-muted)" }}>
          Prepared directly from verified client statements. Items without clear client backing remain marked for confirmation so assumptions never turn into silent commitments.
        </p>
      </header>

      {/* 1. Confirmed Requirements Table */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" style={{ color: "var(--teal)" }} />
          <h3 className="text-sm font-bold">1. Confirmed Scope (Client-Verified)</h3>
        </div>
        {confirmedRequired.length === 0 ? (
          <div
            className="p-3 rounded border text-[13px] leading-relaxed"
            style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-elevated)", color: "var(--ink-muted)" }}
          >
            No unconditional requirements have been confirmed yet. Review unclear items below before starting implementation.
          </div>
        ) : (
          <div className="overflow-x-auto rounded border" style={{ borderColor: "var(--rule)" }}>
            <table className="w-full text-left border-collapse text-[13px] leading-relaxed">
              <thead>
                <tr className="border-b" style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)", color: "var(--ink-muted)" }}>
                  <th className="py-2.5 px-3 font-semibold text-xs">Area</th>
                  <th className="py-2.5 px-3 font-semibold text-xs">Requirement</th>
                  <th className="py-2.5 px-3 font-semibold text-xs">Supporting Client Quote</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--rule)" }}>
                {confirmedRequired.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-3 align-top font-medium whitespace-nowrap text-xs" style={{ color: "var(--teal)" }}>
                      {friendlyCategoryLabel(r.category)}
                    </td>
                    <td className="py-2.5 px-3 align-top font-medium">
                      <div>{r.statement}</div>
                      {r.condition_text && (
                        <div className="text-xs mt-0.5" style={{ color: "var(--ink-muted)" }}>
                          Applies to: {r.condition_text}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 align-top font-serif-paper italic" style={{ color: "var(--ink-secondary)" }}>
                      {r.reply_quote
                        ? `"${r.reply_quote}" (Client follow-up)`
                        : r.source_quote
                        ? `"${r.source_quote}"`
                        : "Verified"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 2. Explicitly Out of Scope */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4" style={{ color: "var(--vermilion)" }} />
          <h3 className="text-sm font-bold">2. Out of Scope (Explicitly Excluded)</h3>
        </div>
        {confirmedExcluded.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
            No unconditional exclusions were specified.
          </p>
        ) : (
          <div className="space-y-1.5">
            {confirmedExcluded.map((r) => (
              <div
                key={r.id}
                className="px-3 py-2 rounded border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-elevated)" }}
              >
                <div>
                  <span className="font-semibold" style={{ color: "var(--vermilion)" }}>Excluded: </span>
                  <span>{r.statement}</span>
                  {r.condition_text && (
                    <span className="ml-1.5 text-[11px]" style={{ color: "var(--ink-muted)" }}>
                      ({r.condition_text})
                    </span>
                  )}
                </div>
                {r.source_quote && (
                  <span className="font-serif-paper italic text-[11px] shrink-0" style={{ color: "var(--ink-muted)" }}>
                    &ldquo;{r.source_quote}&rdquo;
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Open Decisions, Conditions & Missing Info */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4" style={{ color: "var(--amber)" }} />
          <h3 className="text-sm font-bold">3. Items Requiring Client Confirmation</h3>
        </div>
        {unclearItems.length === 0 && missingItems.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--teal)" }}>
            All identified project items are settled.
          </p>
        ) : (
          <div className="overflow-x-auto rounded border" style={{ borderColor: "var(--amber)" }}>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b" style={{ backgroundColor: "var(--amber-soft)", borderColor: "var(--rule)" }}>
                  <th className="py-2 px-3 font-semibold">Topic</th>
                  <th className="py-2 px-3 font-semibold">Pending Statement</th>
                  <th className="py-2 px-3 font-semibold">Why Pending</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--rule)" }}>
                {[...unclearItems, ...missingItems].map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 px-3 align-top font-medium whitespace-nowrap" style={{ color: "var(--amber)" }}>
                      {friendlyCategoryLabel(r.category)}
                    </td>
                    <td className="py-2 px-3 align-top">
                      <div className="font-medium">{r.statement}</div>
                      {!r.stale_evidence && r.source_quote && (
                        <div className="font-serif-paper italic text-[11px] mt-0.5" style={{ color: "var(--ink-muted)" }}>
                          &ldquo;{r.source_quote}&rdquo;
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3 align-top text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                      {r.status === "missing"
                        ? "Not mentioned yet in client message"
                        : r.condition_text
                        ? `Conditional / scoped (${r.condition_text})`
                        : r.stale_evidence
                        ? "Edited locally — awaiting client re-confirmation"
                        : r.provenance === "builder_proposed"
                        ? "Builder-suggested — awaiting client approval"
                        : r.polarity === "tentative"
                        ? "Optional / phase-2 wording"
                        : "Needs clarification"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 4. Approved Acceptance Checks */}
      {approvedDoD.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" style={{ color: "var(--teal)" }} />
            <h3 className="text-sm font-bold">4. Approved Launch &amp; Testing Checks</h3>
          </div>
          <div className="overflow-x-auto rounded border" style={{ borderColor: "var(--rule)" }}>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b" style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)", color: "var(--ink-muted)" }}>
                  <th className="py-2 px-3">Feature</th>
                  <th className="py-2 px-3">Given</th>
                  <th className="py-2 px-3">When</th>
                  <th className="py-2 px-3">Expected Result (Then)</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--rule)" }}>
                {approvedDoD.map((ac) => (
                  <tr key={ac.id}>
                    <td className="py-2 px-3 font-medium">{ac.requirementStatement}</td>
                    <td className="py-2 px-3" style={{ color: "var(--ink-secondary)" }}>{ac.given}</td>
                    <td className="py-2 px-3" style={{ color: "var(--ink-secondary)" }}>{ac.when}</td>
                    <td className="py-2 px-3 font-medium" style={{ color: "var(--teal)" }}>{ac.then}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Original Client Request Reference */}
      <section className="pt-3 border-t space-y-1.5" style={{ borderColor: "var(--rule)" }}>
        <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
          Original Client Message (Verbatim Reference)
        </div>
        <blockquote
          className="p-3 rounded border-l-2 font-serif-paper text-[13px] leading-relaxed whitespace-pre-wrap"
          style={{
            backgroundColor: "var(--paper-elevated)",
            borderColor: "var(--rule-strong)",
            color: "var(--ink-secondary)",
          }}
        >
          {originalText}
        </blockquote>
      </section>
    </article>
  );
}
