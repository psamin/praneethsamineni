// The backdrop robots must keep moving, stay in their own strip and area (never behind the text column on wide
// screens), and settle back into place after any resize: dragging, maximizing, or crossing into the phone layout.
import { expect, test } from "vitest";
import { CLEAR, area, gaze, resize, step, type Bot, type Gaze } from "./RobotBackdrop";

const W = 1440, H = 1500;
const bot = (x: number, y: number, dir: number, side: number, top: number): Bot =>
  ({ x, y, v: 18, dir, turn: 1.1, phase: x % 7, side, top, bottom: top + 200, a: 1 });
const run = (bots: Bot[], w: number, seconds: number, check?: () => void) => {
  for (let i = 0; i < 60 * seconds; i++) {
    step(bots, 1 / 60, i / 60, w);
    check?.();
  }
};
const settled = (bots: Bot[], w: number) =>
  bots.forEach((b) => {
    const [lo, hi] = area(b, w);
    expect(b.x).toBeGreaterThan(lo - 5);
    expect(b.x).toBeLessThan(hi + 5);
    expect(b.a).toBe(1);
  });

test("robots move, keep to their strip and stay out of the text column", () => {
  const bots = [
    bot(W / 2 - CLEAR - 5, 150, 0.1, -1, 88), // left margin, heading into the column
    bot(W / 2 + CLEAR + 5, 400, Math.PI, 1, 300), // right margin, heading into the column
    bot(30, 700, 2.5, -1, 600), // heading off the screen edge
  ];
  const start = bots.map((b) => ({ ...b }));
  run(bots, W, 120, () => {
    for (const b of bots) {
      expect(Math.abs(b.x - W / 2)).toBeGreaterThan(CLEAR - 1);
      expect(b.y).toBeGreaterThan(b.top - 1);
      expect(b.y).toBeLessThan(b.bottom + 1);
      expect(Math.sign(b.x - W / 2)).toBe(b.side);
      expect(b.a).toBe(1);
    }
  });
  bots.forEach((b, i) => expect(Math.hypot(b.x - start[i].x, b.y - start[i].y)).toBeGreaterThan(1));
});

test("robots settle back into place after every kind of resize", () => {
  const bots = [bot(200, 150, 0, -1, 88), bot(1200, 400, 1, 1, 300), bot(100, 700, 2, -1, 600), bot(1300, 900, 3, 1, 900)];
  // drag narrower step by step, cross into the phone layout, maximize, then shrink in one jump
  const sizes = [[1400, 1500], [1300, 1600], [1100, 1700], [1000, 1900], [700, 2400], [390, 3000], [1920, 1200], [1200, 1500]];
  let [w, h] = [W, H];
  for (const [w1, h1] of sizes) {
    resize(bots, w, h, w1, h1);
    [w, h] = [w1, h1];
    run(bots, w, 4); // fade out (0.6 s) and back in (0.6 s), with room to spare
    settled(bots, w);
    for (const b of bots) {
      expect(b.y).toBeGreaterThan(b.top - 1);
      expect(b.y).toBeLessThan(b.bottom + 1);
    }
  }
});

test("eyes settle on the cursor, glance away now and then, and come back", () => {
  const g: Gaze = { x: -1, y: 0, ax: 1, ay: 0, until: 0, next: 1 };
  let away = 0, on = 0, seed = 3;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 60 * 30; i++) {
    gaze(g, 0, 50, i / 60, 1 / 60, rand); // cursor straight below
    if (i / 60 > 0.9) (g.y > 0.95 ? on++ : away++);
  }
  expect(on / (on + away)).toBeGreaterThan(0.7); // mostly on the cursor
  expect(away).toBeGreaterThan(30); // but it does look away (at least half a second in 30 s)
  expect(g.until).toBeGreaterThan(5); // glances keep coming
});
