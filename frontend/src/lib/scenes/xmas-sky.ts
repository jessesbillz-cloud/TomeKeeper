/**
 * Christmas sky cast, redone (Dec 2026) in the lit style of snowman.ts:
 * no ink outlines, shapes shaded as volumes under moonlight from the upper
 * left, soft rim light, glints — and they move like they mean it.
 *
 *  - drawReindeer: a real gallop/leap cycle (legs reach and tuck, body rises
 *    and falls, head bobs), shaded fur, pale belly, antlers, hooves. Plain
 *    dark nose — no glowing red one. Harness with a gold bell when pulling.
 *  - drawSleigh: lacquered red sleigh with gold sheen, moonlit runners, a
 *    gift sack, and a generic Santa who laughs (belly jiggle) and waves with
 *    his free arm. The rein hand stays at (0.12·S, −0.32·S) from the sleigh
 *    centre, which christmas.ts's sleighHand() relies on.
 *  - drawWinterMoon: a lit sphere with soft craters and a halo.
 *
 * Signatures and anchoring match the old christmas-cast.ts versions.
 */

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Radial "lit volume" gradient for an ellipse-ish shape. */
function litFill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  light: string,
  mid: string,
  dark: string,
) {
  const g = ctx.createRadialGradient(
    cx - r * 0.4,
    cy - r * 0.45,
    r * 0.05,
    cx - r * 0.1,
    cy - r * 0.1,
    r * 1.25,
  );
  g.addColorStop(0, light);
  g.addColorStop(0.5, mid);
  g.addColorStop(1, dark);
  return g;
}

function blob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  light: string,
  mid: string,
  dark: string,
) {
  ctx.fillStyle = litFill(ctx, cx, cy, Math.max(rx, ry), light, mid, dark);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
}

/** A round, shaded limb segment chain (thick lit stroke over a darker one). */
function roundLimb(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<readonly [number, number]>,
  w: number,
  dark: string,
  light: string,
) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [col, off, lw] of [
    [dark, 0, w],
    [light, -w * 0.18, w * 0.45],
  ] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    pts.forEach(([px, py], i) =>
      i === 0 ? ctx.moveTo(px + off, py + off) : ctx.lineTo(px + off, py + off),
    );
    ctx.stroke();
  }
  ctx.restore();
}

// --- reindeer --------------------------------------------------------------

const FUR_L = "#c48a52";
const FUR_M = "#8a5a2c";
const FUR_D = "#4a2c12";

/**
 * A reindeer in a flying gallop, side view, facing `dir`. Centred on the
 * body. `size` is roughly nose-to-tail. Harness + gold bell when `harness`.
 */
export function drawReindeer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  dir: 1 | -1,
  t: number,
  seed: number,
  harness = false,
) {
  const S = size;
  // Gallop phase: one full stride ≈ 0.55 s.
  const ph = (t * 1.8 + seed * 0.37) % 1;
  const a = ph * Math.PI * 2;
  // Body rises at full stretch, dips when the legs gather.
  const rise = -Math.sin(a) * 0.035 * S;
  const pitch = Math.cos(a) * 0.07;
  const nod = Math.sin(a + 0.8) * 0.03 * S;

  ctx.save();
  ctx.translate(x, y + rise);
  ctx.scale(dir, 1);
  ctx.rotate(pitch * 0.5);

  /**
   * Legs: stretch = 1 when extended (front reaching forward, hind kicked
   * back), 0 when gathered under the belly. Knee bends more when gathered.
   */
  const stretch = 0.5 + 0.5 * Math.cos(a);
  const lerp = (p: number, q: number, k: number) => p + (q - p) * k;
  const leg = (
    hipX: number,
    hipY: number,
    front: boolean,
    lag: number,
    far: boolean,
  ) => {
    // s = 1 at full stretch (front legs reaching forward, hind legs kicked
    // back), 0 when everything gathers under the belly. Angles from +x,
    // y down (π/2 = straight down).
    const s = 0.5 + 0.5 * Math.cos(a + lag);
    const thighA = front ? lerp(1.95, 0.6, s) : lerp(1.25, 2.55, s);
    const shinA = front ? thighA + lerp(1.7, 0.15, s) : thighA + lerp(-1.3, 0.2, s);
    const thigh = front ? 0.14 * S : 0.15 * S;
    const shin = 0.14 * S;
    const knee: [number, number] = [
      hipX + Math.cos(thighA) * thigh,
      hipY + Math.sin(thighA) * thigh,
    ];
    const foot: [number, number] = [
      knee[0] + Math.cos(shinA) * shin,
      knee[1] + Math.sin(shinA) * shin,
    ];
    roundLimb(
      ctx,
      [[hipX, hipY], knee, foot],
      S * 0.05,
      far ? "#2e1a0a" : FUR_D,
      far ? "#5a3818" : FUR_M,
    );
    // Hoof.
    ctx.fillStyle = far ? "#140b04" : "#241508";
    ctx.beginPath();
    ctx.ellipse(foot[0], foot[1], S * 0.025, S * 0.02, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  // Far legs (darker, slightly out of phase).
  leg(0.19 * S, 0.04 * S, true, 0.35, true);
  leg(-0.2 * S, 0.04 * S, false, 0.35, true);

  // Fluffy white tail, flicking.
  blob(
    ctx,
    -0.31 * S,
    -0.07 * S + Math.sin(a * 2) * 0.01 * S,
    0.05 * S,
    0.035 * S,
    -0.5 - stretch * 0.3,
    "#ffffff",
    "#efe6d6",
    "#b9a88c",
  );

  // Body: lit barrel.
  blob(ctx, 0, 0, 0.3 * S, 0.125 * S, -0.04, FUR_L, FUR_M, FUR_D);
  // Pale belly and rump patch.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.3 * S, 0.125 * S, -0.04, 0, Math.PI * 2);
  ctx.clip();
  const belly = ctx.createLinearGradient(0, 0.02 * S, 0, 0.13 * S);
  belly.addColorStop(0, "rgba(240, 222, 196, 0)");
  belly.addColorStop(1, "rgba(240, 222, 196, 0.95)");
  ctx.fillStyle = belly;
  ctx.fillRect(-0.3 * S, 0, 0.6 * S, 0.14 * S);
  // Cool moonlight rim along the back.
  const rim = ctx.createLinearGradient(0, -0.125 * S, 0, -0.06 * S);
  rim.addColorStop(0, "rgba(205, 225, 255, 0.55)");
  rim.addColorStop(1, "rgba(205, 225, 255, 0)");
  ctx.fillStyle = rim;
  ctx.fillRect(-0.3 * S, -0.13 * S, 0.6 * S, 0.08 * S);
  ctx.restore();

  // Neck and head, bobbing with the stride.
  const hx = 0.4 * S;
  const hy = -0.24 * S + nod;
  roundLimb(
    ctx,
    [
      [0.18 * S, -0.03 * S],
      [0.35 * S, -0.2 * S + nod],
    ],
    0.11 * S,
    FUR_M,
    FUR_L,
  );
  // Pale throat ruff.
  blob(ctx, 0.29 * S, -0.08 * S + nod * 0.5, 0.05 * S, 0.035 * S, -0.8, "#f4e7d2", "#e2cfae", "#b89b72");

  // Antlers: branching, lit along the top edge.
  const antler = (ox: number, far: boolean) => {
    const bx = hx - 0.03 * S + ox;
    const by = hy - 0.055 * S;
    const main: Array<[number, number]> = [
      [bx, by],
      [bx - 0.04 * S, by - 0.11 * S],
      [bx - 0.13 * S, by - 0.2 * S],
      [bx - 0.21 * S, by - 0.22 * S],
    ];
    const dark = far ? "#7d6545" : "#9c7f55";
    const light = far ? "#b69c74" : "#ecd5ab";
    roundLimb(ctx, main, S * 0.026, dark, light);
    for (const [i, dx, dy] of [
      [0, 0.06, -0.04],
      [1, 0.05, -0.08],
      [2, 0.03, -0.09],
      [2, -0.01, -0.1],
    ] as Array<[number, number, number]>) {
      const [px, py] = main[i];
      roundLimb(ctx, [[px, py], [px + dx * S, py + dy * S]], S * 0.018, dark, light);
    }
  };
  antler(-0.035 * S, true);

  // Head.
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(0.25 + Math.sin(a) * 0.05);
  blob(ctx, 0, 0, 0.09 * S, 0.062 * S, 0, FUR_L, FUR_M, FUR_D);
  // Muzzle.
  blob(ctx, 0.075 * S, 0.018 * S, 0.055 * S, 0.038 * S, 0.1, "#e8cfa8", "#c9a676", "#8c6a3e");
  // Plain dark nose with a glint.
  ctx.fillStyle = "#1a0f07";
  ctx.beginPath();
  ctx.ellipse(0.125 * S, 0.012 * S, 0.02 * S, 0.016 * S, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.beginPath();
  ctx.arc(0.12 * S, 0.005 * S, 0.006 * S, 0, Math.PI * 2);
  ctx.fill();
  // Eye: dark, glossy, with a lash line.
  ctx.fillStyle = "#120a04";
  ctx.beginPath();
  ctx.ellipse(0.015 * S, -0.015 * S, 0.013 * S, 0.015 * S, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.arc(0.011 * S, -0.021 * S, 0.0045 * S, 0, Math.PI * 2);
  ctx.fill();
  // Ear, flicking back with the stride.
  ctx.save();
  ctx.translate(-0.055 * S, -0.035 * S);
  ctx.rotate(-0.7 - stretch * 0.25);
  blob(ctx, -0.03 * S, 0, 0.04 * S, 0.016 * S, 0, FUR_L, FUR_M, FUR_D);
  ctx.restore();
  ctx.restore();

  antler(0.012 * S, false);

  if (harness) {
    // Red leather collar strap around the chest, with a gold bell that
    // swings with the stride and catches a glint.
    ctx.save();
    ctx.lineCap = "round";
    const strap = ctx.createLinearGradient(0.13 * S, -0.1 * S, 0.2 * S, 0.1 * S);
    strap.addColorStop(0, "#ef4458");
    strap.addColorStop(1, "#7a0d1d");
    ctx.strokeStyle = strap;
    ctx.lineWidth = S * 0.035;
    ctx.beginPath();
    ctx.moveTo(0.19 * S, -0.11 * S);
    ctx.quadraticCurveTo(0.2 * S, 0, 0.13 * S, 0.11 * S);
    ctx.stroke();
    ctx.restore();
    const swing = Math.sin(a + 1.2) * 0.35;
    const bx = 0.17 * S + Math.sin(swing) * 0.03 * S;
    const by = 0.03 * S + Math.cos(swing) * 0.03 * S;
    const bg = ctx.createRadialGradient(bx - 0.01 * S, by - 0.012 * S, 0.002 * S, bx, by, 0.03 * S);
    bg.addColorStop(0, "#fff5c2");
    bg.addColorStop(0.45, "#fbbf24");
    bg.addColorStop(1, "#92560a");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by, 0.027 * S, 0, Math.PI * 2);
    ctx.fill();
    const glint = clamp01(Math.sin(t * 4 + seed * 2) * 2 - 1);
    if (glint > 0) {
      ctx.fillStyle = `rgba(255,255,240,${glint})`;
      ctx.beginPath();
      ctx.arc(bx - 0.01 * S, by - 0.012 * S, 0.008 * S, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Near legs.
  leg(0.22 * S, 0.06 * S, true, 0, false);
  leg(-0.18 * S, 0.06 * S, false, 0, false);

  ctx.restore();
}

// --- Santa and the sleigh --------------------------------------------------

const RED_L = "#f0465a";
const RED_M = "#c81e36";
const RED_D = "#6e0c1a";
const SKIN_L = "#ffe0c4";
const SKIN_M = "#f1b98c";
const SKIN_D = "#b97a52";

/**
 * Santa in his sleigh, side view, facing `dir`. Centred on the sleigh body;
 * `size` is the sleigh's length. Returns Santa's rein hand (canvas coords).
 */
export function drawSleigh(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  dir: 1 | -1,
  t: number,
): [number, number] {
  const S = size;
  // Laugh: a quick jiggle every ~4 s. Wave: free arm, every ~5 s.
  const laughPh = t % 4.2;
  const laugh = laughPh < 1.2 ? Math.sin(laughPh * 18) * (1 - laughPh / 1.2) : 0;
  const wavePh = (t + 1.7) % 5;
  const waveAmt = wavePh < 2 ? Math.sin((wavePh / 2) * Math.PI) : 0;
  const bob = Math.sin(t * 3.2) * 0.008 * S;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(dir, 1);

  // Sack of gifts behind Santa: burlap with gifts poking out.
  blob(ctx, -0.3 * S, -0.29 * S, 0.15 * S, 0.17 * S, -0.2, "#d8b07a", "#a07a46", "#5b4220");
  const gifts: Array<[number, number, number, number, string, string]> = [
    [-0.38, -0.54, 0.1, 0.1, "#3b82f6", "#fbbf24"],
    [-0.27, -0.5, 0.08, 0.09, "#22c55e", "#f8fafc"],
    [-0.32, -0.6, 0.07, 0.07, "#f472b6", "#fef3c7"],
  ];
  for (const [gx, gy, gw, gh, col, rib] of gifts) {
    const g = ctx.createLinearGradient(gx * S, gy * S, (gx + gw) * S, (gy + gh) * S);
    g.addColorStop(0, col);
    g.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = col;
    ctx.fillRect(gx * S, gy * S, gw * S, gh * S);
    ctx.fillStyle = g;
    ctx.fillRect(gx * S, gy * S, gw * S, gh * S);
    ctx.fillStyle = rib;
    ctx.fillRect((gx + gw * 0.42) * S, gy * S, gw * 0.16 * S, gh * S);
  }
  // Sack opening rim.
  blob(ctx, -0.31 * S, -0.43 * S, 0.1 * S, 0.035 * S, -0.2, "#e6c48f", "#b38a52", "#6e5028");

  // --- Santa ---
  const sx = -0.06 * S;
  const jig = laugh * 0.012 * S;

  // Free arm (behind body) waving up.
  const shoulderB: [number, number] = [sx - 0.07 * S, -0.36 * S];
  const handB: [number, number] = [
    sx - 0.12 * S - waveAmt * 0.04 * S,
    -0.34 * S - waveAmt * 0.2 * S + Math.sin(t * 10) * 0.02 * S * waveAmt,
  ];
  roundLimb(ctx, [shoulderB, [sx - 0.15 * S, -0.3 * S - waveAmt * 0.08 * S], handB], 0.05 * S, RED_D, RED_M);
  blob(ctx, handB[0], handB[1], 0.028 * S, 0.028 * S, 0, "#4b5563", "#1f2937", "#0b0f16");

  // Belly / coat (jiggles when he laughs).
  blob(ctx, sx, -0.28 * S + jig, 0.135 * S, 0.155 * S + jig * 0.5, 0, RED_L, RED_M, RED_D);
  // White fur trim down the front and the black belt with gold buckle.
  ctx.fillStyle = "#f6f3ee";
  ctx.beginPath();
  ctx.ellipse(sx + 0.1 * S, -0.27 * S + jig, 0.03 * S, 0.13 * S, 0.1, 0, Math.PI * 2);
  ctx.fill();
  const belt = ctx.createLinearGradient(0, -0.24 * S, 0, -0.2 * S);
  belt.addColorStop(0, "#3a3a44");
  belt.addColorStop(1, "#08080b");
  ctx.fillStyle = belt;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(sx, -0.28 * S + jig, 0.135 * S, 0.155 * S + jig * 0.5, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillRect(sx - 0.14 * S, -0.245 * S + jig, 0.28 * S, 0.035 * S);
  ctx.restore();
  const bk = ctx.createLinearGradient(sx + 0.05 * S, 0, sx + 0.1 * S, 0);
  bk.addColorStop(0, "#fff3b0");
  bk.addColorStop(1, "#b7791f");
  ctx.strokeStyle = bk;
  ctx.lineWidth = 0.012 * S;
  ctx.strokeRect(sx + 0.055 * S, -0.25 * S + jig, 0.04 * S, 0.045 * S);

  // Head: face, beard, rosy cheek.
  const hx = sx + 0.025 * S;
  const hy = -0.47 * S + jig * 0.6;
  blob(ctx, hx, hy, 0.072 * S, 0.075 * S, 0, SKIN_L, SKIN_M, SKIN_D);
  // Beard: fluffy white, lit, bounces with the laugh.
  const beard = litFill(ctx, hx + 0.03 * S, hy + 0.07 * S, 0.1 * S, "#ffffff", "#eef0f4", "#a9b3c4");
  ctx.fillStyle = beard;
  ctx.beginPath();
  ctx.moveTo(hx - 0.06 * S, hy + 0.01 * S);
  ctx.quadraticCurveTo(hx - 0.05 * S, hy + 0.16 * S + jig, hx + 0.04 * S, hy + 0.17 * S + jig);
  ctx.quadraticCurveTo(hx + 0.12 * S, hy + 0.12 * S, hx + 0.08 * S, hy + 0.01 * S);
  ctx.quadraticCurveTo(hx + 0.01 * S, hy + 0.05 * S, hx - 0.06 * S, hy + 0.01 * S);
  ctx.fill();
  // Moustache.
  blob(ctx, hx + 0.045 * S, hy + 0.03 * S, 0.04 * S, 0.02 * S, -0.15, "#ffffff", "#f1f2f5", "#b9c1cf");
  // Nose and cheek.
  blob(ctx, hx + 0.065 * S, hy + 0.012 * S, 0.018 * S, 0.016 * S, 0, "#ffb0a0", "#e9806e", "#b0503f");
  ctx.fillStyle = "rgba(239, 68, 68, 0.35)";
  ctx.beginPath();
  ctx.arc(hx + 0.035 * S, hy + 0.01 * S, 0.018 * S, 0, Math.PI * 2);
  ctx.fill();
  // Eye: squeezed shut in a crescent while laughing, otherwise open.
  ctx.strokeStyle = "#1b1b22";
  ctx.fillStyle = "#1b1b22";
  ctx.lineWidth = 0.008 * S;
  if (Math.abs(laugh) > 0.15) {
    ctx.beginPath();
    ctx.arc(hx + 0.035 * S, hy - 0.02 * S, 0.012 * S, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(hx + 0.04 * S, hy - 0.02 * S, 0.009 * S, 0, Math.PI * 2);
    ctx.fill();
  }
  // Eyebrow.
  ctx.strokeStyle = "#f4f4f6";
  ctx.lineWidth = 0.014 * S;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(hx + 0.015 * S, hy - 0.04 * S);
  ctx.lineTo(hx + 0.06 * S, hy - 0.045 * S);
  ctx.stroke();

  // Hat: drooping cone, fur band, bobble that bounces.
  const flop = Math.sin(t * 3) * 0.02 * S + jig;
  const hatG = ctx.createLinearGradient(hx - 0.1 * S, hy - 0.2 * S, hx + 0.08 * S, hy - 0.05 * S);
  hatG.addColorStop(0, RED_L);
  hatG.addColorStop(0.6, RED_M);
  hatG.addColorStop(1, RED_D);
  ctx.fillStyle = hatG;
  ctx.beginPath();
  ctx.moveTo(hx + 0.075 * S, hy - 0.055 * S);
  ctx.quadraticCurveTo(hx + 0.05 * S, hy - 0.27 * S, hx - 0.17 * S, hy - 0.21 * S + flop);
  ctx.quadraticCurveTo(hx - 0.07 * S, hy - 0.15 * S, hx - 0.095 * S, hy - 0.055 * S);
  ctx.closePath();
  ctx.fill();
  const band = ctx.createLinearGradient(0, hy - 0.1 * S, 0, hy - 0.04 * S);
  band.addColorStop(0, "#ffffff");
  band.addColorStop(1, "#b9c1cf");
  ctx.fillStyle = band;
  ctx.beginPath();
  ctx.ellipse(hx - 0.01 * S, hy - 0.07 * S, 0.1 * S, 0.03 * S, -0.08, 0, Math.PI * 2);
  ctx.fill();
  blob(ctx, hx - 0.18 * S, hy - 0.21 * S + flop, 0.035 * S, 0.035 * S, 0, "#ffffff", "#eef0f4", "#a9b3c4");

  // --- Sleigh body: lacquered red with a moonlit sheen. ---
  const body = new Path2D();
  body.moveTo(-0.5 * S, -0.4 * S);
  body.quadraticCurveTo(-0.54 * S, -0.1 * S, -0.44 * S, 0.02 * S);
  body.lineTo(0.34 * S, 0.02 * S);
  body.quadraticCurveTo(0.52 * S, 0.0, 0.5 * S, -0.2 * S);
  body.quadraticCurveTo(0.48 * S, -0.3 * S, 0.4 * S, -0.27 * S);
  body.quadraticCurveTo(0.36 * S, -0.2 * S, 0.3 * S, -0.16 * S);
  body.lineTo(-0.3 * S, -0.16 * S);
  body.quadraticCurveTo(-0.36 * S, -0.3 * S, -0.5 * S, -0.4 * S);
  body.closePath();
  const lac = ctx.createLinearGradient(0, -0.4 * S, 0, 0.03 * S);
  lac.addColorStop(0, "#ef4458");
  lac.addColorStop(0.35, "#b91c2e");
  lac.addColorStop(1, "#4a0710");
  ctx.fillStyle = lac;
  ctx.fill(body);
  // Specular sheen band sliding slowly along the lacquer.
  ctx.save();
  ctx.clip(body);
  const sheenX = (((t * 0.15) % 1.4) - 0.2) * S - 0.5 * S;
  const sh = ctx.createLinearGradient(sheenX - 0.12 * S, 0, sheenX + 0.12 * S, 0);
  sh.addColorStop(0, "rgba(255,255,255,0)");
  sh.addColorStop(0.5, "rgba(255,235,240,0.35)");
  sh.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sh;
  ctx.fillRect(-0.6 * S, -0.45 * S, 1.2 * S, 0.2 * S);
  // Seat-back highlight edge.
  ctx.fillStyle = "rgba(255, 200, 210, 0.25)";
  ctx.fillRect(-0.6 * S, -0.17 * S, 1.2 * S, 0.012 * S);
  ctx.restore();
  // Gold scrollwork: trim line and a curl on the side, metallic gradient.
  const gold = ctx.createLinearGradient(-0.4 * S, -0.1 * S, 0.45 * S, 0);
  gold.addColorStop(0, "#a86d10");
  gold.addColorStop(0.35, "#fff1a8");
  gold.addColorStop(0.6, "#e0a526");
  gold.addColorStop(1, "#8a5408");
  ctx.strokeStyle = gold;
  ctx.lineCap = "round";
  ctx.lineWidth = S * 0.018;
  ctx.beginPath();
  ctx.moveTo(-0.42 * S, -0.04 * S);
  ctx.lineTo(0.34 * S, -0.04 * S);
  ctx.quadraticCurveTo(0.45 * S, -0.06 * S, 0.44 * S, -0.17 * S);
  ctx.stroke();
  ctx.lineWidth = S * 0.012;
  ctx.beginPath();
  ctx.arc(-0.05 * S, -0.09 * S, 0.035 * S, Math.PI * 0.2, Math.PI * 1.9);
  ctx.moveTo(-0.05 * S + 0.035 * S, -0.09 * S);
  ctx.quadraticCurveTo(0.08 * S, -0.06 * S, 0.14 * S, -0.1 * S);
  ctx.moveTo(-0.085 * S, -0.09 * S);
  ctx.quadraticCurveTo(-0.2 * S, -0.06 * S, -0.26 * S, -0.1 * S);
  ctx.stroke();

  // Runners and struts: dark iron with a moonlit top edge.
  ctx.lineCap = "round";
  const runner = new Path2D();
  for (const rx of [-0.3, 0.0, 0.25]) {
    runner.moveTo(rx * S, 0.02 * S);
    runner.lineTo(rx * S, 0.12 * S);
  }
  runner.moveTo(-0.46 * S, 0.12 * S);
  runner.lineTo(0.4 * S, 0.12 * S);
  runner.quadraticCurveTo(0.58 * S, 0.12 * S, 0.56 * S, 0.0);
  ctx.strokeStyle = "#3b2a10";
  ctx.lineWidth = S * 0.03;
  ctx.stroke(runner);
  ctx.strokeStyle = gold;
  ctx.lineWidth = S * 0.016;
  ctx.stroke(runner);
  ctx.save();
  ctx.translate(-0.003 * S, -0.008 * S);
  ctx.strokeStyle = "rgba(235, 245, 255, 0.55)";
  ctx.lineWidth = S * 0.005;
  ctx.stroke(runner);
  ctx.restore();

  // Rein arm out front — hand fixed at (0.12, −0.32)·S for christmas.ts.
  const hand: [number, number] = [0.12 * S, -0.32 * S];
  ctx.translate(0, -bob); // keep the hand exactly where sleighHand() puts it
  roundLimb(ctx, [[sx + 0.06 * S, -0.34 * S + bob + jig], [0.07 * S, -0.3 * S + bob], hand], 0.05 * S, RED_D, RED_M);
  blob(ctx, hand[0], hand[1], 0.03 * S, 0.03 * S, 0, "#4b5563", "#1f2937", "#0b0f16");

  ctx.restore();
  return [x + dir * hand[0], y + hand[1]];
}

// --- moon ------------------------------------------------------------------

/** Winter moon: a lit sphere with soft craters and a halo (`glow` ≈ 1). */
export function drawWinterMoon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  glow: number,
) {
  const halo = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 3);
  halo.addColorStop(0, `rgba(214, 228, 255, ${0.28 * glow})`);
  halo.addColorStop(0.5, `rgba(214, 228, 255, ${0.08 * glow})`);
  halo.addColorStop(1, "rgba(214, 228, 255, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 3, 0, Math.PI * 2);
  ctx.fill();

  // The sphere, lit from the upper left.
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx - r * 0.1, cy - r * 0.1, r * 1.15);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.55, "#e4ebf5");
  g.addColorStop(1, "#8f9fb8");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Soft craters: a darker floor with a lit lower-right lip.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  for (const [dx, dy, cr] of [
    [-0.3, -0.22, 0.2],
    [0.28, 0.12, 0.14],
    [-0.08, 0.4, 0.11],
    [0.12, -0.42, 0.08],
    [0.45, -0.15, 0.07],
  ] as Array<[number, number, number]>) {
    const x = cx + dx * r;
    const y = cy + dy * r;
    const c = cr * r;
    const fl = ctx.createRadialGradient(x - c * 0.3, y - c * 0.3, 0, x, y, c);
    fl.addColorStop(0, "rgba(120, 135, 160, 0.38)");
    fl.addColorStop(1, "rgba(120, 135, 160, 0.1)");
    ctx.fillStyle = fl;
    ctx.beginPath();
    ctx.arc(x, y, c, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = Math.max(0.6, c * 0.18);
    ctx.beginPath();
    ctx.arc(x, y, c * 0.92, Math.PI * 0.1, Math.PI * 0.8);
    ctx.stroke();
  }
  // Terminator: the lower right falls into shadow.
  const term = ctx.createRadialGradient(cx - r * 0.5, cy - r * 0.5, r * 0.9, cx - r * 0.5, cy - r * 0.5, r * 2);
  term.addColorStop(0, "rgba(40, 55, 90, 0)");
  term.addColorStop(1, "rgba(40, 55, 90, 0.45)");
  ctx.fillStyle = term;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
}
