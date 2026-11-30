export type DailyDrill = {
  id: string;
  trade: string;
  prompt: string;
  options: Array<{
    label: string;
    correct: boolean;
    feedback: string;
  }>;
};

const DAILY_DRILLS: DailyDrill[] = [
  {
    id: "drill-geyser-shock",
    trade: "Electrician Safety",
    prompt:
      "A homeowner says their bathroom geyser gives a mild shock when the tap is touched. What is your first move?",
    options: [
      {
        label: "Switch off the geyser MCB and main supply",
        correct: true,
        feedback: "Right call. Always isolate power before inspecting earthing or leakage.",
      },
      {
        label: "Touch the pipe with a dry cloth to check",
        correct: false,
        feedback: "Unsafe — never touch a suspected live pipe before isolating the supply.",
      },
      {
        label: "Ask them to turn the thermostat down",
        correct: false,
        feedback: "That doesn't isolate the earth fault. Switch off the MCB first.",
      },
    ],
  },
  {
    id: "drill-breaker-rain",
    trade: "Electrician Safety",
    prompt:
      "An outdoor junction box tripped during heavy rain. The client asks you to just flip the breaker back on. What do you say?",
    options: [
      {
        label: "Wait — inspect for moisture and test insulation first",
        correct: true,
        feedback: "Spot on. Re-energizing a wet box risks a short circuit or shock.",
      },
      {
        label: "Flip it once to see if it holds",
        correct: false,
        feedback: "Risky. Moisture inside can cause arcing if you re-close blindly.",
      },
      {
        label: "Replace the breaker with a higher amp rating",
        correct: false,
        feedback: "Never upsize a breaker to stop tripping — find and dry the fault.",
      },
    ],
  },
  {
    id: "drill-lockout-family",
    trade: "Electrician Safety",
    prompt:
      "You switched off the main MCB in a busy hallway while working in the bedroom. What prevents someone from flipping it back on?",
    options: [
      {
        label: "Attach a lockout tag and warn everyone in the house",
        correct: true,
        feedback: "Textbook LOTO + communication. Nobody re-energizes by mistake.",
      },
      {
        label: "Close the distribution board door quietly",
        correct: false,
        feedback: "A closed door doesn't stop someone from turning the lights back on.",
      },
      {
        label: "Work quickly before anyone notices",
        correct: false,
        feedback: "Speed never replaces lockout-tagout and clear communication.",
      },
    ],
  },
];

export function getTodaysDrill(dayIndex?: number): DailyDrill {
  const dayNumber =
    typeof dayIndex === "number"
      ? dayIndex
      : Math.floor(Date.now() / 86_400_000);
  return DAILY_DRILLS[dayNumber % DAILY_DRILLS.length];
}
