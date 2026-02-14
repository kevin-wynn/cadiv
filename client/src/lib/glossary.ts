/**
 * Cycling training acronym glossary.
 * Used by the Tooltip component to show plain-English explanations.
 */
export const GLOSSARY: Record<string, { full: string; desc: string }> = {
  CTL: {
    full: "Chronic Training Load",
    desc: "Your long-term fitness. A rolling 42-day average of daily training stress. Higher = fitter. Think of it as your fitness bank account balance.",
  },
  ATL: {
    full: "Acute Training Load",
    desc: "Your short-term fatigue. A rolling 7-day average of daily training stress. Higher = more tired right now.",
  },
  TSB: {
    full: "Training Stress Balance",
    desc: "Your form — the difference between fitness (CTL) and fatigue (ATL). Positive = fresh and ready to perform. Negative = fatigued and building fitness.",
  },
  FTP: {
    full: "Functional Threshold Power",
    desc: "The max power (watts) you can sustain for about an hour. The gold standard for measuring cycling fitness. Higher FTP = stronger rider.",
  },
  TSS: {
    full: "Training Stress Score",
    desc: "How hard a single ride was relative to your FTP. A 1-hour all-out ride = 100 TSS. Easy spin might be 30-50 TSS.",
  },
  IF: {
    full: "Intensity Factor",
    desc: "How intense a ride was compared to your FTP. 0.70 = easy endurance, 0.85 = tempo, 0.95+ = threshold/race pace.",
  },
  NP: {
    full: "Normalized Power",
    desc: "A better measure of ride intensity than average power. Accounts for surges and coasting to show the true physiological cost.",
  },
  PMC: {
    full: "Performance Management Chart",
    desc: "The chart tracking your Fitness (CTL), Fatigue (ATL), and Form (TSB) over time. The core tool for managing training load.",
  },
  XP: {
    full: "Experience Points",
    desc: "Your Cadiv rider score based on FTP, weekly volume, consistency, fitness level, and total distance. Level up by training consistently.",
  },
};
