// The backdrop robots must keep moving and, on wide screens, never wander behind the text column.
import { expect, test } from "vitest";
import { CLEAR, step, type Bot } from "./RobotBackdrop";

test("robots move and stay out of the text column", () => {
  const w = 1440, h = 900;
  const bots: Bot[] = [
    { x: w / 2 - CLEAR - 5, y: 100, v: 18, dir: 0.1, turn: 0.8, phase: 0 }, // heading into the column from the left
    { x: w / 2 + CLEAR + 5, y: 500, v: 12, dir: Math.PI, turn: 0.5, phase: 3 }, // heading into it from the right
    { x: 10, y: 890, v: 10, dir: 2.5, turn: 0.3, phase: 7 }, // about to leave the screen
  ];
  const start = bots.map((b) => ({ ...b }));
  let worst = Infinity;
  for (let i = 0; i < 60 * 120; i++) {
    step(bots, 1 / 60, i / 60, w, h); // two minutes at 60 fps
    for (const b of bots) worst = Math.min(worst, Math.abs(b.x - w / 2));
  }
  expect(worst).toBeGreaterThan(CLEAR - 1); // one frame of overshoot at most
  bots.forEach((b, i) => expect(Math.hypot(b.x - start[i].x, b.y - start[i].y)).toBeGreaterThan(1));
});
