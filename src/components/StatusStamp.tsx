import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  HelpCircle,
  ShieldAlert,
} from "lucide-react";

export type StampKind = "CONFIRMED" | "UNCLEAR" | "MISSING" | "EXCLUDED" | "BLOCKED";

interface StatusStampProps {
  kind: StampKind;
  compact?: boolean;
}

export function StatusStamp({ kind, compact = false }: StatusStampProps) {
  const styles: Record<
    StampKind,
    { bg: string; color: string; border: string; Icon: typeof CheckCircle2 }
  > = {
    CONFIRMED: {
      bg: "var(--teal-soft)",
      color: "var(--teal)",
      border: "var(--teal)",
      Icon: CheckCircle2,
    },
    UNCLEAR: {
      bg: "var(--amber-soft)",
      color: "var(--amber)",
      border: "var(--amber)",
      Icon: AlertTriangle,
    },
    MISSING: {
      bg: "var(--vermilion-soft)",
      color: "var(--vermilion)",
      border: "var(--vermilion)",
      Icon: HelpCircle,
    },
    EXCLUDED: {
      bg: "var(--slate-soft)",
      color: "var(--slate-tag)",
      border: "var(--slate-tag)",
      Icon: Ban,
    },
    BLOCKED: {
      bg: "var(--vermilion-soft)",
      color: "var(--vermilion)",
      border: "var(--vermilion)",
      Icon: ShieldAlert,
    },
  };

  const cfg = styles[kind];
  const Icon = cfg.Icon;

  return (
    <span
      className="stamp-badge"
      style={{
        backgroundColor: cfg.bg,
        color: cfg.color,
        borderColor: cfg.border,
        fontSize: compact ? "0.625rem" : undefined,
        padding: compact ? "0.1rem 0.35rem" : undefined,
      }}
      aria-label={`Status: ${kind}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{kind}</span>
    </span>
  );
}
