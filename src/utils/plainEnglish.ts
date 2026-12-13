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
  D1_FLOW: "Core system & user workflow",
  D2_PAYMENTS: "Payment gateway & refund rules",
  D3_AUTH: "User roles & sign-in method",
  D4_PAGES: "Pages, modules & layout structure",
  D5_LAUNCH: "Target launch date & milestones",
  D6_CONTENT: "Content, hosting & operational ownership",
  D7_DESIGN: "Visual design direction",
  D8_DOD: "Testing & launch acceptance checks",
};

const FRIENDLY_QUESTION_MAP: Record<string, string> = {
  Q1_FLOW: "Core Workflow Direction",
  Q2_LAUNCH: "Launch Date & Milestones",
  Q3_PAGES: "Pages / Portal Screens",
  Q4_CONTENT: "Content, Media & Hosting Ownership",
  Q5_PAYMENTS: "Payment Methods & Refund Rules",
  Q6_AUTH: "Authentication & Role Access",
  Q7_DESIGN: "Visual Design Direction",
  Q8_DOD: "Release & Acceptance Criteria",
};

export function friendlyCategoryLabel(category: Category): string {
  return CATEGORY_LABELS[category] ?? category;
}

export function friendlyDecisionLabel(id: string, fallbackLabel?: string): string {
  if (fallbackLabel && fallbackLabel.trim().length > 0) return fallbackLabel;
  if (FRIENDLY_DECISION_MAP[id]) return FRIENDLY_DECISION_MAP[id];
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
