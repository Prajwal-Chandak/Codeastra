export interface SampleProjectRequest {
  id: string;
  title: string;
  channel: string;
  text: string;
}

export const REDESIGN_CHAT_QUICK_SAMPLE: SampleProjectRequest = {
  id: "redesign_chat",
  title: "Redesign Chat",
  channel: "Slack",
  text:
    "Hey! Our current site feels dated—can you do a fresh, modern redesign quickly? " +
    "Keep it clean and mobile-friendly, maybe add a pricing calculator in phase 2 if budget permits. " +
    "Prototype Friday; launch next month!",
};

/**
 * Six realistic sample client requests.
 * These store raw text ONLY and pass through the exact same pipeline as pasted input.
 */
export const SAMPLE_REQUESTS: SampleProjectRequest[] = [
  {
    id: "restaurant_ordering",
    title: "Restaurant Ordering (Flagship)",
    channel: "WhatsApp",
    text:
      "Hi! Can you build a modern restaurant website with online ordering ready ASAP? " +
      "Visitors should browse our menu, no login required. Maybe add an AI chatbot for table FAQs later. " +
      "Either WhatsApp ordering or integrated checkout works, keep it simple and mobile-friendly!",
  },
  {
    id: "clinic_booking",
    title: "Clinic Booking",
    channel: "Email",
    text: "Build a modern clinic website quickly with appointment booking.",
  },
  {
    id: "ecommerce_store",
    title: "E-Commerce Store",
    channel: "WhatsApp",
    text:
      "Need a sleek e-commerce website with payment functionality and checkout. " +
      "Prototype Friday; launch next month. We will write the copy; you handle hosting. " +
      "No accounts required for guests.",
  },
  {
    id: "portfolio_site",
    title: "Personal Portfolio",
    channel: "DM",
    text:
      "Hey, looking for a clean minimalist portfolio website with contact form, exactly five pages, " +
      "and nice animations soon. Let me know cost!",
  },
  {
    id: "business_dashboard",
    title: "Business Dashboard",
    channel: "Email",
    text:
      "We need an internal business dashboard for daily sales and basic reporting. " +
      "Should be intuitive and fast, maybe add role login in phase 2 if possible.",
  },
  {
    id: "contradictory_conditional",
    title: "Contradictory & Conditional",
    channel: "Chat",
    text:
      "Build a one page site with contact info, actually make it five pages with user accounts. " +
      "No payment gateway needed, though accept payments if budget permits. Ready ASAP!",
  },
];
