import type { Category } from "../engine/types";

export const CATEGORY_LABELS: Record<Category, string> = {
  scope_pages: "Pages & Size",
  features: "Features & Functionality",
  content_owner: "Content & Hosting Owner",
  design: "Visual Design",
  timeline: "Timeline & Deadlines",
  definition_of_done: "Launch & Acceptance Checks",
  payments: "Payments & Pricing Rules",
  other: "Other Notes",
};

const FRIENDLY_DECISION_MAP: Record<string, string> = {
  D1_FLOW: "How customers order or submit requests",
  D2_PAGES: "Number of pages and site structure",
  D3_AUTH: "User accounts & sign-in method",
  D4_CONTENT: "Who writes text, supplies images & hosts",
  D5_LAUNCH: "Exact target launch date",
  D6_DESIGN: "Visual style & brand references",
  D7_DOD: "What counts as finished & tested",
  D8_PAYMENTS: "Online payments & checkout rules",
};

const FRIENDLY_QUESTION_MAP: Record<string, string> = {
  Q1_FLOW: "Core Ordering / Interaction Flow",
  Q2_LAUNCH: "Launch Date & Milestones",
  Q3_PAGES: "Exact Pages Required",
  Q4_CONTENT: "Content, Media & Hosting Responsibility",
  Q5_PAYMENTS: "Online Payment Gateway & Rules",
  Q6_AUTH: "Login & Account Access",
  Q7_DESIGN: "Visual Design Direction",
  Q8_DOD: "Testing & Acceptance Criteria",
};

export function friendlyCategoryLabel(category: Category): string {
  return CATEGORY_LABELS[category] ?? category;
}

export function friendlyDecisionLabel(id: string, fallbackLabel?: string): string {
  if (FRIENDLY_DECISION_MAP[id]) return FRIENDLY_DECISION_MAP[id];
  if (fallbackLabel) return fallbackLabel;
  return id
    .replace(/^[DQ]\d+_/i, "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function friendlyQuestionTitle(id: string, targetCategory?: Category): string {
  if (FRIENDLY_QUESTION_MAP[id]) return FRIENDLY_QUESTION_MAP[id];
  if (targetCategory) return friendlyCategoryLabel(targetCategory);
  return id
    .replace(/^Q\d+_/i, "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase());
}

export const GUIDED_GLOSSARY = {
  quarantined: {
    plain: "Requirements Needing Verification",
    technical: "Quarantined Claims",
    hint: "Claims blocked because they lacked an exact quote or clashed with a 'not needed' rule.",
  },
  blastRadius: {
    plain: "See What a Change Affects",
    technical: "Rework Blast Radius",
    hint: "Preview how adding, changing, or removing one item ripples across other work and tests.",
  },
  counterfactual: {
    plain: "Find the Best Questions to Ask",
    technical: "Counterfactual Optimiser",
    hint: "Finds the smallest set of client questions that settles the most project uncertainty.",
  },
  mutationLab: {
    plain: "Test Your Requirements",
    technical: "Requirement Mutation Laboratory",
    hint: "Tests subtle flips ('not needed', wrong owner, changed numbers) to spot unclear specs or missing tests.",
  },
  proofBrief: {
    plain: "Verified Project Brief",
    technical: "Proof-Carrying Brief",
    hint: "Your final brief backed by original client quotes and a SHA-256 change-detection digest.",
  },
} as const;
