import type { MissingCue, RadarCategory, RadarMatch, RadarReport } from "./types";

interface LexiconEntry {
  term: string;
  category: RadarCategory;
  reason: string;
}

/**
 * 85+ deterministic ambiguity triggers across aesthetic, temporal,
 * unbounded scope, and conditional/tentative qualifiers.
 */
export const VAGUENESS_LEXICON: LexiconEntry[] = [
  // Aesthetic (26)
  { term: "modern", category: "aesthetic", reason: "Subjective design style; needs visual references or style direction." },
  { term: "sleek", category: "aesthetic", reason: "Subjective visual feel; requires concrete layout examples." },
  { term: "clean", category: "aesthetic", reason: "Ambiguous UI density and whitespace preference." },
  { term: "minimal", category: "aesthetic", reason: "Unclear which content/controls may be omitted." },
  { term: "minimalist", category: "aesthetic", reason: "Subjective minimalism level needs design approval." },
  { term: "attractive", category: "aesthetic", reason: "Subjective visual quality cannot be verified objectively." },
  { term: "professional", category: "aesthetic", reason: "Undefined brand tone (corporate, startup, editorial)." },
  { term: "nice", category: "aesthetic", reason: "Vague aesthetic adjective without acceptance criteria." },
  { term: "good-looking", category: "aesthetic", reason: "Subjective appearance expectation." },
  { term: "premium", category: "aesthetic", reason: "May imply custom motion, photography, or bespoke assets." },
  { term: "stylish", category: "aesthetic", reason: "Subjective typography/palette preference." },
  { term: "trendy", category: "aesthetic", reason: "Unclear reference aesthetic." },
  { term: "fresh", category: "aesthetic", reason: "Does not specify brand refresh vs. full rebrand." },
  { term: "eye-catching", category: "aesthetic", reason: "May imply custom hero animations or illustrations." },
  { term: "cool", category: "aesthetic", reason: "Non-actionable aesthetic descriptor." },
  { term: "fancy", category: "aesthetic", reason: "Could mean rich animations or complex custom components." },
  { term: "elegant", category: "aesthetic", reason: "Subjective layout and typography preference." },
  { term: "classy", category: "aesthetic", reason: "Undefined visual direction." },
  { term: "polished", category: "aesthetic", reason: "Unclear animation/micro-interaction expectations." },
  { term: "stunning", category: "aesthetic", reason: "Subjective design bar risking revision cycles." },
  { term: "beautiful", category: "aesthetic", reason: "No measurable visual acceptance standard." },
  { term: "wow", category: "aesthetic", reason: "Undefined visual impact expectation." },
  { term: "slick", category: "aesthetic", reason: "May imply custom transitions or interactive flows." },
  { term: "contemporary", category: "aesthetic", reason: "Needs reference links to lock design direction." },
  { term: "aesthetic", category: "aesthetic", reason: "Requires palette, typography, and moodboard confirmation." },
  { term: "visually appealing", category: "aesthetic", reason: "Subjective aesthetic target." },

  // Temporal (24)
  { term: "as soon as possible", category: "temporal", reason: "No calendar deadline or milestone schedule stated." },
  { term: "asap", category: "temporal", reason: "Urgency without a specific target date or launch SLA." },
  { term: "quickly", category: "temporal", reason: "Could mean 48 hours or 3 weeks; needs an exact date." },
  { term: "soon", category: "temporal", reason: "Unbounded timeframe without launch milestone." },
  { term: "urgent", category: "temporal", reason: "Signals priority but omits exact delivery date." },
  { term: "urgently", category: "temporal", reason: "Needs concrete target date and review turnaround SLA." },
  { term: "fast", category: "temporal", reason: "Ambiguous between delivery speed and page performance." },
  { term: "rapidly", category: "temporal", reason: "Undefined delivery cadence." },
  { term: "immediately", category: "temporal", reason: "Unrealistic without scoped MVP boundaries." },
  { term: "right away", category: "temporal", reason: "Needs concrete kickoff and target completion dates." },
  { term: "next week", category: "temporal", reason: "Relative date—must be pinned to an exact calendar date." },
  { term: "next month", category: "temporal", reason: "Relative date—must be pinned to an exact calendar date." },
  { term: "this month", category: "temporal", reason: "Relative timeframe needing specific date confirmation." },
  { term: "this week", category: "temporal", reason: "Relative timeframe needing specific day confirmation." },
  { term: "tomorrow", category: "temporal", reason: "Relative date dependent on message timestamp." },
  { term: "friday", category: "temporal", reason: "Relative weekday—clarify exact date and which milestone." },
  { term: "monday", category: "temporal", reason: "Relative weekday—clarify exact date and which milestone." },
  { term: "early", category: "temporal", reason: "Undefined delivery milestone." },
  { term: "shortly", category: "temporal", reason: "Undefined timeframe." },
  { term: "in a bit", category: "temporal", reason: "Informal timing cue without concrete date." },
  { term: "rush", category: "temporal", reason: "Implies compressed schedule without explicit deadline." },
  { term: "tight deadline", category: "temporal", reason: "Needs exact date and reduced-scope MVP agreement." },
  { term: "sometime", category: "temporal", reason: "Unscheduled timeline." },
  { term: "by the weekend", category: "temporal", reason: "Relative timeframe; confirm calendar date and scope." },

  // Unbounded Scope (28)
  { term: "simple", category: "unbounded", reason: "Hides unspoken assumptions on page count and workflows." },
  { term: "basic", category: "unbounded", reason: "What feels basic to a client may require auth, admin, or DB." },
  { term: "standard", category: "unbounded", reason: "No universal standard for features, SEO, or compliance." },
  { term: "etc.", category: "unbounded", reason: "Open-ended trailing list invites unlimited scope creep." },
  { term: "etc", category: "unbounded", reason: "Open-ended trailing list invites unlimited scope creep." },
  { term: "and all", category: "unbounded", reason: "Unbounded catch-all phrase." },
  { term: "all features", category: "unbounded", reason: "Requires an explicit, bounded feature inventory." },
  { term: "everything", category: "unbounded", reason: "Unbounded deliverable scope." },
  { term: "full", category: "unbounded", reason: "Unclear whether admin, analytics, or integrations are included." },
  { term: "complete", category: "unbounded", reason: "Needs explicit Definition of Done." },
  { term: "scalable", category: "unbounded", reason: "Ambiguous traffic, architecture, and infra expectations." },
  { term: "flexible", category: "unbounded", reason: "Could mean CMS editing, theming, or custom config." },
  { term: "user-friendly", category: "unbounded", reason: "Needs concrete usability or flow expectations." },
  { term: "easy to use", category: "unbounded", reason: "Could imply guided onboarding or simplified admin CMS." },
  { term: "intuitive", category: "unbounded", reason: "Subjective UX bar without flow specifications." },
  { term: "responsive", category: "unbounded", reason: "Confirm mobile-only, tablet, or desktop breakpoints." },
  { term: "robust", category: "unbounded", reason: "Undefined reliability, error-handling, or test requirements." },
  { term: "seamless", category: "unbounded", reason: "May hide real-time sync or third-party integration expectations." },
  { term: "dynamic", category: "unbounded", reason: "Usually implies CMS or database-driven content instead of static." },
  { term: "smart", category: "unbounded", reason: "May imply automation, filtering, or AI features." },
  { term: "advanced", category: "unbounded", reason: "Unbounded complexity tier." },
  { term: "lightweight", category: "unbounded", reason: "Unclear which features are excluded to stay minimal." },
  { term: "optimized", category: "unbounded", reason: "Confirm whether SEO, Core Web Vitals, or bundle targets apply." },
  { term: "like amazon", category: "unbounded", reason: "Enterprise benchmark hides hundreds of unpriced features." },
  { term: "like uber", category: "unbounded", reason: "Multi-sided real-time app benchmark hides huge complexity." },
  { term: "similar to", category: "unbounded", reason: "Reference comparison needs explicit subset of copied features." },
  { term: "some pages", category: "unbounded", reason: "Exact page count and titles must be specified." },
  { term: "a few pages", category: "unbounded", reason: "Exact page count and titles must be specified." },

  // Conditional / Tentative (12)
  { term: "if budget permits", category: "conditional_tentative", reason: "Conditional scope dependent on unstated budget ceiling." },
  { term: "if possible", category: "conditional_tentative", reason: "Uncertain requirement—cannot enter confirmed MVP scope." },
  { term: "nice to have", category: "conditional_tentative", reason: "Optional wish; must be separated from required deliverables." },
  { term: "phase 2", category: "conditional_tentative", reason: "Deferred scope; exclude from initial delivery checklist." },
  { term: "maybe", category: "conditional_tentative", reason: "Tentative language—requires explicit yes/no confirmation." },
  { term: "might", category: "conditional_tentative", reason: "Tentative feature mention—cannot be treated as confirmed." },
  { term: "could", category: "conditional_tentative", reason: "Tentative phrasing needing confirmation." },
  { term: "perhaps", category: "conditional_tentative", reason: "Tentative language." },
  { term: "possibly", category: "conditional_tentative", reason: "Tentative language." },
  { term: "later", category: "conditional_tentative", reason: "Deferred item—keep outside confirmed current scope." },
  { term: "optionally", category: "conditional_tentative", reason: "Optional feature needing explicit decision." },
  { term: "either", category: "conditional_tentative", reason: "Unresolved alternative choice requiring client selection." },
];

function isWordBoundaryChar(ch: string | undefined): boolean {
  if (!ch) return true;
  return !/[a-zA-Z0-9_]/.test(ch);
}

/**
 * Local deterministic Vagueness Radar (<5ms, zero API calls).
 * Never normalises the input string so returned offsets match the original text 1:1.
 */
export function runVaguenessRadar(originalText: string): RadarReport {
  const text = typeof originalText === "string" ? originalText : "";
  const lower = text.toLowerCase();
  const matches: RadarMatch[] = [];
  const occupied: Array<[number, number]> = [];

  // Sort longer phrases first so multi-word phrases win over nested single words
  const sortedLexicon = [...VAGUENESS_LEXICON].sort((a, b) => b.term.length - a.term.length);

  for (const entry of sortedLexicon) {
    const needle = entry.term.toLowerCase();
    let searchFrom = 0;

    while (searchFrom < lower.length) {
      const idx = lower.indexOf(needle, searchFrom);
      if (idx === -1) break;
      const end = idx + needle.length;
      searchFrom = end;

      // Enforce word boundaries at start & end (allow trailing dot in "etc.")
      const prev = idx > 0 ? lower[idx - 1] : undefined;
      const next = end < lower.length ? lower[end] : undefined;
      const validStart = isWordBoundaryChar(prev);
      const validEnd = needle.endsWith(".") ? true : isWordBoundaryChar(next);
      if (!validStart || !validEnd) continue;

      const overlaps = occupied.some(([s, e]) => idx < e && end > s);
      if (overlaps) continue;

      occupied.push([idx, end]);
      matches.push({
        term: entry.term,
        matchedText: text.slice(idx, end),
        category: entry.category,
        offsets: [idx, end],
        reason: entry.reason,
      });
    }
  }

  matches.sort((a, b) => a.offsets[0] - b.offsets[0]);

  const missingCues: MissingCue[] = [];

  const hasExplicitPageCount =
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(page|pages|screen|screens)\b/i.test(
      text
    );
  if (!hasExplicitPageCount) {
    missingCues.push({
      axis: "scope_pages",
      label: "Explicit page/screen count",
      reason: "No concrete number of pages or screens is stated.",
    });
  }

  const hasCopyOwner =
    /\b(copy|text|content|images|photos|photography|logo|branding|assets|write\s+copy|provide\s+content|supply\s+text)\b/i.test(
      text
    );
  if (!hasCopyOwner) {
    missingCues.push({
      axis: "content_owner",
      label: "Content & media ownership (copy, photos, logo)",
      reason: "Request does not specify who supplies text, images, or brand assets.",
    });
  }

  const hasInfraOwner =
    /\b(domain|dns|hosting|host|vercel|netlify|aws|cpanel|server|deployment|deploy)\b/i.test(text);
  if (!hasInfraOwner) {
    missingCues.push({
      axis: "content_owner",
      label: "Domain & hosting responsibility",
      reason: "No mention of domain registration or hosting ownership.",
    });
  }

  const hasExplicitCalendarDate =
    /\b(\d{1,2}[/-]\d{1,2}([/-]\d{2,4})?|\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*|(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2}|\d+\s+(days?|weeks?|months?))\b/i.test(
      text
    );
  if (!hasExplicitCalendarDate) {
    missingCues.push({
      axis: "timeline",
      label: "Concrete deadline / calendar launch date",
      reason: "No explicit calendar date or fixed duration is provided.",
    });
  }

  const hasDoD =
    /\b(definition of done|acceptance|qa|testing|handover|handoff|seo|revisions?|sign[- ]?off|training)\b/i.test(
      text
    );
  if (!hasDoD) {
    missingCues.push({
      axis: "definition_of_done",
      label: "Definition of Done / acceptance & handover criteria",
      reason: "No testing, revision limit, or handover acceptance standard is stated.",
    });
  }

  return {
    matches,
    missingCues,
    charCount: text.length,
  };
}
