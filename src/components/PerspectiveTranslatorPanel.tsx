import { Copy, Download, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { translateScopeByPerspective } from "../engine/translator";
import type {
  AcceptanceCondition,
  RequirementRecord,
  StakeholderPerspectiveId,
} from "../engine/types";
import { friendlyCategoryLabel } from "../utils/plainEnglish";

interface PerspectiveTranslatorPanelProps {
  records: RequirementRecord[];
  acceptanceConditions: AcceptanceCondition[];
  onCopyText: (content: string, label: string) => void;
}

const PERSPECTIVES: Array<{ id: StakeholderPerspectiveId; label: string }> = [
  { id: "client", label: "Client View" },
  { id: "developer", label: "Developer" },
  { id: "designer", label: "Designer" },
  { id: "tester", label: "Tester / QA" },
  { id: "pm", label: "Project Manager" },
];

export function PerspectiveTranslatorPanel({
  records,
  acceptanceConditions,
  onCopyText,
}: PerspectiveTranslatorPanelProps) {
  const [perspective, setPerspective] = useState<StakeholderPerspectiveId>("client");

  const report = useMemo(
    () =>
      translateScopeByPerspective({
        perspective,
        records,
        acceptanceConditions,
      }),
    [perspective, records, acceptanceConditions]
  );

  const downloadPerspectiveMd = () => {
    const blob = new Blob([report.markdownExport], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `briefready-${perspective}-handover.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="studio-panel p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Users className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
          <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
            Client–Developer Perspective Translator
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onCopyText(report.markdownExport, `${report.perspectiveLabel} handover`)}
            className="px-2.5 py-1 rounded border text-[11px] flex items-center gap-1"
            style={{ borderColor: "var(--rule-strong)" }}
          >
            <Copy className="w-3 h-3" />
            <span>Copy View</span>
          </button>
          <button
            type="button"
            onClick={downloadPerspectiveMd}
            className="px-2.5 py-1 rounded border text-[11px] flex items-center gap-1"
            style={{ borderColor: "var(--rule-strong)" }}
          >
            <Download className="w-3 h-3" />
            <span>.md</span>
          </button>
        </div>
      </div>

      {/* Role Switcher */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded border w-fit" style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}>
        {PERSPECTIVES.map((p) => {
          const active = p.id === perspective;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setPerspective(p.id)}
              className="px-3 py-1 rounded text-xs font-medium transition-all"
              style={{
                backgroundColor: active ? "var(--teal-soft)" : "transparent",
                color: active ? "var(--teal)" : "var(--ink-secondary)",
                border: active ? "1px solid var(--teal)" : "1px solid transparent",
              }}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
        {report.summary}
      </p>

      <div className="divide-y border rounded text-xs max-h-80 overflow-y-auto" style={{ borderColor: "var(--rule)" }}>
        {report.items.map((item) => {
          const kindColor =
            item.itemKind === "confirmed_requirement"
              ? "var(--teal)"
              : item.itemKind === "unresolved_decision"
              ? "var(--amber)"
              : "var(--ink-secondary)";
          return (
            <div key={item.requirementId} className="p-3 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {perspective === "client" ? (
                  <span className="text-[11px] font-medium" style={{ color: "var(--ink-muted)" }}>
                    {friendlyCategoryLabel(item.category)}
                  </span>
                ) : (
                  <span className="font-mono-code text-[10px]" style={{ color: "var(--ink-muted)" }}>
                    #{item.requirementId} &bull; {item.category}
                  </span>
                )}
                <span
                  className="px-1.5 py-0.5 rounded border text-[10px] font-mono-code uppercase"
                  style={{ borderColor: kindColor, color: kindColor }}
                >
                  {item.itemKind.replace(/_/g, " ")}
                </span>
              </div>
              <div className="font-semibold">{item.translatedSummary}</div>
              {item.constraintsAndExclusions.length > 0 && (
                <div className="text-[10px] font-mono-code" style={{ color: "var(--vermilion)" }}>
                  {item.constraintsAndExclusions.join(" • ")}
                </div>
              )}
              <ul className="space-y-0.5 text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                {item.notes.map((n, i) => (
                  <li key={i}>&bull; {n}</li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
