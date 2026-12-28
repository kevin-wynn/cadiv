import assert from "node:assert/strict";
import test from "node:test";
import { crankAngle, lap, pedalZ, TAU } from "../src/scripts/crank.ts";

test("shoes move forward over the top and backward through the bottom", () => {
  for(const side of [1,-1]) {
    const top = side === 1 ? 0 : Math.PI;
    assert(pedalZ(top + .05, side) < pedalZ(top - .05, side));
    assert(pedalZ(top + Math.PI + .05, side) > pedalZ(top + Math.PI - .05, side));
  }
});

test("all four cadences advance across every film frame and close the loop", () => {
  for (const turns of [27,28,29,30]) {
    let last=0;
    for (let f=1;f<=lap*25;f++) {
      const angle=crankAngle(TAU*f/(lap*25),turns);
      assert(angle > last && angle-last < Math.PI);
      last=angle;
    }
    assert(Math.abs(last-turns*TAU)<1e-8);
  }
});
