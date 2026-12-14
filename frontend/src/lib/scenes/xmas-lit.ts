/**
 * Christmas tree, presents and the string of lights, redone (Dec 2026) in
 * the lit style of ./snowman.ts: no ink outlines — volume comes from light
 * (upper left), cool shadow (lower right), specular glints and soft contact
 * shadows on the snow — and each piece has a little life to it.
 *
 * Drop-in replacements for the functions of the same name in
 * ./christmas-cast.ts: same parameters, same anchors, same sizes, so the
 * scene layout in ./christmas.ts doesn't move. `drawPresent` takes two extra
 * optional arguments (`t`, `seed`); passing `t` lets a present now and then
 * wiggle and hop as if something inside is trying to get out.
 */

import { starPath } from "./kit";
import { BULB_COLORS, type TreeLook } from "./christmas-cast";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Lighten (k > 0) or darken (k < 0) a #rrggbb colour. */
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k)),
  );
  return `rgb(${ch[0]}, ${ch[1]}, ${ch[2]})`;
}

/** Soft oval shadow on the snow. */
function contactShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  a = 0.45,
) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, `rgba(15, 25, 50, ${a})`);
  g.addColorStop(1, "rgba(15, 25, 50, 0)");
  ctx.fillStyle = g;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.restore();
  ctx.fill();
}

/** Glossy sphere: lit upper-left, dark lower-right, a sharp glint. */
function glossBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  col: string,
) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r * 1.05);
  g.addColorStop(0, shade(col, 0.55));
  g.addColorStop(0.45, col);
  g.addColorStop(1, shade(col, -0.6));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // Window reflection and a bounce of light on the lower edge.
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.ellipse(x - r * 0.38, y - r * 0.42, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = Math.max(0.5, r * 0.12);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.78, 0.35 * Math.PI, 0.75 * Math.PI);
  ctx.stroke();
}

// --- tree ------------------------------------------------------------------

/**
 * Christmas tree, anchored at the base of the trunk. `h` is the full height
 * including the star. Three tiers of layered boughs, each lit from the left
 * and shadowed under the tier above, with snow resting on the bough tips.
 * The whole tree sways a touch more toward the top.
 */
export function drawTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  ground: number,
  h: number,
  t: number,
  look: TreeLook,
) {
  const u = h / 100;
  const sway = Math.sin(t * 0.9) * 0.012;
  // Horizontal offset for a point at height `yy` (sways about the ground).
  const sx = (yy: number) => (ground - yy) * sway;

  contactShadow(ctx, x + 3 * u, ground, 38 * u, 6 * u, 0.5);

  // Trunk: a shaded cylinder.
  const tg = ctx.createLinearGradient(x - 5 * u, 0, x + 5 * u, 0);
  tg.addColorStop(0, "#8a5a32");
  tg.addColorStop(0.35, "#6b4220");
  tg.addColorStop(1, "#2e1a0b");
  ctx.fillStyle = tg;
  ctx.fillRect(x - 5 * u, ground - 13 * u, 10 * u, 13 * u);

  type Tier = { top: number; bottom: number; hw: number };
  const tiers: Tier[] = [0, 1, 2].map((i) => {
    const bottom = ground - 10 * u - i * 22 * u;
    return { bottom, top: bottom - 38 * u, hw: (34 - i * 8.5) * u };
  });

  // One tier's silhouette: a cone with a drooping, needled hem.
  const tierPath = (tr: Tier, grow: number, drop: number) => {
    const cx = x + sx(tr.top);
    const bx = x + sx(tr.bottom);
    const hw = tr.hw * grow;
    const n = 5;
    ctx.beginPath();
    ctx.moveTo(cx, tr.top - 2 * u * grow);
    ctx.quadraticCurveTo(bx + hw * 0.45, tr.top + (tr.bottom - tr.top) * 0.45, bx + hw, tr.bottom + drop);
    for (let k = 0; k < n; k++) {
      const x0 = bx + hw - (2 * hw * k) / n;
      const x1 = bx + hw - (2 * hw * (k + 1)) / n;
      const mid = (x0 + x1) / 2;
      // Two needle points per scallop, drooping in the middle.
      ctx.lineTo(mid + (x0 - mid) * 0.5, tr.bottom + drop + 4.2 * u);
      ctx.lineTo(mid + (x0 - mid) * 0.15, tr.bottom + drop + 1.6 * u);
      ctx.lineTo(mid, tr.bottom + drop + 5.4 * u);
      ctx.lineTo(mid - (mid - x1) * 0.15, tr.bottom + drop + 1.6 * u);
      ctx.lineTo(mid - (mid - x1) * 0.5, tr.bottom + drop + 4.2 * u);
      ctx.lineTo(x1, tr.bottom + drop);
    }
    ctx.quadraticCurveTo(bx - hw * 0.45, tr.top + (tr.bottom - tr.top) * 0.45, cx, tr.top - 2 * u * grow);
    ctx.closePath();
  };

  for (const tr of tiers) {
    const cx = x + sx((tr.top + tr.bottom) / 2);
    // Back boughs: a darker, slightly wider layer peeking out behind.
    tierPath(tr, 1.08, 1.5 * u);
    ctx.fillStyle = "#0a3a1c";
    ctx.fill();

    // Front boughs: lit from the upper left, falling into shadow on the right.
    tierPath(tr, 1, 0);
    const g = ctx.createLinearGradient(cx - tr.hw, tr.top, cx + tr.hw, tr.bottom);
    g.addColorStop(0, "#4fbf6c");
    g.addColorStop(0.4, "#23864a");
    g.addColorStop(0.8, "#145c30");
    g.addColorStop(1, "#0b3d1e");
    ctx.fillStyle = g;
    ctx.fill();

    ctx.save();
    ctx.clip();
    // Shadow cast by the tier above onto this tier's upper part.
    const sh = ctx.createLinearGradient(0, tr.top, 0, tr.top + 18 * u);
    sh.addColorStop(0, "rgba(2, 22, 10, 0.55)");
    sh.addColorStop(1, "rgba(2, 22, 10, 0)");
    ctx.fillStyle = sh;
    ctx.fillRect(cx - tr.hw * 1.2, tr.top - 2 * u, tr.hw * 2.4, 20 * u);
    // Needle texture: short strokes fanning down and out, brighter on the left.
    ctx.lineWidth = Math.max(0.5, 0.7 * u);
    ctx.lineCap = "round";
    for (let row = 1; row <= 4; row++) {
      const yy = tr.top + ((tr.bottom - tr.top) * row) / 4.6;
      const span = tr.hw * (0.25 + (row / 4.6) * 0.75);
      const cnt = 3 + row * 2;
      for (let k = 0; k < cnt; k++) {
        const f = -1 + (2 * (k + 0.5)) / cnt;
        const px = cx + f * span;
        const lit = clamp01(0.5 - f * 0.5);
        ctx.strokeStyle = `rgba(${Math.round(120 + 80 * lit)}, ${Math.round(200 + 40 * lit)}, ${Math.round(130 + 30 * lit)}, ${0.18 + 0.32 * lit})`;
        ctx.beginPath();
        ctx.moveTo(px, yy);
        ctx.lineTo(px + f * 2.4 * u, yy + 3.2 * u);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Snow resting along the bough tips, lit on top.
    const bx = x + sx(tr.bottom);
    for (let k = 0; k < 5; k++) {
      const f = -0.8 + (1.6 * k) / 4;
      const px = bx + f * tr.hw * 0.92;
      const py = tr.bottom - 1.2 * u - Math.abs(f) * 0.8 * u;
      const r = (2.6 - Math.abs(f) * 0.8) * u;
      const sg = ctx.createRadialGradient(px - r * 0.4, py - r * 0.5, 0, px, py, r * 1.4);
      sg.addColorStop(0, "#ffffff");
      sg.addColorStop(1, "#a9bdd6");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(px, py, r * 1.6, r * 0.75, 0, Math.PI, 0);
      ctx.fill();
    }
  }

  const topY = tiers[2].top;

  if (look.trimmed) {
    const bulbs: Array<[number, number]> = [];
    tiers.forEach((tr, i) => {
      // Garland: a rope of gold tinsel sagging across the tier.
      const yA = tr.bottom - 22 * u;
      const off = sx(yA);
      const xa = x + off - tr.hw * 0.52;
      const xb = x + off + tr.hw * 0.58;
      const ya = yA + 4 * u;
      const yb = yA - 3 * u;
      const cx = (xa + xb) / 2;
      const cy = Math.max(ya, yb) + 9 * u;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#6e4c0a";
      ctx.lineWidth = 2.8 * u;
      ctx.beginPath();
      ctx.moveTo(xa, ya);
      ctx.quadraticCurveTo(cx, cy, xb, yb);
      ctx.stroke();
      const gg = ctx.createLinearGradient(xa, 0, xb, 0);
      gg.addColorStop(0, "#fff1b0");
      gg.addColorStop(0.5, "#f4b72a");
      gg.addColorStop(1, "#9a6a0c");
      ctx.strokeStyle = gg;
      ctx.lineWidth = 1.7 * u;
      ctx.stroke();
      // A glint that travels along the tinsel.
      ctx.save();
      ctx.setLineDash([1.2 * u, 7 * u]);
      ctx.lineDashOffset = -t * 9 * u - i * 5 * u;
      ctx.strokeStyle = "rgba(255, 255, 240, 0.9)";
      ctx.lineWidth = 1.2 * u;
      ctx.stroke();
      ctx.restore();
      for (let k = 1; k < 6; k++) {
        const s = k / 6;
        bulbs.push([
          (1 - s) * (1 - s) * xa + 2 * (1 - s) * s * cx + s * s * xb,
          (1 - s) * (1 - s) * ya + 2 * (1 - s) * s * cy + s * s * yb,
        ]);
      }

      // Ornaments hang near the hem and swing gently on their threads.
      const count = i === 0 ? 4 : 3;
      for (let k = 0; k < count; k++) {
        const f = -0.62 + (1.24 * k) / (count - 1);
        const hx = x + sx(tr.bottom) + f * tr.hw * 0.82;
        const hy = tr.bottom - 7 * u - Math.abs(f) * 3 * u;
        const ang = Math.sin(t * 1.7 + i * 1.3 + k * 2.1) * 0.16;
        const len = 3.4 * u;
        const ox = hx + Math.sin(ang) * len;
        const oy = hy + Math.cos(ang) * len;
        const r = 3.3 * u;
        ctx.strokeStyle = "rgba(230, 210, 150, 0.8)";
        ctx.lineWidth = Math.max(0.4, 0.4 * u);
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(ox, oy);
        ctx.stroke();
        glossBall(ctx, ox, oy + r, r, BULB_COLORS[(i * 2 + k) % BULB_COLORS.length]);
        // Little gold cap.
        ctx.fillStyle = "#d9a520";
        ctx.fillRect(ox - 1.1 * u, oy - 0.4 * u, 2.2 * u, 1.3 * u);
      }
    });

    if (look.lit) {
      // Fairy lights on the garland: a soft bloom and a slow chase.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      bulbs.forEach(([bx, by], i) => {
        const on = 0.5 + 0.5 * Math.sin(t * 2.6 - i * 0.9);
        const col = BULB_COLORS[i % BULB_COLORS.length];
        const r = (4 + 2.5 * on) * u;
        const g = ctx.createRadialGradient(bx, by, 0, bx, by, r);
        g.addColorStop(0, shade(col, 0.7));
        g.addColorStop(0.25, col);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 0.35 + 0.5 * on;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
      bulbs.forEach(([bx, by], i) => {
        const on = 0.5 + 0.5 * Math.sin(t * 2.6 - i * 0.9);
        ctx.fillStyle = shade(BULB_COLORS[i % BULB_COLORS.length], 0.4 + 0.5 * on);
        ctx.beginPath();
        ctx.arc(bx, by, 1.1 * u, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    drawTreeStar(ctx, x + sx(topY), topY - 2 * u, u, t);
  }
}

/**
 * Faceted gold star that slowly turns (scaled on x like a spin about its
 * pole), with a pulsing glow and soft rotating rays behind it.
 */
function drawTreeStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  u: number,
  t: number,
) {
  const pulse = 0.65 + 0.35 * Math.sin(t * 1.5);

  // Rays.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 0.15);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    const len = (i % 2 === 0 ? 22 : 15) * u * (0.85 + 0.15 * pulse);
    const rg = ctx.createLinearGradient(0, 0, 0, -len);
    rg.addColorStop(0, `rgba(255, 230, 140, ${0.45 * pulse})`);
    rg.addColorStop(1, "rgba(255, 230, 140, 0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(-1.2 * u, 0);
    ctx.lineTo(0, -len);
    ctx.lineTo(1.2 * u, 0);
    ctx.closePath();
    ctx.fill();
  }
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 16 * u);
  glow.addColorStop(0, `rgba(255, 220, 110, ${0.6 * pulse})`);
  glow.addColorStop(1, "rgba(255, 220, 110, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 16 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // The star itself: ten facets, alternately lit and shaded, turning slowly.
  const turn = Math.cos(t * 0.6);
  const w = 0.35 + 0.65 * Math.abs(turn);
  const R = 7.8 * u;
  const r = R * 0.45;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, 1);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? R : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  for (let i = 0; i < 10; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % 10];
    // Facet faces light depending on which way it points and the turn.
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    const lit = clamp01(0.5 - (mx * Math.sign(turn || 1)) / (R * 1.4) - my / (R * 2.2) + (i % 2) * 0.15);
    ctx.fillStyle = `rgb(${Math.round(190 + 65 * lit)}, ${Math.round(130 + 105 * lit)}, ${Math.round(20 + 120 * lit)})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.closePath();
    ctx.fill();
  }
  // Bright centre.
  const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  cg.addColorStop(0, "rgba(255, 252, 230, 0.95)");
  cg.addColorStop(1, "rgba(255, 252, 230, 0)");
  ctx.fillStyle = cg;
  starPath(ctx, 0, 0, r * 1.1, 0, 0.6);
  ctx.fill();
  ctx.restore();
}

// --- presents --------------------------------------------------------------

/**
 * A wrapped present, anchored at the base, `w` wide and `h` tall overall.
 * Drawn as a little box in three-quarter view: lit lid, front face, shaded
 * right side, a satin ribbon with sheen and a fluffy bow. With `t`, every
 * so often it wiggles and gives a small hop.
 */
export function drawPresent(
  ctx: CanvasRenderingContext2D,
  x: number,
  ground: number,
  w: number,
  h: number,
  paper: string,
  ribbon: string,
  t = 0,
  seed = (x * 0.137) % 7,
) {
  // The wiggle: a short burst every ~9 s, offset per present.
  const cyc = (t + seed * 1.9) % 9;
  let hop = 0;
  let rot = 0;
  let squash = 0;
  if (t > 0 && cyc > 7.6) {
    const p = (cyc - 7.6) / 1.4;
    rot = Math.sin(p * Math.PI * 6) * 0.06 * (1 - p);
    if (p > 0.35 && p < 0.7) {
      const q = (p - 0.35) / 0.35;
      hop = Math.sin(q * Math.PI) * h * 0.18;
    }
    if (p >= 0.7 && p < 0.85) squash = 0.1 * Math.sin(((p - 0.7) / 0.15) * Math.PI);
  }

  contactShadow(ctx, x + w * 0.08, ground, w * 0.65 * (1 - hop / (h * 0.6)), w * 0.14, 0.45);

  const side = w * 0.2; // visible depth of the right side
  const fw = w - side; // front face width
  const lid = side * 0.55; // how far the top face rises
  const bh = h - lid;

  ctx.save();
  ctx.translate(x, ground - hop);
  ctx.rotate(rot);
  ctx.scale(1 + squash * 0.6, 1 - squash);

  const L = -w / 2;
  // Front face.
  const fg = ctx.createLinearGradient(L, -bh, L + fw, 0);
  fg.addColorStop(0, shade(paper, 0.18));
  fg.addColorStop(1, shade(paper, -0.18));
  ctx.fillStyle = fg;
  ctx.fillRect(L, -bh, fw, bh);
  // Right side, in shadow.
  ctx.fillStyle = shade(paper, -0.45);
  ctx.beginPath();
  ctx.moveTo(L + fw, -bh);
  ctx.lineTo(L + w, -bh - lid);
  ctx.lineTo(L + w, -lid);
  ctx.lineTo(L + fw, 0);
  ctx.closePath();
  ctx.fill();
  // Lid, catching the light.
  ctx.fillStyle = shade(paper, 0.35);
  ctx.beginPath();
  ctx.moveTo(L, -bh);
  ctx.lineTo(L + side, -bh - lid);
  ctx.lineTo(L + w, -bh - lid);
  ctx.lineTo(L + fw, -bh);
  ctx.closePath();
  ctx.fill();
  // Lid overhang line.
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.fillRect(L, -bh + bh * 0.18, fw, Math.max(0.6, bh * 0.04));

  // Ribbon: satin, with a sheen down the middle of each band.
  const rw = w * 0.15;
  const rc = L + fw / 2;
  const satin = (x0: number, y0: number, x1: number, y1: number) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, shade(ribbon, -0.3));
    g.addColorStop(0.45, shade(ribbon, 0.45));
    g.addColorStop(1, shade(ribbon, -0.3));
    return g;
  };
  ctx.fillStyle = satin(rc - rw / 2, 0, rc + rw / 2, 0);
  ctx.fillRect(rc - rw / 2, -bh, rw, bh);
  const hy = -bh * 0.5;
  ctx.fillStyle = satin(0, hy - rw / 2, 0, hy + rw / 2);
  ctx.fillRect(L, hy - rw / 2, fw, rw);
  ctx.fillStyle = shade(ribbon, -0.35);
  ctx.beginPath();
  ctx.moveTo(L + fw, hy - rw / 2);
  ctx.lineTo(L + w, hy - rw / 2 - lid);
  ctx.lineTo(L + w, hy + rw / 2 - lid);
  ctx.lineTo(L + fw, hy + rw / 2);
  ctx.closePath();
  ctx.fill();
  // Ribbon over the lid.
  ctx.fillStyle = shade(ribbon, 0.25);
  ctx.beginPath();
  ctx.moveTo(rc - rw / 2, -bh);
  ctx.lineTo(rc - rw / 2 + side, -bh - lid);
  ctx.lineTo(rc + rw / 2 + side, -bh - lid);
  ctx.lineTo(rc + rw / 2, -bh);
  ctx.closePath();
  ctx.fill();

  // Bow: two puffy loops, two tails and a knot, sitting on the lid.
  const kx = rc + side * 0.5;
  const ky = -bh - lid * 0.5;
  const lr = w * 0.17;
  for (const s of [-1, 1]) {
    // Tails.
    ctx.fillStyle = shade(ribbon, -0.2);
    ctx.beginPath();
    ctx.moveTo(kx, ky);
    ctx.lineTo(kx + s * lr * 0.9, ky + lr * 0.9);
    ctx.lineTo(kx + s * lr * 0.55, ky + lr * 1.0);
    ctx.closePath();
    ctx.fill();
  }
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(kx + s * lr * 0.7, ky - lr * 0.35);
    ctx.rotate(s * 0.45);
    const lg = ctx.createRadialGradient(-lr * 0.3, -lr * 0.3, 0, 0, 0, lr);
    lg.addColorStop(0, shade(ribbon, 0.55));
    lg.addColorStop(0.6, ribbon);
    lg.addColorStop(1, shade(ribbon, -0.45));
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(0, 0, lr * 0.85, lr * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // The inside of the loop.
    ctx.fillStyle = shade(ribbon, -0.55);
    ctx.beginPath();
    ctx.ellipse(s * -lr * 0.1, lr * 0.05, lr * 0.4, lr * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const kg = ctx.createRadialGradient(kx - lr * 0.1, ky - lr * 0.15, 0, kx, ky, lr * 0.3);
  kg.addColorStop(0, shade(ribbon, 0.5));
  kg.addColorStop(1, shade(ribbon, -0.3));
  ctx.fillStyle = kg;
  ctx.beginPath();
  ctx.arc(kx, ky, lr * 0.27, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// --- string of lights ------------------------------------------------------

/**
 * Glass bulbs on a sagging wire along the top edge, in two runs from the
 * corners so the app title in the middle stays clear. Each bulb hangs from
 * its socket and sways; a slow chase moves the glow along the string.
 */
export function drawLightString(
  ctx: CanvasRenderingContext2D,
  w: number,
  t: number,
) {
  const runs: Array<[number, number]> = [
    [0, w * 0.33],
    [w * 0.67, w],
  ];
  type Bulb = { x: number; y: number; a: number; col: string; on: number };
  const bulbs: Bulb[] = [];
  let idx = 0;
  for (const [r0, r1] of runs) {
    const runW = r1 - r0;
    const n = Math.max(1, Math.round(runW / 70));
    const span = runW / n;
    const sag = Math.min(16, span * 0.22);
    for (let i = 0; i < n; i++) {
      const x0 = r0 + i * span;
      const x1 = x0 + span;
      const cx = (x0 + x1) / 2;
      const cy = sag * 2 + Math.sin(t * 0.9 + idx * 0.4) * 1.2;
      // Wire with a faint highlight.
      ctx.lineCap = "round";
      ctx.strokeStyle = "#0f1a10";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x0, 2);
      ctx.quadraticCurveTo(cx, cy, x1, 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(120, 160, 120, 0.35)";
      ctx.lineWidth = 0.6;
      ctx.stroke();
      const per = 4;
      for (let k = 1; k <= per; k++, idx++) {
        const s = k / (per + 1);
        bulbs.push({
          x: (1 - s) * (1 - s) * x0 + 2 * (1 - s) * s * cx + s * s * x1,
          y: (1 - s) * (1 - s) * 2 + 2 * (1 - s) * s * cy + s * s * 2,
          a: Math.sin(t * 1.3 + idx * 0.9) * 0.16,
          col: BULB_COLORS[idx % BULB_COLORS.length],
          on: 0.5 + 0.5 * Math.sin(t * 1.8 - idx * 0.7),
        });
      }
    }
  }

  // Glow halos first, added together so neighbours blend like real light.
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const b of bulbs) {
    const gx = b.x - Math.sin(b.a) * 6;
    const gy = b.y + Math.cos(b.a) * 6;
    const r = 9 + 5 * b.on;
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
    g.addColorStop(0, b.col);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = 0.18 + 0.42 * b.on;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, gy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  for (const b of bulbs) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.a);
    // Socket: a small green cylinder.
    const sg = ctx.createLinearGradient(-1.8, 0, 1.8, 0);
    sg.addColorStop(0, "#4b6b4b");
    sg.addColorStop(1, "#142014");
    ctx.fillStyle = sg;
    ctx.fillRect(-1.8, -0.5, 3.6, 3.4);
    // Glass bulb: hot centre, coloured body, darker rim, a glint.
    const g = ctx.createRadialGradient(-0.4, 5, 0.2, 0, 5.6, 4.6);
    g.addColorStop(0, shade(b.col, 0.5 + 0.45 * b.on));
    g.addColorStop(0.55, shade(b.col, 0.1 * b.on));
    g.addColorStop(1, shade(b.col, -0.55 + 0.25 * b.on));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-1.7, 2.6);
    ctx.bezierCurveTo(-3.8, 4.4, -3.4, 8.6, 0, 9.6);
    ctx.bezierCurveTo(3.4, 8.6, 3.8, 4.4, 1.7, 2.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.ellipse(-1.1, 5.2, 0.55, 1.4, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
