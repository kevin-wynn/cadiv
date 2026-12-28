// Illustrative rides for the homepage. No athlete data or API calls.
// Each stop starts a new note on the elevation profile, measured in km.
export const rides = [
  {
    place: "Dolomites" as const, country: "Italy",
    distance: 68.7, ascent: 1882, time: "3:36:10", base: 1080, start: 43.5,
    profile: [4,8,6,13,22,36,44,49,57,68,73,79,74,68,48,45,26,22,12,8,7,11,10,13,25,31,39,54,67,69,76,86,91,98,89,76,60,55,39,33,23,20,14,10,8,6,4],
    review: "Those two climbs put your training load 21% above plan. Give the legs an extra day before the next set of intervals.",
    next: "Rest day",
    stops: [
      { km: 0, title: "First pass", note: "You rode the first climb at 253 W, above the 230 W in the plan. A little less here would leave more for the next pass." },
      { km: 18.6, title: "The valley", note: "You kept the pressure on through the valley at 198 W. That stretch was a good chance to sit in and recover." },
      { km: 34.4, title: "Second pass", note: "Power slipped 9% on the second climb even as your heart rate rose. Next time, hold a gear back on the first pass." },
      { km: 50.2, title: "The descent", note: "You backed off on the way down, but the two climbs had already taken you over your planned load." },
    ],
  },
  {
    place: "Girona" as const, country: "Spain",
    distance: 86.4, ascent: 1246, time: "3:12:08", base: 71, start: 46.8,
    profile: [4,5,4,8,7,12,21,19,23,32,36,46,39,32,29,17,14,19,24,21,16,18,17,25,32,49,53,69,80,75,85,63,55,43,33,35,28,30,23,20,28,30,39,49,44,34,29,17,10,5,8,7,4],
    review: "You finished within 3% of your planned training load. That’s right on target for a long day in the hills.",
    next: "Easy spin · 45 min",
    stops: [
      { km: 0, title: "Out of town", note: "You let the group go on the first rise. At 168 W, the opening stretch stayed well inside your endurance range." },
      { km: 24.2, title: "The long climb", note: "You held 232 W on the main climb, just 4 W above last week’s effort, with the same average heart rate." },
      { km: 54.8, title: "Back to Girona", note: "You still had enough to take a turn on the front. Power on the last rise was within 3% of the first." },
    ],
  },
  {
    place: "Curitiba" as const, country: "Brazil",
    distance: 41.6, ascent: 126, time: "1:02:25", base: 924, start: 30.8,
    profile: [4,5,13,8,7,16,23,15,4,5,13,8,7,16,23,15,4,5,13,8,7,16,23,15,4,5,13,8,7,16,23,15,4,5,13,8,7,16,23,15,4,5,13,8,7,16,23,15,4],
    review: "After six laps at race pace, you finished a single point under your planned training load. You held your power all the way to the line.",
    next: "Recovery ride · 30 min",
    stops: [
      { km: 0, title: "Off the line", note: "The first two laps took four efforts above 400 W. Staying near the front helped you avoid chasing out of the corners." },
      { km: 13.9, title: "In the wheels", note: "You saved 22 W on average in the middle laps without giving up speed. That’s the benefit of finding a good wheel." },
      { km: 27.7, title: "The last laps", note: "Your strongest 15 seconds came in the final sprint. You kept enough in reserve through five laps of accelerations." },
    ],
  },
];

export type Ride = (typeof rides)[number];
export const number = (value: number) => String(value).padStart(2, "0");

// Interpolate the sketch at 100 m intervals. Small undulations give each
// road texture. Scale all the rises together to match the stated ascent.
export function trace(ride: Ride) {
  const intervals = Math.round(ride.distance * 10);
  const points = ride.profile;
  const samples = Array.from({ length: intervals + 1 }, (_, i) => {
    const x = i / intervals * (points.length - 1);
    const j = Math.min(Math.floor(x), points.length - 2);
    const detail = Math.sin(i * .33) + .64 * Math.sin(i * .71) + .34 * Math.sin(i * 1.87);
    return points[j] + (points[j+1] - points[j]) * (x - j) + detail;
  });
  const gain = samples.reduce((sum, h, i) => i ? sum + Math.max(0, h - samples[i - 1]) : sum, 0);
  const min = Math.min(...samples);
  const spread = Math.max(...samples) - min;
  const relief = Math.min(1, .34 + ride.ascent / 1900);
  return samples.map(h => ({
    y: +(91 - (h - min) / spread * relief * 82).toFixed(2),
    altitude: Math.round(ride.base + (h - min) * ride.ascent / gain),
  }));
}
