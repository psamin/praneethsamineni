// A few faint robots circling over the page (they scroll with it), drawn and animated by the arcade's own robot
// (antenna leans against motion, eyes look where it goes, blinks). Each keeps to its own horizontal strip of the page,
// so they stay spread from top to bottom. On wide screens they alternate between the side margins and bounce off the
// text column; on phones there are no margins, so they use the full width, fainter. Still when the reader prefers
// reduced motion.
import { useEffect, useRef } from "react";
import { drawRobot, readTheme, type Theme } from "../robot/BallPushDemo";
import { config as C } from "../robot/simulation";

export const CLEAR = 400; // px each side of center kept free of robots on wide screens
const MIN_MARGIN = 120; // px: with narrower side margins, robots roam everywhere
const SPEED = [10, 18]; // px/s
const SIZE = 0.8; // of the arcade robot
const ALPHA = { margins: 0.5, everywhere: 0.3 };
const PAD = 24; // px kept from screen edges and strip edges
const NAV = 64; // px: the sticky header covers the top of the page

// side: -1 left margin, 1 right margin (ignored on phones); top/bottom: the robot's strip of the page
export type Bot = { x: number; y: number; v: number; dir: number; turn: number; phase: number; side: number; top: number; bottom: number };

export const clearOf = (w: number) => (w / 2 - CLEAR >= MIN_MARGIN ? CLEAR : 0);

// Move every robot by dt seconds (t: seconds since start): it curls left and right in turn, and bounces off the edges
// of its area (its margin, or the full width on phones, and its strip).
export function step(bots: Bot[], dt: number, t: number, w: number) {
  const clear = clearOf(w);
  for (const b of bots) {
    b.dir += Math.sin(t * 0.4 + b.phase) * b.turn * dt;
    b.x += b.v * Math.cos(b.dir) * dt;
    b.y += b.v * Math.sin(b.dir) * dt;
    const [lo, hi] = !clear ? [PAD, w - PAD] : b.side < 0 ? [PAD, w / 2 - clear] : [w / 2 + clear, w - PAD];
    if ((b.x < lo && Math.cos(b.dir) < 0) || (b.x > hi && Math.cos(b.dir) > 0)) b.dir = Math.PI - b.dir;
    if ((b.y < b.top && Math.sin(b.dir) < 0) || (b.y > b.bottom && Math.sin(b.dir) > 0)) b.dir = -b.dir;
  }
}

// mulberry32: same start on every visit
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export default function RobotBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext("2d")!;
    const dark = matchMedia("(prefers-color-scheme: dark)");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lean = C.MAX_ROBOT_SPEED / SPEED[1]; // full antenna lean at top speed
    let w = 0, raf = 0, last = 0, t0 = 0;
    let theme: Theme;
    let bots: Bot[] = [];

    const layout = () => {
      theme = readTheme(document.documentElement);
      const dpr = window.devicePixelRatio || 1;
      w = window.innerWidth;
      const h = document.documentElement.scrollHeight; // page height: robots live in page coordinates
      cv.width = w * dpr;
      cv.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rand = rng(7);
      const clear = clearOf(w);
      const margin = w / 2 - clear; // each margin, or half the screen on phones
      const n = Math.min(6, Math.max(2, Math.round((2 * margin * h) / 150000)));
      bots = Array.from({ length: n }, (_, i) => {
        const side = i % 2 ? 1 : -1;
        const strip = (h - NAV) / n;
        const top = NAV + i * strip + PAD, bottom = NAV + (i + 1) * strip - PAD;
        const off = clear + PAD + rand() * (margin - 2 * PAD);
        return {
          x: clear ? w / 2 + side * off : PAD + rand() * (w - 2 * PAD), y: top + rand() * (bottom - top),
          v: SPEED[0] + rand() * (SPEED[1] - SPEED[0]), dir: rand() * Math.PI * 2,
          turn: 0.5 + rand() * 0.6, phase: rand() * 10, side, top, bottom,
        };
      });
    };

    const frame = (now: number) => {
      if (!t0) t0 = now;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      step(bots, dt, (now - t0) / 1000, w);
      const top = window.scrollY, view = window.innerHeight;
      ctx.clearRect(0, 0, w, view);
      ctx.globalAlpha = clearOf(w) ? ALPHA.margins : ALPHA.everywhere;
      for (const b of bots) {
        const y = b.y - top;
        if (y < -40 || y > view + 40) continue;
        ctx.save();
        ctx.scale(SIZE, SIZE);
        const vx = b.v * Math.cos(b.dir) * lean, vy = b.v * Math.sin(b.dir) * lean;
        drawRobot(ctx, b.x / SIZE, y / SIZE, vx, vy, now + b.phase * 1000, theme, null);
        ctx.restore();
      }
      if (!still) raf = requestAnimationFrame(frame);
    };

    const reset = () => {
      cancelAnimationFrame(raf);
      last = 0;
      layout();
      frame(performance.now());
    };
    reset();
    const page = new ResizeObserver(reset); // page height changes as images load
    page.observe(document.body);
    window.addEventListener("resize", reset);
    dark.addEventListener("change", reset);
    return () => {
      cancelAnimationFrame(raf);
      page.disconnect();
      window.removeEventListener("resize", reset);
      dark.removeEventListener("change", reset);
    };
  }, []);

  return <canvas ref={ref} className="robot-backdrop" aria-hidden="true" />;
}
