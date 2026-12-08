// A few faint robots circling over the page, drawn and animated by the arcade's own robot (antenna leans against
// motion, eyes look where it goes, blinks). Each keeps to its own horizontal strip of the page, so they stay spread
// from top to bottom. On wide screens they alternate between the side margins and bounce off the text column; on phones
// there are no margins, so they use the full width, fainter. Each robot is its own small canvas placed in page
// coordinates, so scrolling moves it natively with the page. Still when the reader prefers reduced motion.
import { useEffect, useRef } from "react";
import { drawRobot, readTheme } from "../robot/BallPushDemo";
import { config as C } from "../robot/simulation";

export const CLEAR = 400; // px each side of center kept free of robots on wide screens
const MIN_MARGIN = 120; // px: with narrower side margins, robots roam everywhere
const SPEED = [10, 18]; // px/s
const SIZE = 0.8; // of the arcade robot
const ALPHA = { margins: 0.5, everywhere: 0.3 };
const PAD = 24; // px kept from screen edges and strip edges
const NAV = 64; // px: the sticky header covers the top of the page
const BOX = 56; // px: each robot's canvas
const STRIP = 300; // px of page per robot
const FADE = 0.6; // s to fade a robot out or in
const SLACK = 4; // px past its area before a robot counts as outside it

// side: -1 left margin, 1 right margin (ignored on phones); top/bottom: the robot's strip of the page; a: opacity 0-1
export type Bot = {
  x: number; y: number; v: number; dir: number; turn: number; phase: number;
  side: number; top: number; bottom: number; a: number;
};

export const clearOf = (w: number) => (w / 2 - CLEAR >= MIN_MARGIN ? CLEAR : 0);

// The x range a robot may use on a page w wide: its margin on wide screens, the full width on phones
export function area(b: Bot, w: number) {
  const clear = clearOf(w);
  if (!clear) return [PAD, w - PAD];
  return b.side < 0 ? [PAD, w / 2 - clear] : [w / 2 + clear, w - PAD];
}

// Move every robot by dt seconds (t: seconds since start): it curls left and right in turn and bounces off the edges
// of its area and strip. A robot left outside its area by a resize turns back, fades out, and fades in again inside it.
export function step(bots: Bot[], dt: number, t: number, w: number) {
  for (const b of bots) {
    b.dir += Math.sin(t * 0.4 + b.phase) * b.turn * dt;
    b.x += b.v * Math.cos(b.dir) * dt;
    b.y += b.v * Math.sin(b.dir) * dt;
    const [lo, hi] = area(b, w);
    if ((b.x < lo && Math.cos(b.dir) < 0) || (b.x > hi && Math.cos(b.dir) > 0)) b.dir = Math.PI - b.dir;
    if ((b.y < b.top && Math.sin(b.dir) < 0) || (b.y > b.bottom && Math.sin(b.dir) > 0)) b.dir = -b.dir;
    const lost = b.x < lo - SLACK || b.x > hi + SLACK;
    b.a = Math.min(1, Math.max(0, b.a + (lost ? -dt : dt) / FADE));
    if (lost && b.a === 0) {
      b.x = lo + Math.random() * (hi - lo);
      b.y = b.top + Math.random() * (b.bottom - b.top);
    }
  }
}

// Top and bottom of strip i of n on a page h tall
const strip = (i: number, n: number, h: number) => {
  const s = (h - NAV) / n;
  return [NAV + i * s + PAD, NAV + (i + 1) * s - PAD];
};

// The page changed size from w0 x h0 to w1 x h1. Robots keep their distance from the centered text, and their strips
// stretch with the page, so nothing jumps; step() fades out any robot this leaves outside its area.
export function resize(bots: Bot[], w0: number, h0: number, w1: number, h1: number) {
  bots.forEach((b, i) => {
    b.x += (w1 - w0) / 2;
    const [top, bottom] = strip(i, bots.length, h1);
    b.y = top + ((b.y - b.top) / (b.bottom - b.top)) * (bottom - top);
    b.top = top;
    b.bottom = bottom;
  });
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
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = ref.current!;
    const dark = matchMedia("(prefers-color-scheme: dark)");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lean = C.MAX_ROBOT_SPEED / SPEED[1]; // full antenna lean at top speed
    const dpr = window.devicePixelRatio || 1;
    let w = 0, h = 0, raf = 0, last = 0, t0 = 0;
    let theme = readTheme(document.documentElement);
    let bots: (Bot & { ctx: CanvasRenderingContext2D })[] = [];

    // Place the robots once, from the page's first size
    const layout = () => {
      const rand = rng(7);
      const n = Math.min(6, Math.max(2, Math.round((h - NAV) / STRIP)));
      bots = Array.from({ length: n }, (_, i) => {
        const [top, bottom] = strip(i, n, h);
        const cv = document.createElement("canvas");
        cv.width = cv.height = BOX * dpr;
        cv.style.width = cv.style.height = `${BOX}px`;
        box.append(cv);
        const b = {
          x: 0, y: top + rand() * (bottom - top), v: SPEED[0] + rand() * (SPEED[1] - SPEED[0]),
          dir: rand() * Math.PI * 2, turn: 0.5 + rand() * 0.6, phase: rand() * 10,
          side: i % 2 ? 1 : -1, top, bottom, a: still ? 1 : 0, ctx: cv.getContext("2d")!, // fade in on arrival
        };
        const [lo, hi] = area(b, w);
        b.x = lo + rand() * (hi - lo);
        return b;
      });
    };

    const draw = (now: number) => {
      const alpha = clearOf(w) ? ALPHA.margins : ALPHA.everywhere;
      for (const b of bots) {
        const c = b.ctx;
        c.canvas.style.transform = `translate(${b.x - BOX / 2}px, ${b.y - BOX / 2}px)`;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, BOX, BOX);
        c.globalAlpha = alpha * b.a;
        c.translate(BOX / 2, BOX / 2);
        c.scale(SIZE, SIZE);
        const vx = b.v * Math.cos(b.dir) * lean, vy = b.v * Math.sin(b.dir) * lean;
        drawRobot(c, 0, 0, vx, vy, now + b.phase * 1000, theme, null);
      }
    };

    const frame = (now: number) => {
      if (!t0) t0 = now;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      step(bots, dt, (now - t0) / 1000, w);
      draw(now);
      raf = requestAnimationFrame(frame);
    };

    const fit = () => {
      const nw = box.clientWidth, nh = box.clientHeight;
      if (!w) {
        w = nw;
        h = nh;
        layout();
      } else if (nw !== w || nh !== h) {
        resize(bots, w, h, nw, nh);
        w = nw;
        h = nh;
        if (still) {
          // no animation to fade them back in: move them straight into their areas
          for (const b of bots) {
            const [lo, hi] = area(b, w);
            b.x = Math.min(hi, Math.max(lo, b.x));
          }
        }
      }
      if (still) draw(performance.now());
    };
    const onTheme = () => {
      theme = readTheme(document.documentElement);
      if (still) draw(performance.now());
    };

    const size = new ResizeObserver(fit);
    size.observe(box);
    dark.addEventListener("change", onTheme);
    fit();
    if (!still) frame(performance.now());
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      dark.removeEventListener("change", onTheme);
      box.replaceChildren();
    };
  }, []);

  return <div ref={ref} className="robot-backdrop" aria-hidden="true" />;
}
