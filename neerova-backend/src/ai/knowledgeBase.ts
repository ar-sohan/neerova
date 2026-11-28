import { Doc } from "./Rag";
// Starter knowledge base for the farmer advisor. Maintained by extension officers; reviewed for safety.
export const aquacultureKb: Doc[] = [
  { id: "kb_do_low", topic: "water oxygen", text: "If dissolved oxygen falls below 3 mg/L, switch on every aerator, stop feeding, and check again in 30 minutes. Fish gasping at the surface at dawn is a sign of low oxygen." },
  { id: "kb_do_cloudy", topic: "water oxygen weather", text: "After cloudy or rainy days algae produce less oxygen, so the night-time oxygen drop is deeper. Start aeration earlier on overcast nights." },
  { id: "kb_ph", topic: "water ph lime", text: "Keep pH between 6.5 and 9. Apply agricultural lime in small doses if pH stays below 6.5; ask your extension officer for the amount for your pond." },
  { id: "kb_ammonia", topic: "water ammonia", text: "High ammonia often follows overfeeding. Reduce feed, partially exchange water, and avoid feeding when oxygen is low." },
  { id: "kb_feed_rate", topic: "feeding ration", text: "Daily feed is a percentage of fish biomass: about 3 percent for tilapia, 4 percent for pangasius and 2.5 percent for shrimp, split into several sessions." },
  { id: "kb_feed_low_do", topic: "feeding oxygen", text: "Feeding increases oxygen demand. Neerova halves the ration when oxygen is low and skips feeding when oxygen is critical." },
  { id: "kb_plan", topic: "neerova plan aeration night", text: "Each evening Neerova proposes a night aeration plan, checks it against a pessimistic oxygen forecast, and sends you the approved plan and its electricity cost." },
  { id: "kb_override", topic: "neerova aerator manual override", text: "You can switch aerators on or off by hand from the app at any time. The last manual change can be undone, and every change is recorded in the decision log." },
  { id: "kb_billing", topic: "billing subscription bkash payment", text: "The Neerova subscription is paid monthly through bKash. A retried payment in the same month is never charged twice." },
];
