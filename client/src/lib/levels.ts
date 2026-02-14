// ════════════════════════════════════════════════════════════════
// CADIV RIDER LEVEL SYSTEM
// Shared across training page, activity page, and levels page
// ════════════════════════════════════════════════════════════════

export interface RiderLevelDef {
  level: number;
  name: string;
  tag: string;
  description: string;
  color: string;
  min: number;
  ftpTarget: number;
  weeklyHrsTarget: number;
  consistencyTarget: number;
  ctlTarget: number;
  totalMilesTarget: number;
}

export const LEVELS: RiderLevelDef[] = [
  { level: 1, name: "Beginner", tag: "Just getting rolling", description: "You've clipped in and started pedaling. Every mile counts — just keep showing up.", color: "#555", min: 0, ftpTarget: 0, weeklyHrsTarget: 0, consistencyTarget: 0, ctlTarget: 0, totalMilesTarget: 0 },
  { level: 2, name: "Casual Rider", tag: "Building the habit", description: "You ride occasionally and are building the fitness habit. Consistency is your next superpower.", color: "#3a5a3a", min: 40, ftpTarget: 80, weeklyHrsTarget: 1, consistencyTarget: 15, ctlTarget: 5, totalMilesTarget: 50 },
  { level: 3, name: "Recreational", tag: "Weekend warrior", description: "Regular weekend rides are part of your routine. You're starting to feel the difference.", color: "#4ade80", min: 80, ftpTarget: 120, weeklyHrsTarget: 2, consistencyTarget: 25, ctlTarget: 10, totalMilesTarget: 200 },
  { level: 4, name: "Enthusiast", tag: "Committed rider", description: "Cycling is a real part of your life now. You track your rides and care about improving.", color: "#4ade80", min: 130, ftpTarget: 150, weeklyHrsTarget: 3, consistencyTarget: 35, ctlTarget: 18, totalMilesTarget: 500 },
  { level: 5, name: "Sportive Rider", tag: "Solid amateur", description: "You can handle a century or a challenging gran fondo. Your fitness base is legit.", color: "#6ee6ff", min: 200, ftpTarget: 180, weeklyHrsTarget: 4, consistencyTarget: 45, ctlTarget: 25, totalMilesTarget: 1500 },
  { level: 6, name: "Club Racer", tag: "Competitive fitness", description: "You hold your own in group rides and local races. Training is structured and intentional.", color: "#6ee6ff", min: 280, ftpTarget: 210, weeklyHrsTarget: 5, consistencyTarget: 55, ctlTarget: 35, totalMilesTarget: 3000 },
  { level: 7, name: "Cat 4 Racer", tag: "Licensed competitor", description: "You race with a license and have real tactical awareness. Power-to-weight is on your radar.", color: "#6ee6ff", min: 360, ftpTarget: 240, weeklyHrsTarget: 6, consistencyTarget: 60, ctlTarget: 45, totalMilesTarget: 5000 },
  { level: 8, name: "Cat 3 Racer", tag: "Strong amateur", description: "Consistent podium threat at local races. Your training is disciplined and data-driven.", color: "#f0a050", min: 440, ftpTarget: 270, weeklyHrsTarget: 7, consistencyTarget: 65, ctlTarget: 55, totalMilesTarget: 8000 },
  { level: 9, name: "Cat 2 Racer", tag: "Elite amateur", description: "You compete at the regional level and have the engine to go with it. Serious athlete territory.", color: "#f0a050", min: 530, ftpTarget: 300, weeklyHrsTarget: 9, consistencyTarget: 70, ctlTarget: 65, totalMilesTarget: 12000 },
  { level: 10, name: "Cat 1 Racer", tag: "Top-tier amateur", description: "State-level competitor with pro-caliber training habits. You're in the top fraction of cyclists.", color: "#f0a050", min: 620, ftpTarget: 330, weeklyHrsTarget: 10, consistencyTarget: 75, ctlTarget: 75, totalMilesTarget: 16000 },
  { level: 11, name: "Regional Elite", tag: "Borderline professional", description: "You dominate regional racing. The gap between you and the pros is measurable but narrowing.", color: "#ff6b6b", min: 700, ftpTarget: 350, weeklyHrsTarget: 12, consistencyTarget: 80, ctlTarget: 85, totalMilesTarget: 20000 },
  { level: 12, name: "National Level", tag: "National-caliber racer", description: "You race at the national level and can suffer with the best amateurs in the country.", color: "#ff6b6b", min: 780, ftpTarget: 370, weeklyHrsTarget: 14, consistencyTarget: 85, ctlTarget: 95, totalMilesTarget: 25000 },
  { level: 13, name: "Continental Pro", tag: "Professional caliber", description: "Continental pro-tour level. You could hold a contract and race internationally.", color: "#c060ff", min: 860, ftpTarget: 390, weeklyHrsTarget: 16, consistencyTarget: 88, ctlTarget: 105, totalMilesTarget: 32000 },
  { level: 14, name: "World Tour Domestique", tag: "World Tour support rider", description: "You ride in the WorldTour peloton. You set tempo and protect your leaders in grand tours.", color: "#c060ff", min: 930, ftpTarget: 410, weeklyHrsTarget: 18, consistencyTarget: 92, ctlTarget: 120, totalMilesTarget: 40000 },
  { level: 15, name: "Grand Tour Champion", tag: "Tour de France contender", description: "The pinnacle. You contest for yellow in Paris. Legendary fitness, unbreakable consistency.", color: "#ffd700", min: 980, ftpTarget: 430, weeklyHrsTarget: 20, consistencyTarget: 95, ctlTarget: 140, totalMilesTarget: 50000 },
];

export interface LevelRequirement {
  label: string;
  current: number;
  target: number;
  unit: string;
  met: boolean;
}

export interface RiderXpInput {
  estimatedFtp: number | null;
  weeklyHours: number;
  weeklyDistance: number;
  consistencyScore: number;
  fitnessScore: number;
  totalDistanceMiles: number;
}

export function computeRiderXp(d: RiderXpInput): number {
  const ftpScore = Math.min((d.estimatedFtp ?? 0) / 430, 1) * 250;
  const volScore = Math.min(d.weeklyHours / 3600 / 20, 1) * 200;
  const conScore = (d.consistencyScore / 100) * 150;
  const fitScore = Math.min(d.fitnessScore / 140, 1) * 200;
  const miScore = Math.min(d.totalDistanceMiles / 50000, 1) * 200;
  return Math.round(ftpScore + volScore + conScore + fitScore + miScore);
}

export function getRiderLevel(xp: number): RiderLevelDef {
  let current = LEVELS[0];
  for (const l of LEVELS) {
    if (xp >= l.min) current = l;
    else break;
  }
  return current;
}

export function getNextLevel(xp: number): RiderLevelDef | null {
  for (const l of LEVELS) {
    if (xp < l.min) return l;
  }
  return null;
}

export function getNextLevelRequirements(d: RiderXpInput): LevelRequirement[] {
  const xp = computeRiderXp(d);
  const next = getNextLevel(xp);
  if (!next) return [];

  const weeklyHrs = Math.round((d.weeklyHours || (d.weeklyDistance > 0 ? 1 : 0)) * 10) / 10;

  return [
    { label: "Est. FTP", current: d.estimatedFtp ?? 0, target: next.ftpTarget, unit: "w", met: (d.estimatedFtp ?? 0) >= next.ftpTarget },
    { label: "Weekly Volume", current: weeklyHrs, target: next.weeklyHrsTarget, unit: "h/wk", met: weeklyHrs >= next.weeklyHrsTarget },
    { label: "Consistency", current: d.consistencyScore, target: next.consistencyTarget, unit: "%", met: d.consistencyScore >= next.consistencyTarget },
    { label: "Fitness (CTL)", current: Math.round(d.fitnessScore), target: next.ctlTarget, unit: "", met: d.fitnessScore >= next.ctlTarget },
    { label: "Total Miles", current: Math.round(d.totalDistanceMiles), target: next.totalMilesTarget, unit: "mi", met: d.totalDistanceMiles >= next.totalMilesTarget },
  ];
}

// Estimate XP contributed by a single ride (for activity page display)
export function estimateRideXp(ride: {
  distance: number; // meters
  movingTime: number; // seconds
  totalElevationGain: number; // meters
  averageWatts?: number | null;
  tss?: number | null;
}): number {
  const distMi = ride.distance / 1609.344;
  const hours = ride.movingTime / 3600;
  const elevFt = ride.totalElevationGain * 3.28084;
  // Rough XP per ride: distance + effort + elevation contribution
  let xp = distMi * 0.8 + hours * 2 + elevFt * 0.002;
  if (ride.tss) xp += ride.tss * 0.05;
  if (ride.averageWatts && ride.averageWatts > 150) xp += (ride.averageWatts - 150) * 0.02;
  return Math.round(Math.max(1, xp));
}
