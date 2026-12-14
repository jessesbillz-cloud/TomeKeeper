/**
 * The snowman, rebuilt (Dec 2026) in the "lit and alive" style Jesse asked
 * for after the flat cartoon cast read as cheesy: shapes are shaded as real
 * volumes — light from the upper left, cool shadow lower right, a contact
 * shadow on the snow — and he acts instead of just standing there.
 *
 * His routine loops every ~12 s (offset per seed so two never sync):
 *   idle breathing and sway → tips his hat with a little bow → blinks →
 *   hops with squash-and-stretch and a puff of snow on landing → waves.
 *
 * No outlines: edges come from the shading. Generic snowman (top hat,
 * carrot, coal, scarf) — no pipe, no button nose, nothing character-specific.
 */

const SNOW_LIGHT = "#ffffff";
const SNOW_MID = "#e6eef8";
const SNOW_DARK = "#9fb3cc";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
/** 0→1→0 over [a, d], rising a→b, holding b→c, falling c→d. */
function pulse(x: number, a: number, b: number, c: number, d: number) {
  if (x <= a || x >= d) return 0;
  if (x < b) return ease((x - a) / (b - a));
  if (x <= c) return 1;
  return 1 - ease((x - c) / (d - c));
}

/** A lit ball: highlight upper-left, cool shadow lower-right, soft rim. */
function snowBall(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
) {
  const r = Math.max(rx, ry);
  const g = ctx.createRadialGradient(
    cx - rx * 0.38,
    cy - ry * 0.42,
    r * 0.05,
    cx - rx * 0.1,
    cy - ry * 0.1,
    r * 1.25,
  );
  g.addColorStop(0, SNOW_LIGHT);
  g.addColorStop(0.45, SNOW_MID);
  g.addColorStop(1, SNOW_DARK);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cool rim light from behind on the lower-right edge.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  const rim = ctx.createRadialGradient(
    cx - rx * 0.25,
    cy - ry * 0.25,
    r * 0.8,
    cx - rx * 0.25,
    cy - ry * 0.25,
    r * 1.3,
  );
  rim.addColorStop(0, "rgba(190, 220, 255, 0)");
  rim.addColorStop(1, "rgba(190, 220, 255, 0.55)");
  ctx.fillStyle = rim;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
  ctx.restore();
}

/** Glossy coal lump with a specular dot. */
function coal(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, sy = 1) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, "#4b4b55");
  g.addColorStop(1, "#0b0b10");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * sy, 0, 0, Math.PI * 2);
  ctx.fill();
  if (sy > 0.5) {
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.arc(x - r * 0.35, y - r * 0.35 * sy, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * A twig arm through `pts` (shoulder → [elbow →] hand), with two little
 * fingers forking off the end.
 */
function stickArm(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<readonly [number, number]>,
  w: number,
) {
  const [sx, sy] = pts[pts.length - 2];
  const [hx, hy] = pts[pts.length - 1];
  ctx.save();
  ctx.lineCap = "round";
  // Shadow side, then lit side offset up-left: reads as a round twig.
  for (const [col, off, lw] of [
    ["#3d2614", 0, w],
    ["#7a5230", -w * 0.22, w * 0.5],
  ] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.lineJoin = "round";
    ctx.beginPath();
    pts.forEach(([px, py], i) =>
      i === 0 ? ctx.moveTo(px + off, py + off) : ctx.lineTo(px + off, py + off),
    );
    // Fingers fork off the last third.
    const ang = Math.atan2(hy - sy, hx - sx);
    const len = Math.hypot(hx - sx, hy - sy) * 0.28;
    for (const da of [-0.6, 0.55]) {
      const bx = hx - Math.cos(ang) * len * 0.35;
      const by = hy - Math.sin(ang) * len * 0.35;
      ctx.moveTo(bx + off, by + off);
      ctx.lineTo(
        bx + Math.cos(ang + da) * len + off,
        by + Math.sin(ang + da) * len + off,
      );
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Black top hat with a red band and a sprig of holly. Brim centred at 0,0. */
function topHat(ctx: CanvasRenderingContext2D, u: number) {
  const bw = 15 * u; // brim half-width
  const cw = 9.5 * u; // crown half-width
  const ch = 17 * u; // crown height

  // Brim (under side darker).
  const bg = ctx.createLinearGradient(0, -2 * u, 0, 2.5 * u);
  bg.addColorStop(0, "#3a3a46");
  bg.addColorStop(1, "#060608");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(0, 0, bw, 3.2 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crown: lit down the left third like a cylinder.
  const cg = ctx.createLinearGradient(-cw, 0, cw, 0);
  cg.addColorStop(0, "#15151b");
  cg.addColorStop(0.3, "#4a4a58");
  cg.addColorStop(0.55, "#22222b");
  cg.addColorStop(1, "#050507");
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(-cw, -0.5 * u);
  ctx.lineTo(-cw * 0.94, -ch);
  ctx.lineTo(cw * 0.94, -ch);
  ctx.lineTo(cw, -0.5 * u);
  ctx.ellipse(0, -0.5 * u, cw, 2.2 * u, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  // Top.
  ctx.fillStyle = "#2c2c36";
  ctx.beginPath();
  ctx.ellipse(0, -ch, cw * 0.94, 2 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  // Red band, shaded the same way.
  const rg = ctx.createLinearGradient(-cw, 0, cw, 0);
  rg.addColorStop(0, "#7f1020");
  rg.addColorStop(0.3, "#e0354a");
  rg.addColorStop(1, "#5a0a16");
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(-cw, -1 * u);
  ctx.lineTo(-cw * 0.98, -5 * u);
  ctx.lineTo(cw * 0.98, -5 * u);
  ctx.lineTo(cw, -1 * u);
  ctx.closePath();
  ctx.fill();

  // Holly: two leaves and three berries on the band.
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(-cw * 0.45, -3 * u);
    ctx.rotate(s * 0.7 - 0.3);
    const lg = ctx.createLinearGradient(0, -1.6 * u, 0, 1.6 * u);
    lg.addColorStop(0, "#3fae5c");
    lg.addColorStop(1, "#14532d");
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(4 * u, 0, 4.2 * u, 1.6 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const [bx, by] of [
    [-0.45, -3.4],
    [-0.25, -2.3],
    [-0.6, -2.0],
  ]) {
    const x = bx * cw;
    const y = by * u;
    const g = ctx.createRadialGradient(x - 0.4 * u, y - 0.4 * u, 0.1 * u, x, y, 1.5 * u);
    g.addColorStop(0, "#ff8a8a");
    g.addColorStop(1, "#9f1239");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 1.4 * u, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draw the snowman. Anchored at (x, ground); `h` ≈ height to the top of the
 * hat. `dir` is the way he faces (+1 right). `seed` offsets his routine.
 */
export function drawSnowman(
  ctx: CanvasRenderingContext2D,
  x: number,
  ground: number,
  h: number,
  t: number,
  dir: 1 | -1,
  seed = 0,
) {
  const u = h / 104;
  const cyc = (t + seed * 3.7) % 12;

  // --- choreography ------------------------------------------------------
  const tip = pulse(cyc, 2.0, 2.55, 3.9, 4.5); // hat raised
  const reach = pulse(cyc, 1.7, 2.2, 4.2, 4.8); // arm up to the hat
  const bow = pulse(cyc, 2.3, 2.7, 3.6, 4.1);
  const wave = pulse(cyc, 8.8, 9.2, 10.4, 10.8);
  const blink =
    (t + seed) % 3.7 < 0.13 || (cyc > 5.2 && cyc < 5.33) ? 0.12 : 1;

  // Hop: anticipation squash → stretch in the air → land squash → settle.
  let lift = 0;
  let squash = 0; // + squashed, − stretched
  if (cyc >= 6.6 && cyc < 8.2) {
    const p = (cyc - 6.6) / 1.6;
    if (p < 0.18) squash = 0.12 * ease(p / 0.18);
    else if (p < 0.6) {
      const q = (p - 0.18) / 0.42;
      lift = Math.sin(q * Math.PI) * 16 * u;
      squash = -0.1 * Math.sin(q * Math.PI);
    } else if (p < 0.75) squash = 0.14 * Math.sin(((p - 0.6) / 0.15) * Math.PI);
    else squash = 0.04 * Math.sin(((p - 0.75) / 0.25) * Math.PI * 2) * (1 - (p - 0.75) / 0.25);
  }
  const breathe = Math.sin(t * 2.1 + seed) * 0.012;
  const sy = 1 - squash + breathe;
  const sx = 1 + squash * 0.7 - breathe * 0.5;
  const sway = Math.sin(t * 1.3 + seed) * 0.025;

  // --- contact shadow (shrinks while he's in the air) --------------------
  const shadowK = 1 - Math.min(0.5, lift / (40 * u));
  const sg = ctx.createRadialGradient(x, ground, 0, x, ground, 30 * u * shadowK);
  sg.addColorStop(0, `rgba(20, 30, 60, ${0.45 * shadowK})`);
  sg.addColorStop(1, "rgba(20, 30, 60, 0)");
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(x, ground, 30 * u * shadowK, 6 * u * shadowK, 0, 0, Math.PI * 2);
  ctx.fill();

  // Puff of snow when he lands.
  if (cyc > 7.55 && cyc < 8.5) {
    const k = (cyc - 7.55) / 0.95;
    for (let i = 0; i < 7; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const spread = (6 + i * 2.6) * u * (0.3 + k);
      const px = x + side * spread;
      const py = ground - (2 + (i % 3) * 2) * u * k - 2 * u;
      ctx.fillStyle = `rgba(235, 243, 255, ${0.7 * (1 - k)})`;
      ctx.beginPath();
      ctx.arc(px, py, (2 + (i % 3)) * u * (0.6 + k * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- body (squash/stretch about the feet) ------------------------------
  ctx.save();
  ctx.translate(x, ground - lift);
  ctx.rotate(sway);
  ctx.scale(sx, sy);

  const b0 = -21 * u;
  const b1 = -52 * u;
  const headDrop = bow * 3 * u;
  const hy = -76 * u + headDrop;
  const headX = dir * bow * 2.5 * u;

  // Back arm (the waving one) goes behind the body.
  const backShoulder: [number, number] = [-dir * 13 * u, b1 - 1 * u];
  const waveAng = Math.sin(t * 10) * 0.35 * wave;
  const restHand: [number, number] = [-dir * 30 * u, b1 + 9 * u];
  const upHand: [number, number] = [
    -dir * (26 + Math.sin(waveAng) * 6) * u,
    b1 - (26 + Math.cos(waveAng) * 2) * u,
  ];
  const bh: [number, number] = [
    restHand[0] + (upHand[0] - restHand[0]) * wave,
    restHand[1] + (upHand[1] - restHand[1]) * wave,
  ];
  stickArm(ctx, [backShoulder, bh], 2.6 * u);

  // Ambient occlusion where the balls meet, drawn under the upper ball.
  snowBall(ctx, 0, b0, 23 * u, 21.5 * u);
  const ao = (yy: number, rr: number) => {
    const g = ctx.createRadialGradient(0, yy, 0, 0, yy, rr);
    g.addColorStop(0, "rgba(70, 95, 140, 0.45)");
    g.addColorStop(1, "rgba(70, 95, 140, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, yy, rr, rr * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  ao(-38 * u, 15 * u);
  snowBall(ctx, 0, b1, 16.5 * u, 15.5 * u);
  ao(-66 * u + headDrop * 0.6, 11 * u);

  // Coal buttons follow the curve of the middle ball.
  for (const k of [-7, 0, 7]) {
    coal(ctx, dir * 2.5 * u * Math.cos((k / 16) * 1.2), b1 + k * u, 1.9 * u);
  }

  // Head.
  snowBall(ctx, headX, hy, 12.5 * u, 12 * u);

  // Scarf: a wrapped band with a hanging, fluttering tail.
  const scarfY = hy + 10.5 * u;
  const sgr = ctx.createLinearGradient(0, scarfY - 3 * u, 0, scarfY + 4 * u);
  sgr.addColorStop(0, "#ef4458");
  sgr.addColorStop(1, "#8a1022");
  ctx.fillStyle = sgr;
  ctx.beginPath();
  ctx.ellipse(headX * 0.6, scarfY, 13.5 * u, 4 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(-dir * 6 * u + headX * 0.5, scarfY + 1.5 * u);
  ctx.rotate(dir * (0.12 + Math.sin(t * 3.1 + seed) * 0.1 + lift / (60 * u)));
  const tg = ctx.createLinearGradient(-3 * u, 0, 3 * u, 0);
  tg.addColorStop(0, "#c81e36");
  tg.addColorStop(1, "#7a0d1d");
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(-3 * u, 0);
  ctx.lineTo(3 * u, 0);
  ctx.lineTo(3.4 * u, 15 * u);
  ctx.lineTo(-2.6 * u, 15.5 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillRect(-2.9 * u, 5 * u, 6 * u, 1.6 * u);
  ctx.fillRect(-2.8 * u, 9.5 * u, 6.2 * u, 1.6 * u);
  // Fringe.
  ctx.strokeStyle = "#7a0d1d";
  ctx.lineWidth = 0.9 * u;
  for (let i = 0; i < 4; i++) {
    const fx = -2.4 * u + i * 1.8 * u;
    ctx.beginPath();
    ctx.moveTo(fx, 15.2 * u);
    ctx.lineTo(fx + Math.sin(t * 6 + i) * 0.6 * u, 18 * u);
    ctx.stroke();
  }
  ctx.restore();

  // Face, turned slightly toward where he faces.
  const fx = headX + dir * 2 * u;
  for (const s of [-1, 1]) coal(ctx, fx + s * 4 * u, hy - 2.5 * u, 1.8 * u, blink);
  // Smile of coal, a little wider mid-wave.
  const smileW = 6 + wave * 1.2;
  for (let k = 0; k < 5; k++) {
    const a = Math.PI * (0.22 + (k * 0.56) / 4);
    coal(
      ctx,
      fx + Math.cos(a) * smileW * u,
      hy + 1.5 * u + Math.sin(a) * 3.8 * u,
      1.05 * u,
    );
  }
  // Rosy cheeks.
  for (const s of [-1, 1]) {
    const cg = ctx.createRadialGradient(fx + s * 7 * u, hy + 2 * u, 0, fx + s * 7 * u, hy + 2 * u, 3.2 * u);
    cg.addColorStop(0, "rgba(255, 120, 140, 0.45)");
    cg.addColorStop(1, "rgba(255, 120, 140, 0)");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(fx + s * 7 * u, hy + 2 * u, 3.2 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  // Carrot: a shaded cone with growth rings.
  ctx.save();
  ctx.translate(fx + dir * 0.5 * u, hy + 0.2 * u);
  ctx.scale(dir, 1);
  const cgr = ctx.createLinearGradient(0, -2 * u, 0, 2 * u);
  cgr.addColorStop(0, "#ffb26b");
  cgr.addColorStop(0.45, "#f97316");
  cgr.addColorStop(1, "#9a3412");
  ctx.fillStyle = cgr;
  ctx.beginPath();
  ctx.moveTo(0, -2.2 * u);
  ctx.quadraticCurveTo(8 * u, -0.8 * u, 14 * u, 0.8 * u);
  ctx.quadraticCurveTo(8 * u, 1.8 * u, 0, 2.2 * u);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(124, 45, 18, 0.55)";
  ctx.lineWidth = 0.5 * u;
  for (const rx of [3.5, 6.5, 9.5]) {
    ctx.beginPath();
    ctx.moveTo(rx * u, -1.6 * u + rx * 0.14 * u);
    ctx.lineTo(rx * u + 0.6 * u, 1.6 * u - rx * 0.05 * u);
    ctx.stroke();
  }
  ctx.restore();

  // Hat: sits on the head; tipping lifts it up and forward off the brow.
  const hatX = headX + dir * tip * 5 * u;
  const hatY = hy - 9.5 * u - tip * 9 * u;
  ctx.save();
  ctx.translate(hatX, hatY);
  ctx.rotate(-0.08 * dir + dir * tip * 0.45);
  topHat(ctx, u);
  ctx.restore();

  // Front arm: rests out to the side, reaches up to the brim to tip the hat.
  const frontShoulder: [number, number] = [dir * 13 * u, b1 - 1 * u];
  const rest: [number, number] = [dir * 31 * u, b1 + 6 * u];
  // Reaching for the brim, the arm bends out at the elbow and comes back in
  // above the head, so the twig never crosses his face.
  const atHat: [number, number] = [hatX + dir * 13 * u, hatY + 0.5 * u];
  const lerp = (a: [number, number], b: [number, number], k: number): [number, number] => [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
  ];
  const elbowRest = lerp(frontShoulder, rest, 0.5);
  const elbowUp: [number, number] = [dir * 30 * u, b1 - 17 * u];
  const elbow = lerp(elbowRest, elbowUp, reach);
  const fh = lerp(rest, atHat, reach);
  stickArm(ctx, [frontShoulder, elbow, fh], 2.8 * u);

  ctx.restore();

  // Glints in the snow of his body — tiny, twinkling.
  for (let i = 0; i < 3; i++) {
    const tw = Math.max(0, Math.sin(t * 2.3 + i * 2.1 + seed));
    if (tw < 0.6) continue;
    const gx = x + (-10 + i * 9) * u;
    const gy = ground - lift - (14 + i * 17) * u;
    ctx.fillStyle = `rgba(255,255,255,${(tw - 0.6) * 2})`;
    ctx.beginPath();
    ctx.arc(gx, gy, 0.9 * u, 0, Math.PI * 2);
    ctx.fill();
  }
}
