// Faint robots drifting in the side margins, behind the page. Each is the favicon's head in outline; they bounce off
// the text column so nothing passes behind the writing. Still when the reader prefers reduced motion.
import { useEffect, useRef } from "react";

const HEAD = "M10.5 10.5h11a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4h-11a4 4 0 0 1-4-4v-7a4 4 0 0 1 4-4zM16 6.5v4";
const EYES = "M11 15.5h3.2v4.4H11zM17.8 15.5h3.2v4.4h-3.2z";
export const CLEAR = 400; // px each side of center kept free of robots
export const SPEED = [8, 18]; // px/s

export type Bot = { x: number; y: number; vx: number; vy: number; a: number; s: number };

// Move every robot by dt seconds: wrap at the screen edges (leaving one margin enters the other), bounce off the text column.
export function step(bots: Bot[], dt: number, w: number, h: number) {
  for (const b of bots) {
    b.x += b.vx * dt;
    b.y = (b.y + b.vy * dt + h) % h;
    if (b.x < 0) b.x += w;
    if (b.x > w) b.x -= w;
    const inward = (b.x - w / 2) * b.vx < 0;
    if (Math.abs(b.x - w / 2) < CLEAR && inward) b.vx = -b.vx;
  }
}

// mulberry32: same layout on every visit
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
    const head = new Path2D(HEAD);
    const eyes = new Path2D(EYES);
    const dark = matchMedia("(prefers-color-scheme: dark)");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, last = 0;
    let ink = "", accent = "";
    let bots: Bot[] = [];

    const layout = () => {
      const css = getComputedStyle(document.documentElement);
      ink = css.getPropertyValue("--muted").trim();
      accent = css.getPropertyValue("--accent").trim();
      const dpr = window.devicePixelRatio || 1;
      w = window.innerWidth;
      h = window.innerHeight;
      cv.width = w * dpr;
      cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rand = rng(7);
      const side = Math.max(0, w / 2 - CLEAR); // width of each margin
      bots = Array.from({ length: Math.round((2 * side * h) / 45000) }, () => {
        const off = CLEAR + rand() * side;
        const v = SPEED[0] + rand() * (SPEED[1] - SPEED[0]);
        const dir = rand() * Math.PI * 2;
        return {
          x: w / 2 + (rand() < 0.5 ? -off : off), y: rand() * h,
          vx: v * Math.cos(dir), vy: v * Math.sin(dir),
          a: (rand() - 0.5) * 0.6, s: 0.6 + rand() * 0.4,
        };
      });
    };

    const draw = (b: Bot) => {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.a);
      ctx.scale(b.s, b.s);
      ctx.translate(-16, -16);
      ctx.globalAlpha = 0.14;
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = ink;
      ctx.stroke(head);
      ctx.fillStyle = ink;
      ctx.fill(eyes);
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(16, 5, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const frame = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      ctx.clearRect(0, 0, w, h);
      step(bots, dt, w, h);
      bots.forEach(draw);
      if (!still) raf = requestAnimationFrame(frame);
    };

    const reset = () => {
      cancelAnimationFrame(raf);
      last = 0;
      layout();
      frame(0);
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
