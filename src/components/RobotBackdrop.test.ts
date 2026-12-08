// The backdrop robots must keep moving, stay in their own strip of the page and, on wide screens, never wander
// behind the text column.
import { expect, test } from "vitest";
import { CLEAR, step, type Bot } from "./RobotBackdrop";

test("robots move, keep to their strip and stay out of the text column", () => {
  const w = 1440;
  const bot = (x: number, y: number, dir: number, side: number, top: number): Bot =>
    ({ x, y, v: 18, dir, turn: 1.1, phase: x % 7, side, top, bottom: top + 200 });
  const bots = [
    bot(w / 2 - CLEAR - 5, 150, 0.1, -1, 24), // left margin, heading into the column
    bot(w / 2 + CLEAR + 5, 400, Math.PI, 1, 300), // right margin, heading into the column
    bot(30, 700, 2.5, -1, 600), // heading off the screen edge
  ];
  const start = bots.map((b) => ({ ...b }));
  let worst = Infinity;
  for (let i = 0; i < 60 * 120; i++) {
    step(bots, 1 / 60, i / 60, w); // two minutes at 60 fps
    for (const b of bots) {
      worst = Math.min(worst, Math.abs(b.x - w / 2));
      expect(b.y).toBeGreaterThan(b.top - 1); // one frame of overshoot at most
      expect(b.y).toBeLessThan(b.bottom + 1);
      expect(Math.sign(b.x - w / 2)).toBe(b.side);
    }
  }
  expect(worst).toBeGreaterThan(CLEAR - 1);
  bots.forEach((b, i) => expect(Math.hypot(b.x - start[i].x, b.y - start[i].y)).toBeGreaterThan(1));
});
