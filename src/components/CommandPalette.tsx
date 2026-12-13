import {
  Command,
  Copy,
  Eye,
  FileText,
  FlaskConical,
  GitBranch,
  HelpCircle,
  LayoutDashboard,
  Maximize2,
  Moon,
  Search,
  ShieldAlert,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { RequirementRecord } from "../engine/types";

export interface PaletteAction {
  id: string;
  group: "Navigation" | "Actions" | "Requirements";
  label: string;
  hint?: string;
  keywords: string;
  Icon: typeof Command;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  inWorkbench: boolean;
  theme: "light" | "dark";
  records: RequirementRecord[];
  onNavigateSection: (
    section:
      | "overview"
      | "evidence"
      | "stress"
      | "mutations"
      | "scope"
      | "questions"
      | "acceptance"
      | "negotiation"
      | "brief"
      | "blast"
      | "reliability"
  ) => void;
  onSelectRecord: (id: string) => void;
  onToggleTheme: () => void;
  onToggleSourcePane: () => void;
  onToggleInspectorPane: () => void;
  onToggleFocusMode: () => void;
  onCopyBrief: () => void;
  onCopyChecklist: () => void;
  onCopySelectedAuction: () => void;
}

export function CommandPalette({
  open,
  onClose,
  inWorkbench,
  theme,
  records,
  onNavigateSection,
  onSelectRecord,
  onToggleTheme,
  onToggleSourcePane,
  onToggleInspectorPane,
  onToggleFocusMode,
  onCopyBrief,
  onCopyChecklist,
  onCopySelectedAuction,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const actions = useMemo<PaletteAction[]>(() => {
    const base: PaletteAction[] = [];

    if (inWorkbench) {
      base.push(
        {
          id: "nav_overview",
          group: "Navigation",
          label: "Go to Overview & Time Machine",
          hint: "1",
          keywords: "overview readiness time machine snapshots",
          Icon: LayoutDashboard,
          run: () => onNavigateSection("overview"),
        },
        {
          id: "nav_evidence",
          group: "Navigation",
          label: "Go to Evidence Review & Silent Assumptions",
          hint: "2",
          keywords: "evidence review claims assumptions detector",
          Icon: Sparkles,
          run: () => onNavigateSection("evidence"),
        },
        {
          id: "nav_scope",
          group: "Navigation",
          label: "Go to Scope Collision Lab",
          hint: "3",
          keywords: "scope collision lab scenarios hypothetical",
          Icon: FlaskConical,
          run: () => onNavigateSection("scope"),
        },
        {
          id: "nav_questions",
          group: "Navigation",
          label: "Go to Clarifications & Assumption Auction",
          hint: "4",
          keywords: "clarifications questions auction budget graph reply",
          Icon: HelpCircle,
          run: () => onNavigateSection("questions"),
        },
        {
          id: "nav_stress",
          group: "Navigation",
          label: "Go to Scope Stress Test (Feasibility)",
          keywords: "stress test feasibility budget deadline hosting privacy",
          Icon: ShieldAlert,
          run: () => onNavigateSection("stress"),
        },
        {
          id: "nav_mutations",
          group: "Navigation",
          label: "Go to Requirement Mutation Laboratory",
          keywords: "mutation laboratory gaps negation boundary ambiguity",
          Icon: FlaskConical,
          run: () => onNavigateSection("mutations"),
        },
        {
          id: "nav_negotiation",
          group: "Navigation",
          label: "Go to Scope Negotiation Studio (Packages)",
          keywords: "negotiation studio packages essential balanced complete",
          Icon: Sparkles,
          run: () => onNavigateSection("negotiation"),
        },
        {
          id: "nav_blast",
          group: "Navigation",
          label: "Go to Blast Radius & Dependency Graph",
          hint: "6",
          keywords: "blast radius impact simulation dependency graph rework",
          Icon: GitBranch,
          run: () => onNavigateSection("blast"),
        },
        {
          id: "nav_acceptance",
          group: "Navigation",
          label: "Go to Acceptance Conditions (Given-When-Then)",
          hint: "5",
          keywords: "acceptance conditions dod definition of done",
          Icon: Eye,
          run: () => onNavigateSection("acceptance"),
        },
        {
          id: "nav_brief",
          group: "Navigation",
          label: "Go to Final Brief Editor",
          hint: "6",
          keywords: "final brief checklist export markdown",
          Icon: FileText,
          run: () => onNavigateSection("brief"),
        },
        {
          id: "nav_reliability",
          group: "Navigation",
          label: "Go to Reliability Lab & Break Me",
          hint: "7",
          keywords: "reliability break me gate receipt security",
          Icon: ShieldAlert,
          run: () => onNavigateSection("reliability"),
        },
        {
          id: "act_copy_brief",
          group: "Actions",
          label: "Copy Final Brief to Clipboard",
          keywords: "copy export brief",
          Icon: Copy,
          run: onCopyBrief,
        },
        {
          id: "act_copy_check",
          group: "Actions",
          label: "Copy Deliverables Checklist",
          keywords: "copy checklist",
          Icon: Copy,
          run: onCopyChecklist,
        },
        {
          id: "act_copy_auction",
          group: "Actions",
          label: "Copy Selected Assumption Auction Questions",
          keywords: "copy questions auction batch",
          Icon: Copy,
          run: onCopySelectedAuction,
        },
        {
          id: "act_focus",
          group: "Actions",
          label: "Toggle Brief Focus Mode",
          keywords: "focus mode distraction free",
          Icon: Maximize2,
          run: onToggleFocusMode,
        },
        {
          id: "act_source_pane",
          group: "Actions",
          label: "Toggle Left Source Document Panel",
          keywords: "toggle left source pane",
          Icon: Eye,
          run: onToggleSourcePane,
        },
        {
          id: "act_inspector",
          group: "Actions",
          label: "Toggle Right Evidence Inspector",
          keywords: "toggle right inspector panel",
          Icon: Eye,
          run: onToggleInspectorPane,
        }
      );

      for (const r of records.slice(0, 12)) {
        base.push({
          id: `rec_${r.id}`,
          group: "Requirements",
          label: r.statement,
          hint: r.status.toUpperCase(),
          keywords: `${r.statement} ${r.category} ${r.source_quote ?? ""}`,
          Icon: Search,
          run: () => onSelectRecord(r.id),
        });
      }
    }

    base.push({
      id: "act_theme",
      group: "Actions",
      label: theme === "dark" ? "Switch to Warm Paper Light Theme" : "Switch to Obsidian Dark Theme",
      keywords: "theme light dark appearance",
      Icon: theme === "dark" ? Sun : Moon,
      run: onToggleTheme,
    });

    return base;
  }, [
    inWorkbench,
    theme,
    records,
    onNavigateSection,
    onSelectRecord,
    onToggleTheme,
    onToggleSourcePane,
    onToggleInspectorPane,
    onToggleFocusMode,
    onCopyBrief,
    onCopyChecklist,
    onCopySelectedAuction,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.keywords.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q)
    );
  }, [actions, query]);

  useEffect(() => {
    if (activeIndex >= filtered.length) {
      setActiveIndex(0);
    }
  }, [filtered.length, activeIndex]);

  if (!open) return null;

  const execute = (act: PaletteAction) => {
    onClose();
    act.run();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/55 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-lg border overflow-hidden animate-modal-pop"
        style={{
          backgroundColor: "var(--paper-elevated)",
          borderColor: "var(--rule-strong)",
          boxShadow: "var(--shadow-modal)",
        }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((i) =>
              filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0
            );
          } else if (e.key === "Enter" && filtered[activeIndex]) {
            e.preventDefault();
            execute(filtered[activeIndex]);
          }
        }}
      >
        <div
          className="px-3.5 py-2.5 border-b flex items-center gap-2.5"
          style={{ borderColor: "var(--rule)" }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: "var(--ink-muted)" }} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to workspace view, requirement, or action..."
            aria-label="Search commands"
            className="flex-1 bg-transparent border-0 text-sm focus:outline-none"
            style={{ color: "var(--ink)" }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 rounded hover:opacity-80"
            style={{ color: "var(--ink-muted)" }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto py-1.5">
          {filtered.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs" style={{ color: "var(--ink-muted)" }}>
              No matching commands or requirements.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.Icon;
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => execute(item)}
                  className="w-full px-3.5 py-2 text-left flex items-center justify-between gap-3 text-xs transition-colors"
                  style={{
                    backgroundColor: active ? "var(--teal-soft)" : "transparent",
                    color: active ? "var(--ink)" : "var(--ink-secondary)",
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: active ? "var(--teal)" : "var(--ink-muted)" }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-mono-code text-[10px]">
                    <span style={{ color: "var(--ink-muted)" }}>{item.group}</span>
                    {item.hint && (
                      <kbd
                        className="px-1.5 py-0.5 rounded border"
                        style={{
                          borderColor: "var(--rule-strong)",
                          color: "var(--ink-muted)",
                        }}
                      >
                        {item.hint}
                      </kbd>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div
          className="px-3.5 py-2 border-t flex items-center justify-between text-[11px] font-mono-code"
          style={{
            borderColor: "var(--rule)",
            backgroundColor: "var(--paper-bg)",
            color: "var(--ink-muted)",
          }}
        >
          <span>&uarr;&darr; navigate &bull; Enter run</span>
          <span>Esc close</span>
        </div>
      </div>
    </div>
  );
}
