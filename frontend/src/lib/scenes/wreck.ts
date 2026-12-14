/**
 * Dec 26 — "wreck": the first New Year's stage (see NEW_YEAR_STAGES in
 * ../holidays.ts). Christmas is still standing, exactly as Christmas Day left
 * it; a karate hero (./hero.ts, an original character) drops in and takes it
 * apart — roundhouse to the snowman, roundhouse to the tree, a chop through
 * the presents, a jump kick through the lights — nods, walks off, and a small
 * card says "Get ready for Glamis!". Then the New Year's sparkle takes over,
 * with the wreckage lying faintly on the ground.
 *
 * Runs once each time the scene starts (~12 s), all driven by `t`. Debris
 * uses a tiny physics step: velocity, spin, gravity, bounce, friction.
 */

import { BULB_COLORS, XMAS_GOLD, XMAS_RED } from "./christmas-cast";
import { POSES, type Pose, drawHero, mixPose } from "./hero";
import { type Scene, ease, rand, softLayer, starPath, vignette } from "./kit";
import { drawSnowman } from "./snowman";
import { drawLightString, drawPresent, drawTree } from "./xmas-lit";
import { drawWinterMoon } from "./xmas-sky";

/** Same fade levels as Christmas Day. */
const SOFT = { bank: 0.3, lights: 0.8, ground: 0.85, moon: 0.55 };
/** How faint the wreckage lies under the sparkle. */
const WRECK_REST = 0.32;

/** Beats of the gag, seconds since the scene started. */
const T = {
  drop: 1.0,
  land: 1.45,
  kick1: 2.72,
  kick2: 3.78,
  chop: 4.55,
  jump: 5.5,
  land2: 6.0,
  walk: 7.0,
  gone: 8.2,
  cardIn: 8.3,
  cardOut: 11.4,
  cardEnd: 11.9,
  sparkle: 8.0,
} as const;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Eased 0..1 progress of t through [a, b]. */
const seg = (t: number, a: number, b: number) => ease(clamp01((t - a) / (b - a)));
const lin = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

interface Bit {
  kind: "ornament" | "bulb" | "present" | "bow" | "dust";
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  /** Half height, for resting on the ground. */
  r: number;
  color: string;
  color2: string;
  gw: number;
  gh: number;
  born: number;
}

interface Layout {
  base: number;
  treeH: number;
  treeX: number;
  manH: number;
  manX: number;
  heroH: number;
  gifts: Array<[number, number, number, string, string]>;
}

function layoutFor(w: number, h: number): Layout {
  const base = h - 9;
  const treeH = Math.max(84, Math.min(120, h * 0.15));
  const treeX = Math.max(44, w * 0.14);
  const manH = Math.max(58, Math.min(80, h * 0.1));
  const manX = w * 0.42;
  const pw = Math.max(16, treeH * 0.2);
  return {
    base,
    treeH,
    treeX,
    manH,
    manX,
    heroH: Math.max(78, Math.min(112, h * 0.13)),
    gifts: [
      [treeX + treeH * 0.3, pw, pw * 0.8, XMAS_RED, XMAS_GOLD],
      [treeX + treeH * 0.5, pw * 0.8, pw * 1.05, "#2563eb", "#f8fafc"],
      [treeX - treeH * 0.24, pw * 0.9, pw * 0.7, "#f472b6", "#fef3c7"],
      [manX + manH * 0.42, pw * 0.85, pw * 0.75, "#16a34a", XMAS_RED],
    ],
  };
}

interface HeroState {
  x: number;
  air: number;
  dir: 1 | -1;
  pose: Pose;
  whoosh: number;
  squash: number;
}

/** Where the hero is and what he's doing at time t. Null = off stage. */
function heroAt(t: number, L: Layout, w: number): HeroState | null {
  const P = POSES;
  const u = L.heroH;
  const home = (L.treeX + L.manX) / 2 + 6;
  const kx1 = L.manX - u * 0.46;
  const kx2 = L.treeX + u * 0.44;
  const run = (k: number) => mixPose(P.runA, P.runB, 0.5 + 0.5 * Math.sin(k * Math.PI * 4));
  const st = (x: number, dir: 1 | -1, pose: Pose, extra: Partial<HeroState> = {}): HeroState => ({
    x,
    air: 0,
    dir,
    pose,
    whoosh: 0,
    squash: 0,
    ...extra,
  });

  if (t < T.drop || t > T.gone) return null;
  // 1. Drop in from the top.
  if (t < T.land) {
    const k = lin(t, T.drop, T.land);
    return st(home, 1, mixPose(P.tuck, P.crouch, k), { air: (L.base + u) * (1 - k * k) });
  }
  // Land in a crouch, rise to guard.
  if (t < 1.9) return st(home, 1, P.crouch, { squash: 1 - lin(t, T.land, T.land + 0.22) });
  if (t < 2.15) return st(home, 1, mixPose(P.crouch, P.guard, seg(t, 1.9, 2.15)));
  // 2. Roundhouse #1: the snowman.
  if (t < 2.45) {
    const k = seg(t, 2.15, 2.45);
    return st(home + (kx1 - home) * k, 1, run(k));
  }
  if (t < 2.6) return st(kx1, 1, mixPose(P.guard, P.chamber, seg(t, 2.45, 2.6)));
  if (t < 2.75) {
    const k = seg(t, 2.6, 2.75);
    return st(kx1, 1, mixPose(P.chamber, P.roundhouse, k), { whoosh: k });
  }
  if (t < 2.95) return st(kx1, 1, P.roundhouse, { whoosh: 1 - lin(t, 2.75, 2.95) });
  if (t < 3.2) return st(kx1, 1, mixPose(P.roundhouse, P.guard, seg(t, 2.95, 3.2)));
  // 3. Roundhouse #2: the tree.
  if (t < 3.55) {
    const k = seg(t, 3.2, 3.55);
    return st(kx1 + (kx2 - kx1) * k, -1, run(k));
  }
  if (t < 3.68) return st(kx2, -1, mixPose(P.guard, P.chamber, seg(t, 3.55, 3.68)));
  if (t < 3.82) {
    const k = seg(t, 3.68, 3.82);
    return st(kx2, -1, mixPose(P.chamber, P.roundhouse, k), { whoosh: k });
  }
  if (t < 4.0) return st(kx2, -1, P.roundhouse, { whoosh: 1 - lin(t, 3.82, 4.0) });
  if (t < 4.2) return st(kx2, -1, mixPose(P.roundhouse, P.guard, seg(t, 4.0, 4.2)));
  // 4. The chop through the presents.
  if (t < 4.45) return st(kx2, 1, mixPose(P.guard, P.chopUp, seg(t, 4.2, 4.45)));
  if (t < 4.58) return st(kx2, 1, mixPose(P.chopUp, P.chopDown, seg(t, 4.45, 4.58)), { squash: 0.3 });
  if (t < 4.8) return st(kx2, 1, P.chopDown);
  if (t < 5.0) return st(kx2, 1, mixPose(P.chopDown, P.guard, seg(t, 4.8, 5.0)));
  // 5. Jump kick through the lights (top left).
  const jx = Math.max(u * 0.5, w * 0.2);
  const apex = L.base - 70;
  if (t < 5.15) return st(kx2, 1, mixPose(P.guard, P.crouch, seg(t, 5.0, 5.15)));
  if (t < T.jump + 0.12) {
    const k = lin(t, 5.15, T.jump);
    const up = 1 - (1 - k) * (1 - k);
    const pose =
      t < 5.35 ? mixPose(P.crouch, P.tuck, seg(t, 5.15, 5.35)) : mixPose(P.tuck, P.jumpKick, seg(t, 5.35, T.jump));
    return st(kx2 + (jx - kx2) * up, 1, pose, { air: apex * up, whoosh: seg(t, 5.38, T.jump) });
  }
  if (t < T.land2) {
    const k = lin(t, T.jump + 0.12, T.land2);
    const pose = mixPose(P.jumpKick, P.tuck, seg(t, T.jump + 0.12, 5.8));
    return st(jx + (home - jx) * k, 1, pose, { air: apex * (1 - k * k), whoosh: 1 - k * 3 });
  }
  // 6. Land, turn to the wreck, a small nod, walk off.
  if (t < 6.3) return st(home, 1, mixPose(P.crouch, P.stand, seg(t, T.land2, 6.3)), { squash: 1 - lin(t, T.land2, 6.2) });
  if (t < 6.45) return st(home, -1, P.stand);
  if (t < 6.95) return st(home, -1, mixPose(P.stand, P.nod, Math.sin(lin(t, 6.45, 6.95) * Math.PI)));
  if (t < T.walk) return st(home, 1, P.stand);
  const k = lin(t, T.walk, T.gone);
  const step = mixPose(P.walkA, P.walkB, 0.5 + 0.5 * Math.sin((t - T.walk) * Math.PI * 3.2));
  return st(home + (w + u - home) * k, 1, step);
}

/** A small fluffy bow, centred on the origin. */
function drawBow(c: CanvasRenderingContext2D, s: number, color: string) {
  c.fillStyle = color;
  for (const side of [-1, 1]) {
    c.beginPath();
    c.ellipse(side * s * 0.45, 0, s * 0.5, s * 0.32, side * 0.5, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = "rgba(255,255,255,0.45)";
  c.beginPath();
  c.arc(-s * 0.15, -s * 0.12, s * 0.16, 0, Math.PI * 2);
  c.fill();
}

function drawBall(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.3, color);
  g.addColorStop(1, color);
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

/** The card at the end. */
function drawGlamisCard(ctx: CanvasRenderingContext2D, w: number, h: number, a: number) {
  if (a <= 0) return;
  const cw = Math.min(300, w - 48);
  const ch = 84;
  const x = (w - cw) / 2;
  const y = Math.round(h * 0.2) + (1 - a) * 8;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = "#18171c";
  ctx.beginPath();
  ctx.roundRect(x, y, cw, ch, 14);
  ctx.fill();
  ctx.shadowColor = "transparent";
  // Crisp edge.
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, cw - 1, ch - 1, 14);
  ctx.stroke();
  // Pink rule.
  ctx.fillStyle = "#ec4899";
  ctx.fillRect(x + 18, y + 16, 28, 3);
  // Words.
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 20px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("Get ready for Glamis!", x + 18, y + 46);
  // A tiny dune line with an orange whip flag.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, cw, ch, 14);
  ctx.clip();
  const dy = y + ch - 12;
  ctx.fillStyle = "rgba(251, 191, 36, 0.22)";
  ctx.beginPath();
  ctx.moveTo(x, y + ch);
  ctx.lineTo(x, dy + 4);
  ctx.quadraticCurveTo(x + cw * 0.25, dy - 7, x + cw * 0.5, dy + 2);
  ctx.quadraticCurveTo(x + cw * 0.72, dy + 9, x + cw * 0.86, dy - 3);
  ctx.quadraticCurveTo(x + cw * 0.94, dy - 6, x + cw, dy);
  ctx.lineTo(x + cw, y + ch);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const fx = x + cw * 0.86;
  const fy = dy - 3;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.quadraticCurveTo(fx + 1.5, fy - 16, fx + 1, fy - 30);
  ctx.stroke();
  const flap = Math.sin(performance.now() / 160) * 1.5;
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.moveTo(fx + 1, fy - 30);
  ctx.lineTo(fx + 14, fy - 26 + flap);
  ctx.lineTo(fx + 1, fy - 21);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * The wreck scene. `after` builds the New Year's sparkle that runs once the
 * gag is over (passed in by ./newyear.ts, which routes the stages).
 */
export function createWreckScene(ctx: CanvasRenderingContext2D, after: () => Scene): Scene {
  let sparkle: Scene | null = null;
  const bits: Bit[] = [];
  const fired = { kick1: false, kick2: false, chop: false, jump: false, land: false, land2: false };
  const bumps = Array.from({ length: 9 }, () => rand(0, Math.PI));

  // The figures' own state after they're hit.
  const man = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, live: false };
  const tree = { ang: 0, va: 0 };
  const lights = { l: 0, lv: 0, r: 0, rv: 0, snapL: Infinity, snapR: Infinity };
  /** Presents still standing (index into layout gifts). */
  const standing = [true, true, true, true];
  /** Impact flashes: x, y, born. */
  const flashes: Array<[number, number, number]> = [];

  function puff(x: number, y: number, n: number, t: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i / (n - 1)) * Math.PI;
      bits.push({
        kind: "dust",
        x,
        y,
        vx: Math.cos(a) * rand(60, 140),
        vy: Math.sin(a) * rand(10, 50),
        rot: 0,
        vr: 0,
        r: rand(5, 9),
        color: "",
        color2: "",
        gw: 0,
        gh: 0,
        born: t,
      });
    }
  }

  function fire(t: number, L: Layout, w: number) {
    const g = L.base;
    if (!fired.land && t >= T.land) {
      fired.land = true;
      puff((L.treeX + L.manX) / 2 + 6, g, 7, t);
    }
    if (!fired.kick1 && t >= T.kick1) {
      fired.kick1 = true;
      Object.assign(man, { x: L.manX, y: g - L.manH / 2, vx: 620, vy: -560, rot: 0, vr: 11, live: true });
      flashes.push([L.manX - L.manH * 0.15, g - L.manH * 0.55, t]);
    }
    if (!fired.kick2 && t >= T.kick2) {
      fired.kick2 = true;
      tree.va = -2.2;
      flashes.push([L.treeX + 6, g - L.treeH * 0.45, t]);
      for (let i = 0; i < 12; i++) {
        const k = rand(0.15, 0.85);
        bits.push({
          kind: "ornament",
          x: L.treeX + rand(-L.treeH * 0.25, L.treeH * 0.25) * (1 - k),
          y: g - L.treeH * k,
          vx: rand(-320, 120),
          vy: rand(-520, -160),
          rot: 0,
          vr: 0,
          r: rand(2.6, 3.8),
          color: BULB_COLORS[i % BULB_COLORS.length] ?? XMAS_GOLD,
          color2: "",
          gw: 0,
          gh: 0,
          born: t,
        });
      }
    }
    if (!fired.chop && t >= T.chop) {
      fired.chop = true;
      const cx = L.treeX + L.heroH * 0.44 + L.heroH * 0.3;
      flashes.push([cx, g - 12, t]);
      puff(cx, g, 6, t);
      L.gifts.forEach(([gx, gw, gh, paper, ribbon], i) => {
        standing[i] = false;
        const side = gx < cx ? -1 : 1;
        const near = Math.max(0.4, 1 - Math.abs(gx - cx) / (w * 0.6));
        bits.push({
          kind: "present",
          x: gx,
          y: g + 2 - gh / 2,
          vx: side * rand(120, 260) * near,
          vy: -rand(420, 620) * near,
          rot: 0,
          vr: side * rand(5, 10),
          r: gh / 2,
          color: paper,
          color2: ribbon,
          gw,
          gh,
          born: t,
        });
        bits.push({
          kind: "bow",
          x: gx,
          y: g + 2 - gh - 3,
          vx: rand(-90, 90),
          vy: -rand(600, 780) * near,
          rot: 0,
          vr: rand(-14, 14),
          r: gw * 0.22,
          color: ribbon,
          color2: "",
          gw,
          gh,
          born: t,
        });
      });
    }
    if (!fired.jump && t >= T.jump) {
      fired.jump = true;
      lights.snapL = t;
      lights.snapR = t + 0.18;
      flashes.push([w * 0.2 + L.heroH * 0.4, 30, t]);
      for (let i = 0; i < 8; i++) {
        bits.push({
          kind: "bulb",
          x: i < 4 ? rand(w * 0.1, w * 0.3) : rand(w * 0.7, w * 0.9),
          y: rand(16, 34),
          vx: rand(-80, 80),
          vy: rand(-160, 0),
          rot: 0,
          vr: 0,
          r: 2.4,
          color: BULB_COLORS[i % BULB_COLORS.length] ?? XMAS_GOLD,
          color2: "",
          gw: 0,
          gh: 0,
          born: t,
        });
      }
    }
    if (!fired.land2 && t >= T.land2) {
      fired.land2 = true;
      puff((L.treeX + L.manX) / 2 + 6, g, 7, t);
    }
  }

  function step(dt: number, t: number, L: Layout, w: number, h: number) {
    const G = h * 1.9;
    const g = L.base;
    // Debris.
    for (const b of bits) {
      if (b.kind === "dust") {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= Math.exp(-4 * dt);
        b.vy *= Math.exp(-4 * dt);
        continue;
      }
      b.vy += G * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vr * dt;
      if (b.y + b.r > g + 1) {
        b.y = g + 1 - b.r;
        if (b.vy > 60) {
          b.vy = -b.vy * 0.38;
          b.vr *= 0.6;
          b.vx *= 0.75;
        } else {
          b.vy = 0;
          b.vx *= Math.exp(-7 * dt);
          b.vr = 0;
          // Boxes settle flat.
          if (b.kind === "present") {
            const q = Math.round(b.rot / (Math.PI / 2)) * (Math.PI / 2);
            b.rot += (q - b.rot) * Math.min(1, dt * 10);
          }
        }
      }
      // Walls: bounce gently off the sides so the mess stays on screen.
      if (b.x < 4 && b.vx < 0) b.vx = -b.vx * 0.4;
      if (b.x > w - 4 && b.vx > 0) b.vx = -b.vx * 0.4;
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      if (b && b.kind === "dust" && t - b.born > 0.7) bits.splice(i, 1);
    }
    // The snowman sails off the right edge.
    if (man.live) {
      man.vy += G * 0.55 * dt;
      man.x += man.vx * dt;
      man.y += man.vy * dt;
      man.rot += man.vr * dt;
      if (man.x > w + L.manH * 2 || man.y > h + L.manH) man.live = false;
    }
    // The tree goes over to the left and slumps against the edge of the
    // screen, with a bounce.
    if (fired.kick2) {
      const rest = -Math.min(0.62, Math.asin(Math.min(1, (L.treeX - 6) / L.treeH)));
      tree.va += -5 * Math.sin(Math.abs(tree.ang) + 0.2) * dt;
      tree.ang += tree.va * dt;
      if (tree.ang < rest) {
        tree.ang = rest;
        tree.va = Math.abs(tree.va) > 0.6 ? -tree.va * 0.3 : 0;
      }
    }
    // The light strings swing down from their outer ends.
    const swing = (ang: number, v: number, target: number) => {
      const acc = -14 * Math.sin(ang - target) - 2.2 * v;
      const nv = v + acc * dt;
      return [ang + nv * dt, nv] as const;
    };
    if (t >= lights.snapL) [lights.l, lights.lv] = swing(lights.l, lights.lv, 1.42);
    if (t >= lights.snapR) [lights.r, lights.rv] = swing(lights.r, lights.rv, -1.42);
  }

  function drawFigures(c: CanvasRenderingContext2D, t: number, L: Layout) {
    const g = L.base;
    // Tree: standing, or toppling about its base.
    c.save();
    c.translate(L.treeX, g);
    c.rotate(tree.ang);
    drawTree(c, 0, 0, L.treeH, fired.kick2 ? 0 : t, { trimmed: true, lit: !fired.kick2 });
    c.restore();
    // Snowman: standing, or in flight.
    if (!fired.kick1) drawSnowman(c, L.manX, g + 2, L.manH, t, -1);
    else if (man.live) {
      c.save();
      c.translate(man.x, man.y);
      c.rotate(man.rot);
      drawSnowman(c, 0, L.manH / 2, L.manH, 0, -1);
      c.restore();
    }
    // Presents still standing.
    L.gifts.forEach(([gx, gw, gh, paper, ribbon], i) => {
      if (standing[i]) drawPresent(c, gx, g + 2, gw, gh, paper, ribbon, t);
    });
    // Debris.
    for (const b of bits) {
      if (b.kind === "present") {
        c.save();
        c.translate(b.x, b.y);
        c.rotate(b.rot);
        // Clip away the bow (it popped off on its own).
        c.beginPath();
        c.rect(-b.gw, -b.gh / 2 - b.gh * 0.12, b.gw * 2, b.gh * 2);
        c.clip();
        drawPresent(c, 0, b.gh / 2, b.gw, b.gh, b.color, b.color2, 0, 1);
        c.restore();
      } else if (b.kind === "bow") {
        c.save();
        c.translate(b.x, b.y);
        c.rotate(b.rot);
        drawBow(c, b.gw * 0.42, b.color);
        c.restore();
      } else if (b.kind === "ornament" || b.kind === "bulb") {
        drawBall(c, b.x, b.y, b.r, b.color);
      }
    }
  }

  function drawDust(t: number) {
    for (const b of bits) {
      if (b.kind !== "dust") continue;
      const k = (t - b.born) / 0.7;
      ctx.fillStyle = `rgba(226, 232, 240, ${0.35 * (1 - k)})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y - b.r * 0.5, b.r * (1 + k * 1.6), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawLights(c: CanvasRenderingContext2D, w: number, t: number) {
    if (!fired.jump) {
      drawLightString(c, w, t);
      return;
    }
    for (const [ang, px, x0, x1] of [
      [lights.l, 0, 0, w * 0.36],
      [lights.r, w, w * 0.64, w],
    ] as const) {
      c.save();
      c.translate(px, 4);
      c.rotate(ang);
      c.translate(-px, -4);
      c.beginPath();
      c.rect(x0, -20, x1 - x0, 90);
      c.clip();
      drawLightString(c, w, t);
      c.restore();
    }
  }

  function drawFlashes(t: number) {
    for (const [x, y, born] of flashes) {
      const k = (t - born) / 0.16;
      if (k < 0 || k > 1) continue;
      ctx.save();
      ctx.globalAlpha = 0.85 * (1 - k);
      ctx.fillStyle = "#fffbeb";
      starPath(ctx, x, y, 14 + k * 10, k, 0.35);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawBank(w: number, h: number, a: number) {
    const top = h - 16;
    ctx.save();
    ctx.globalAlpha = SOFT.bank * a;
    ctx.fillStyle = "#f1f5f9";
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, top + 3);
    const n = bumps.length;
    for (let i = 0; i < n; i++) {
      const x0 = (w * i) / n;
      const x1 = (w * (i + 1)) / n;
      ctx.quadraticCurveTo((x0 + x1) / 2, top - 4 - Math.sin(bumps[i] ?? 0) * 3, x1, top + 3);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  return {
    frame(dt, t, w, h) {
      const L = layoutFor(w, h);
      fire(t, L, w);
      // Small fixed steps keep the physics the same at any frame rate.
      let left = Math.min(dt, 0.1);
      while (left > 1e-6) {
        const s = Math.min(left, 1 / 60);
        step(s, t, L, w, h);
        left -= s;
      }

      // Christmas fades back as the New Year comes in.
      const xmas = 1 - seg(t, T.sparkle, T.sparkle + 1.2);
      const wreck = SOFT.ground * (WRECK_REST + (1 - WRECK_REST) * xmas);

      if (xmas > 0) {
        const moonR = Math.max(15, Math.min(24, w * 0.045));
        const moonX = w - moonR - 30;
        const moonY = moonR + 30;
        softLayer(ctx, SOFT.moon * xmas, moonX - moonR * 3, moonY - moonR * 3, moonR * 6, moonR * 6, (c) =>
          drawWinterMoon(c, moonX, moonY, moonR, 1),
        );
      }
      drawBank(w, h, Math.max(0.4, xmas));
      if (xmas > 0) softLayer(ctx, SOFT.lights * xmas, 0, 0, w, Math.min(h, 200), (c) => drawLights(c, w, t));
      softLayer(ctx, wreck, 0, 0, w, h, (c) => drawFigures(c, t, L));
      drawDust(t);

      const hero = heroAt(t, L, w);
      if (hero) {
        drawHero(ctx, hero.x, L.heroH, hero.dir, hero.pose, t, {
          ground: L.base,
          air: hero.air,
          whoosh: Math.max(0, hero.whoosh),
          squash: Math.max(0, hero.squash),
        });
      }
      drawFlashes(t);

      // Warm light from the strings until they come down.
      const lit = fired.jump ? 1 - lin(t, T.jump, T.jump + 0.6) : 1;
      if (lit > 0) vignette(ctx, w, h, "251, 191, 36", (0.035 + 0.012 * Math.sin(t * 1.3)) * lit);

      if (t >= T.sparkle) {
        sparkle ??= after();
        sparkle.frame(dt, t - T.sparkle, w, h);
      }

      const card =
        t < T.cardOut ? seg(t, T.cardIn, T.cardIn + 0.4) : 1 - seg(t, T.cardOut, T.cardEnd);
      drawGlamisCard(ctx, w, h, card);
    },
  };
}
