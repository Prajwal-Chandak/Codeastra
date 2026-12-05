import { AlertCircle, FileSearch, Lock, ShieldAlert, Sparkles, Trash2, X } from "lucide-react";
import { useMemo } from "react";
import { runVaguenessRadar } from "../engine/radar";
import {
  REDESIGN_CHAT_QUICK_SAMPLE,
  SAMPLE_REQUESTS,
  type SampleProjectRequest,
} from "../engine/samples";

interface Screen0IntakeProps {
  text: string;
  onChangeText: (val: string) => void;
  maskPii: boolean;
  onToggleMaskPii: (val: boolean) => void;
  isAnalyzing: boolean;
  progressLabel: string;
  errorBanner: string | null;
  onDismissError: () => void;
  onCancelAnalyze: () => void;
  onRunOnline: (overrideText?: string) => void;
  onRunLocalOnly: (overrideText?: string) => void;
  onOpenBreakMe: () => void;
  hasLocalSavedData: boolean;
  onDeleteLocalData: () => void;
}

export function Screen0Intake({
  text,
  onChangeText,
  maskPii,
  onToggleMaskPii,
  isAnalyzing,
  progressLabel,
  errorBanner,
  onDismissError,
  onCancelAnalyze,
  onRunOnline,
  onRunLocalOnly,
  onOpenBreakMe,
  hasLocalSavedData,
  onDeleteLocalData,
}: Screen0IntakeProps) {
  const radar = useMemo(() => runVaguenessRadar(text), [text]);
  const charCount = text.length;
  const overLimit = charCount > 8000;

  const clinicSample = SAMPLE_REQUESTS.find((s) => s.id === "clinic_booking")!;
  const ecommerceSample = SAMPLE_REQUESTS.find((s) => s.id === "ecommerce_store")!;
  const restaurantSample = SAMPLE_REQUESTS.find((s) => s.id === "restaurant_ordering")!;

  const renderLiveHighlightedPreview = () => {
    if (!text.trim()) return null;
    if (radar.matches.length === 0) {
      return (
        <p className="text-xs font-mono-code" style={{ color: "var(--teal)" }}>
          Vagueness Radar: 0 vague qualifiers spotted so far.
        </p>
      );
    }

    const parts: JSX.Element[] = [];
    let cursor = 0;
    radar.matches.forEach((m, idx) => {
      const [start, end] = m.offsets;
      if (start > cursor) {
        parts.push(<span key={`t_${idx}`}>{text.slice(cursor, start)}</span>);
      }
      parts.push(
        <mark
          key={`m_${idx}`}
          className="mark-unclear"
          style={{ color: "inherit" }}
          title={`${m.category}: ${m.reason}`}
        >
          {text.slice(start, end)}
        </mark>
      );
      cursor = end;
    });
    if (cursor < text.length) {
      parts.push(<span key="tail">{text.slice(cursor)}</span>);
    }

    return (
      <div
        className="mt-3 pt-3 border-t"
        style={{ borderColor: "var(--rule)" }}
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <span
            className="text-xs font-semibold uppercase tracking-wider font-mono-code"
            style={{ color: "var(--vermilion)" }}
          >
            Live Vagueness Radar ({radar.matches.length} flagged before any API call)
          </span>
          <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            Hover underlined phrases for risk reason
          </span>
        </div>
        <div
          className="font-serif-paper text-sm leading-relaxed p-2.5 rounded border max-h-28 overflow-y-auto whitespace-pre-wrap break-words"
          style={{
            backgroundColor: "var(--paper-elevated)",
            borderColor: "var(--rule)",
            color: "var(--ink)",
          }}
        >
          {parts}
        </div>
      </div>
    );
  };

  const handleSelectSample = (sample: SampleProjectRequest) => {
    onChangeText(sample.text);
  };

  return (
    <section
      className="max-w-4xl mx-auto px-4 py-6 sm:py-10"
      aria-labelledby="intake-heading"
    >
      {/* Desk Masthead */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span
              className="stamp-badge"
              style={{
                backgroundColor: "var(--vermilion-soft)",
                color: "var(--vermilion)",
                borderColor: "var(--vermilion)",
              }}
            >
              REDLINE DESK
            </span>
            <span
              className="text-xs font-mono-code"
              style={{ color: "var(--ink-muted)" }}
            >
              BriefReady &mdash; Scope Intelligence
            </span>
          </div>
          <p className="text-sm" style={{ color: "var(--ink-secondary)" }}>
            Don&apos;t build on assumptions. Build on clarity. No login, no integrations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onChangeText(restaurantSample.text);
              onRunLocalOnly(restaurantSample.text);
            }}
            disabled={isAnalyzing}
            className="touch-target px-3.5 py-2 rounded-md text-xs font-semibold border transition-colors flex items-center gap-1.5"
            style={{
              backgroundColor: "var(--teal-soft)",
              color: "var(--teal)",
              borderColor: "var(--teal)",
            }}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Try example</span>
          </button>

          {hasLocalSavedData && (
            <button
              type="button"
              onClick={onDeleteLocalData}
              className="touch-target px-3 py-2 rounded-md text-xs font-medium border flex items-center gap-1.5"
              style={{
                backgroundColor: "var(--paper-elevated)",
                color: "var(--ink-muted)",
                borderColor: "var(--rule)",
              }}
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Delete local data</span>
            </button>
          )}
        </div>
      </div>

      {errorBanner && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-md border flex items-start justify-between gap-3"
          style={{
            backgroundColor: "var(--vermilion-soft)",
            borderColor: "var(--vermilion)",
            color: "var(--ink)",
          }}
        >
          <div className="flex items-start gap-2 text-sm">
            <AlertCircle
              className="w-4 h-4 mt-0.5 shrink-0"
              style={{ color: "var(--vermilion)" }}
              aria-hidden="true"
            />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="p-1 rounded"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Paper-Textured Document Sheet */}
      <div
        className="paper-surface rounded-lg border p-5 sm:p-7 shadow-sm"
        style={{ borderColor: "var(--rule-strong)" }}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <label
            id="intake-heading"
            htmlFor="client-request-input"
            className="font-serif-paper text-2xl sm:text-3xl font-medium tracking-tight"
            style={{ color: "var(--ink)" }}
          >
            Paste the message your client sent.
          </label>
          <span
            className="text-xs font-mono-code"
            style={{ color: overLimit ? "var(--vermilion)" : "var(--ink-muted)" }}
            aria-live="polite"
          >
            {charCount.toLocaleString()} / 8,000 chars
          </span>
        </div>

        {/* Sample Chips + Full 6-Sample Selector + Break Me */}
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="text-xs font-medium" style={{ color: "var(--ink-muted)" }}>
            Quick samples:
          </span>
          <button
            type="button"
            onClick={() => handleSelectSample(clinicSample)}
            className="touch-target px-3 py-1.5 rounded-full text-xs font-medium border"
            style={{
              backgroundColor: "var(--paper-elevated)",
              borderColor: "var(--rule-strong)",
              color: "var(--ink)",
            }}
          >
            Clinic site
          </button>
          <button
            type="button"
            onClick={() => handleSelectSample(ecommerceSample)}
            className="touch-target px-3 py-1.5 rounded-full text-xs font-medium border"
            style={{
              backgroundColor: "var(--paper-elevated)",
              borderColor: "var(--rule-strong)",
              color: "var(--ink)",
            }}
          >
            E-commerce
          </button>
          <button
            type="button"
            onClick={() => handleSelectSample(REDESIGN_CHAT_QUICK_SAMPLE)}
            className="touch-target px-3 py-1.5 rounded-full text-xs font-medium border"
            style={{
              backgroundColor: "var(--paper-elevated)",
              borderColor: "var(--rule-strong)",
              color: "var(--ink)",
            }}
          >
            Redesign chat
          </button>
          <button
            type="button"
            onClick={onOpenBreakMe}
            className="touch-target px-3 py-1.5 rounded-full text-xs font-semibold border flex items-center gap-1"
            style={{
              backgroundColor: "var(--vermilion-soft)",
              borderColor: "var(--vermilion)",
              color: "var(--vermilion)",
            }}
          >
            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Break me</span>
          </button>

          <div className="ml-auto flex items-center gap-1.5">
            <label
              htmlFor="all-samples-select"
              className="text-xs"
              style={{ color: "var(--ink-muted)" }}
            >
              All 6 samples:
            </label>
            <select
              id="all-samples-select"
              value=""
              onChange={(e) => {
                const chosen = SAMPLE_REQUESTS.find((s) => s.id === e.target.value);
                if (chosen) handleSelectSample(chosen);
              }}
              className="touch-target text-xs rounded border px-2.5 py-1.5"
              style={{
                backgroundColor: "var(--paper-elevated)",
                borderColor: "var(--rule-strong)",
                color: "var(--ink)",
              }}
            >
              <option value="" disabled>
                Choose sample...
              </option>
              {SAMPLE_REQUESTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.channel})
                </option>
              ))}
            </select>
          </div>
        </div>

        <textarea
          id="client-request-input"
          rows={7}
          value={text}
          onChange={(e) => onChangeText(e.target.value)}
          disabled={isAnalyzing}
          placeholder='e.g. "Build a modern clinic website quickly with appointment booking."'
          className="w-full rounded-md border p-4 font-serif-paper text-base leading-relaxed resize-y"
          style={{
            backgroundColor: "var(--paper-elevated)",
            borderColor: overLimit ? "var(--vermilion)" : "var(--rule-strong)",
            color: "var(--ink)",
          }}
        />

        {overLimit && (
          <p className="mt-1.5 text-xs font-medium" style={{ color: "var(--vermilion)" }}>
            Input exceeds the 8,000-character limit. Trim before running online analysis.
          </p>
        )}

        {renderLiveHighlightedPreview()}

        {/* Privacy Toggle & Honest Disclosure */}
        <div
          className="mt-4 pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{ borderColor: "var(--rule)" }}
        >
          <div className="space-y-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={maskPii}
                onChange={(e) => onToggleMaskPii(e.target.checked)}
                className="w-4 h-4 rounded accent-teal-700"
              />
              <Lock className="w-3.5 h-3.5" style={{ color: "var(--teal)" }} aria-hidden="true" />
              <span>Mask emails/phones/prices before sending</span>
            </label>
            <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
              Online analysis sends the text to Google&apos;s Gemini API. Local-only mode sends nothing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isAnalyzing ? (
              <button
                type="button"
                onClick={onCancelAnalyze}
                className="touch-target px-4 py-2.5 rounded-md text-sm font-semibold border"
                style={{
                  backgroundColor: "var(--paper-elevated)",
                  borderColor: "var(--vermilion)",
                  color: "var(--vermilion)",
                }}
              >
                Cancel
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => onRunLocalOnly()}
              disabled={isAnalyzing || !text.trim()}
              className="touch-target px-4 py-2.5 rounded-md text-sm font-semibold border disabled:opacity-50"
              style={{
                backgroundColor: "var(--paper-elevated)",
                borderColor: "var(--rule-strong)",
                color: "var(--ink)",
              }}
            >
              Local-only analysis
            </button>

            <button
              type="button"
              onClick={() => onRunOnline()}
              disabled={isAnalyzing || !text.trim() || overLimit}
              className="touch-target px-5 py-2.5 rounded-md text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-50 shadow-sm"
              style={{ backgroundColor: "var(--vermilion)" }}
            >
              <FileSearch className="w-4 h-4" aria-hidden="true" />
              <span>{isAnalyzing ? "Marking up..." : "Mark it up"}</span>
            </button>
          </div>
        </div>

        {/* Loading Skeleton */}
        {isAnalyzing && (
          <div
            className="mt-4 p-4 rounded-md border space-y-2.5"
            style={{
              backgroundColor: "var(--paper-elevated)",
              borderColor: "var(--rule)",
            }}
            aria-live="polite"
          >
            <div className="flex items-center justify-between text-xs font-mono-code">
              <span style={{ color: "var(--vermilion)" }}>{progressLabel}</span>
              <span style={{ color: "var(--ink-muted)" }}>12s budget + auto-fallback</span>
            </div>
            <div className="h-3 rounded animate-pulse w-3/4" style={{ backgroundColor: "var(--rule)" }} />
            <div className="h-3 rounded animate-pulse w-5/6" style={{ backgroundColor: "var(--rule)" }} />
            <div className="h-3 rounded animate-pulse w-2/3" style={{ backgroundColor: "var(--rule)" }} />
          </div>
        )}
      </div>
    </section>
  );
}
