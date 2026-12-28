// Each rider makes a whole number of crank turns in a 20 second loop.
// The dial follows a rider turning the cranks 29 times, averaging 87 rpm.
export const lap = 20;
export const TAU = Math.PI * 2;

export const crankAngle = (phase: number, turns: number) =>
  phase * turns + .65 * Math.sin(phase * 2) + .14 * Math.sin(phase * 5);

// Bikes face -Z. At the top of the stroke, the cleat goes toward the front wheel.
export const pedalZ = (angle:number, side:number) => .063 - side * .172 * Math.sin(angle);

export function gauge(time: number) {
  const phase = TAU * time / lap;
  return {
    degrees: crankAngle(phase, 29) * 360 / TAU % 360,
    rpm: Math.round(87 + 3.9 * Math.cos(phase * 2) + 2.1 * Math.cos(phase * 5)),
  };
}
