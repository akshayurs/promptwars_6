import type { AirSummary } from "@/lib/air/describe";
import type { Intake } from "@/lib/schema/intake";

// How many one-tap follow-ups fit under the refine box; only used here.
const MAX_SUGGESTIONS = 3;

/** Follow-up requests that fit this household and today's air, for one-tap refinement. */
export const refineSuggestions = (
  { home, travel, household }: Intake,
  { windows }: Pick<AirSummary, "windows">,
): string[] => {
  const candidates: Array<string | false> = [
    windows !== null &&
      `I have to be outside between ${windows.worst.start} and ${windows.worst.end}. How do I protect myself?`,
    home.purifiers === 0 &&
      "We just bought one HEPA air purifier. Where should it go and when should it run?",
    travel.commuteMode.startsWith("car") && "I can only leave the car at home two days a week.",
    household.children > 0 && "Plan indoor play and exercise for the children today.",
    "Give me a version that costs nothing.",
  ];
  return candidates
    .filter((candidate): candidate is string => candidate !== false)
    .slice(0, MAX_SUGGESTIONS);
};
