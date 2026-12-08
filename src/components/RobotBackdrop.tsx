// A few faint robots wandering behind the page, drawn and animated by the arcade's own robot (antenna leans against
// motion, eyes look where it goes, blinks). On wide screens they stay in the side margins and bounce off the text
// column; on phones there are no margins, so they roam everywhere, fainter. Still when the reader prefers reduced motion.
import { useEffect, useRef } from "react";
import { drawRobot, readTheme, type Theme } from "../robot/BallPushDemo";
import { config as C } from "../robot/simulation";

export const CLEAR = 400; // px each side of center kept free of robots on wide screens
const MIN_MARGIN = 120; // px: with narrower side margins, robots roam everywhere
const SPEED = [10, 18]; // px/s
const SIZE = 0.7; // of the arcade robot
const ALPHA = { margins: 0.16, everywhere: 0.08 };

export type Bot = { x: number; y: number; v: number; dir: number; turn: number; phase: number };

export const clearOf = (w: number) => (w / 2 - CLEAR >= MIN_MARGIN ? CLEAR : 0);

// Move every robot by dt seconds (t: seconds since start): heading wanders slowly, wrap at the screen edges, bounce
// off the text column.
export function step(bots: Bot[], dt: number, t: number, w: number, h: number) {
  const clear = clearOf(w);
  for (const b of bots) {
    b.dir += Math.sin(t * 0.4 + b.phase) * b.turn * dt;
    b.x = (b.x + b.v * Math.cos(b.dir) * dt + w) % w;
    b.y = (b.y + b.v * Math.sin(b.dir) * dt + h) % h;
    if (clear && Math.abs(b.x - w / 2) < clear && (b.x - w / 2) * Math.cos(b.dir) < 0) b.dir = Math.PI - b.dir;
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
    let w = 0, h = 0, raf = 0, last = 0, t0 = 0;
    let theme: Theme;
    let bots: Bot[] = [];

    const layout = () => {
      theme = readTheme(document.documentElement);
      const dpr = window.devicePixelRatio || 1;
      w = window.innerWidth;
      h = window.innerHeight;
      cv.width = w * dpr;
      cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rand = rng(7);
      const clear = clearOf(w);
      const side = w / 2 - clear; // each margin, or half the screen on phones
      const n = Math.min(4, Math.max(2, Math.round((2 * side * h) / 150000)));
      bots = Array.from({ length: n }, () => {
        const off = clear + rand() * side;
        return {
          x: w / 2 + (rand() < 0.5 ? -off : off), y: rand() * h,
          v: SPEED[0] + rand() * (SPEED[1] - SPEED[0]), dir: rand() * Math.PI * 2,
          turn: 0.3 + rand() * 0.5, phase: rand() * 10,
        };
      });
    };

    const frame = (now: number) => {
      if (!t0) t0 = now;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      step(bots, dt, (now - t0) / 1000, w, h);
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = clearOf(w) ? ALPHA.margins : ALPHA.everywhere;
      for (const b of bots) {
        ctx.save();
        ctx.scale(SIZE, SIZE);
        const vx = b.v * Math.cos(b.dir) * lean, vy = b.v * Math.sin(b.dir) * lean;
        drawRobot(ctx, b.x / SIZE, b.y / SIZE, vx, vy, now + b.phase * 1000, theme, null);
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
    window.addEventListener("resize", reset);
    dark.addEventListener("change", reset);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", reset);
      dark.removeEventListener("change", reset);
    };
  }, []);

  return <canvas ref={ref} className="robot-backdrop" aria-hidden="true" />;
}
