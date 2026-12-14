/**
 * The karate hero for the Dec 26 wreck (see ./wreck.ts) — an original
 * character: clean-shaven, short dark hair, red headband, black gi with a
 * black belt, bare feet. Drawn in the snowman's lit style: no outlines,
 * shaded volumes lit from the upper left, a soft contact shadow.
 *
 * A pose is a set of joint angles. Angles are in degrees from straight down,
 * positive = toward the way he faces. Shins and forearms bend from their
 * thigh / upper arm. Poses blend with `mixPose`, so moves are smooth.
 */

export interface Pose {
  /** Lean of the torso (+ forward). */
  lean: number;
  /** Near leg (the kicking one) and far leg: thigh angle, knee bend. */
  hipN: number;
  kneeN: number;
  hipF: number;
  kneeF: number;
  /** Near and far arm: shoulder angle, elbow bend. */
  shN: number;
  elN: number;
  shF: number;
  elF: number;
  /** Head nod (+ chin down). */
  nod: number;
}

export const POSES = {
  stand: { lean: 2, hipN: 4, kneeN: 4, hipF: -4, kneeF: 4, shN: 12, elN: 20, shF: -8, elF: 18, nod: 0 },
  crouch: { lean: 18, hipN: 55, kneeN: 95, hipF: -10, kneeF: 80, shN: 55, elN: 95, shF: 35, elF: 100, nod: 4 },
  guard: { lean: 8, hipN: 22, kneeN: 30, hipF: -18, kneeF: 22, shN: 45, elN: 105, shF: 30, elF: 110, nod: 0 },
  runA: { lean: 18, hipN: 45, kneeN: 40, hipF: -30, kneeF: 70, shN: -35, elN: 70, shF: 45, elF: 80, nod: 0 },
  runB: { lean: 18, hipN: -30, kneeN: 70, hipF: 45, kneeF: 40, shN: 45, elN: 80, shF: -35, elF: 70, nod: 0 },
  chamber: { lean: -18, hipN: 95, kneeN: 115, hipF: -4, kneeF: 12, shN: 50, elN: 100, shF: 25, elF: 110, nod: 0 },
  roundhouse: { lean: -32, hipN: 98, kneeN: 0, hipF: -6, kneeF: 6, shN: -45, elN: 30, shF: 70, elF: 40, nod: -4 },
  chopUp: { lean: -6, hipN: 28, kneeN: 28, hipF: -24, kneeF: 18, shN: 165, elN: -25, shF: 40, elF: 100, nod: 0 },
  chopDown: { lean: 24, hipN: 32, kneeN: 40, hipF: -26, kneeF: 22, shN: 75, elN: 0, shF: -20, elF: 60, nod: 6 },
  jumpKick: { lean: -22, hipN: 100, kneeN: 0, hipF: -40, kneeF: 100, shN: 120, elN: 10, shF: -70, elF: 20, nod: -6 },
  tuck: { lean: 10, hipN: 70, kneeN: 110, hipF: 60, kneeF: 110, shN: 40, elN: 90, shF: 30, elF: 90, nod: 0 },
  nod: { lean: 0, hipN: 3, kneeN: 3, hipF: -3, kneeF: 3, shN: 4, elN: 10, shF: -4, elF: 10, nod: 22 },
  walkA: { lean: 4, hipN: 22, kneeN: 10, hipF: -18, kneeF: 30, shN: -18, elN: 20, shF: 18, elF: 20, nod: 0 },
  walkB: { lean: 4, hipN: -18, kneeN: 30, hipF: 22, kneeF: 10, shN: 18, elN: 20, shF: -18, elF: 20, nod: 0 },
} satisfies Record<string, Pose>;

export function mixPose(a: Pose, b: Pose, k: number): Pose {
  const m = (x: number, y: number) => x + (y - x) * k;
  return {
    lean: m(a.lean, b.lean),
    hipN: m(a.hipN, b.hipN),
    kneeN: m(a.kneeN, b.kneeN),
    hipF: m(a.hipF, b.hipF),
    kneeF: m(a.kneeF, b.kneeF),
    shN: m(a.shN, b.shN),
    elN: m(a.elN, b.elN),
    shF: m(a.shF, b.shF),
    elF: m(a.elF, b.elF),
    nod: m(a.nod, b.nod),
  };
}

const GI = "#1d1d24";
const GI_LIT = "#4a4a58";
const SKIN = "#d9a07a";
const SKIN_LIT = "#f2c39c";
const BAND = "#dc2626";
const HAIR = "#2a1a10";

type P = [number, number];
const D2R = Math.PI / 180;
/** End of a bone from `o`, `len` long, at `deg` from straight down. */
const bone = (o: P, len: number, deg: number): P => [
  o[0] + Math.sin(deg * D2R) * len,
  o[1] + Math.cos(deg * D2R) * len,
];

/** A rounded, lit limb: shadow stroke, then a lit stroke nudged up-left. */
function shadedLimb(
  ctx: CanvasRenderingContext2D,
  pts: readonly P[],
  w: number,
  base: string,
  lit: string,
) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = base;
  ctx.lineWidth = w;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.strokeStyle = lit;
  ctx.globalAlpha *= 0.55;
  ctx.lineWidth = w * 0.42;
  ctx.beginPath();
  pts.forEach(([x, y], i) =>
    i ? ctx.lineTo(x - w * 0.16, y - w * 0.16) : ctx.moveTo(x - w * 0.16, y - w * 0.16),
  );
  ctx.stroke();
  ctx.globalAlpha /= 0.55;
}

function ball(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, base: string, lit: string) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.1);
  g.addColorStop(0, lit);
  g.addColorStop(1, base);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export interface HeroLook {
  /** Feet on this line unless `air` lifts him. */
  ground: number;
  /** Lift above the ground (jumping / falling), px. */
  air: number;
  /** A whoosh arc behind the kicking foot, 0..1. */
  whoosh: number;
  /** Squash on landing, 0..1. */
  squash: number;
}

/**
 * Draw him with his feet on `look.ground` (lowest foot planted), centred on
 * x, `h` tall when standing, facing `dir`.
 */
export function drawHero(
  ctx: CanvasRenderingContext2D,
  x: number,
  h: number,
  dir: 1 | -1,
  pose: Pose,
  t: number,
  look: HeroLook,
) {
  const u = h / 100;
  const thigh = 22 * u;
  const shin = 22 * u;
  const upper = 15 * u;
  const fore = 14 * u;
  const torso = 31 * u;

  // Skeleton in his own frame: x forward, y down, pelvis at the origin.
  const pelvis: P = [0, 0];
  const lean = pose.lean;
  const neck = bone(pelvis, torso, 180 + lean);
  const hipN: P = [1.5 * u, 0];
  const hipF: P = [-1.5 * u, 0];
  const kneeN = bone(hipN, thigh, pose.hipN);
  const footN = bone(kneeN, shin, pose.hipN - pose.kneeN);
  const kneeF = bone(hipF, thigh, pose.hipF);
  const footF = bone(kneeF, shin, pose.hipF - pose.kneeF);
  const shN = bone(neck, 2.5 * u, 90 + lean);
  const shF = bone(neck, 2.5 * u, -90 + lean);
  const elbN = bone(shN, upper, pose.shN + lean * 0.5);
  const handN = bone(elbN, fore, pose.shN + lean * 0.5 + pose.elN);
  const elbF = bone(shF, upper, pose.shF + lean * 0.5);
  const handF = bone(elbF, fore, pose.shF + lean * 0.5 + pose.elF);
  const head = bone(neck, 8.5 * u, 180 + lean + pose.nod * 0.6);

  // Plant the lowest foot on the ground.
  const low = Math.max(footN[1], footF[1]) + 1.5 * u;
  const sq = look.squash;

  // Contact shadow (shrinks with height).
  const k = Math.max(0.35, 1 - look.air / (h * 2.5));
  const sg = ctx.createRadialGradient(x, look.ground, 0, x, look.ground, 22 * u * k);
  sg.addColorStop(0, `rgba(10, 8, 20, ${0.45 * k})`);
  sg.addColorStop(1, "rgba(10, 8, 20, 0)");
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(x, look.ground, 22 * u * k, 5 * u * k, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, look.ground - look.air);
  ctx.scale(dir * (1 + sq * 0.12), 1 - sq * 0.14);
  ctx.translate(0, -low);

  // Whoosh: a faint arc swept by the kicking foot.
  if (look.whoosh > 0.01) {
    const r = Math.hypot(footN[0] - hipN[0], footN[1] - hipN[1]);
    const end = Math.atan2(footN[1] - hipN[1], footN[0] - hipN[0]);
    const g = ctx.createLinearGradient(-r, 0, r, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(1, `rgba(255,255,255,${0.55 * look.whoosh})`);
    ctx.strokeStyle = g;
    ctx.lineCap = "round";
    for (const [dr, lw] of [
      [0, 3 * u],
      [-5 * u, 1.6 * u],
      [5 * u, 1.2 * u],
    ] as const) {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(hipN[0], hipN[1], r + dr, end + 2.2, end, true);
      ctx.stroke();
    }
  }

  // Far limbs first, a shade darker.
  ctx.globalAlpha = 1;
  const far = (fn: () => void) => {
    ctx.save();
    ctx.filter = "brightness(0.72)";
    fn();
    ctx.restore();
  };
  far(() => {
    shadedLimb(ctx, [hipF, kneeF, footF], 9 * u, GI, GI_LIT);
    foot(ctx, footF, pose.hipF - pose.kneeF, u);
    shadedLimb(ctx, [shF, elbF, handF], 6.5 * u, GI, GI_LIT);
    ball(ctx, handF[0], handF[1], 2.8 * u, SKIN, SKIN_LIT);
  });

  // Torso: a tapered gi jacket with a crossed lapel and the black belt.
  ctx.save();
  ctx.translate(0, 0);
  ctx.rotate(-lean * D2R);
  const tg = ctx.createLinearGradient(-9 * u, 0, 9 * u, 0);
  tg.addColorStop(0, GI_LIT);
  tg.addColorStop(0.45, GI);
  tg.addColorStop(1, "#0b0b10");
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(-8 * u, 4 * u);
  ctx.lineTo(-10 * u, -torso + 3 * u);
  ctx.quadraticCurveTo(0, -torso - 2 * u, 10 * u, -torso + 3 * u);
  ctx.lineTo(8.5 * u, 4 * u);
  ctx.closePath();
  ctx.fill();
  // Lapel V with a sliver of chest.
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.moveTo(-2.5 * u, -torso + 1 * u);
  ctx.lineTo(3.5 * u, -torso + 1 * u);
  ctx.lineTo(1.5 * u, -torso + 10 * u);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = GI_LIT;
  ctx.lineWidth = 1.4 * u;
  ctx.beginPath();
  ctx.moveTo(-3 * u, -torso + 1 * u);
  ctx.lineTo(2 * u, -torso + 12 * u);
  ctx.lineTo(5 * u, -6 * u);
  ctx.stroke();
  // Belt and its tails.
  ctx.fillStyle = "#050507";
  ctx.fillRect(-9 * u, -3.5 * u, 18 * u, 4 * u);
  ctx.strokeStyle = "#050507";
  ctx.lineWidth = 1.8 * u;
  ctx.lineCap = "round";
  const flap = Math.sin(t * 9) * 2 * u;
  ctx.beginPath();
  ctx.moveTo(2 * u, -1 * u);
  ctx.lineTo(4 * u + flap * 0.3, 8 * u);
  ctx.moveTo(2 * u, -1 * u);
  ctx.lineTo(-1 * u - flap * 0.3, 8.5 * u);
  ctx.stroke();
  ctx.restore();

  // Head: face, short dark hair, red headband with tails streaming back.
  const [hx, hy] = head;
  ball(ctx, hx, hy, 7.2 * u, SKIN, SKIN_LIT);
  ctx.fillStyle = HAIR;
  ctx.beginPath();
  ctx.ellipse(hx - 0.8 * u, hy - 3.2 * u, 7.4 * u, 4.6 * u, -0.15, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(hx - 7.6 * u, hy - 3.6 * u, 3.6 * u, 4 * u);
  // Band.
  ctx.fillStyle = BAND;
  ctx.fillRect(hx - 7.6 * u, hy - 4.3 * u, 15 * u, 2.4 * u);
  const wave = Math.sin(t * 14) * 1.6 * u;
  ctx.strokeStyle = BAND;
  ctx.lineWidth = 1.7 * u;
  ctx.beginPath();
  ctx.moveTo(hx - 7 * u, hy - 3 * u);
  ctx.quadraticCurveTo(hx - 12 * u, hy - 3 * u + wave, hx - 16 * u, hy - 1 * u - wave);
  ctx.moveTo(hx - 7 * u, hy - 3 * u);
  ctx.quadraticCurveTo(hx - 11 * u, hy + wave, hx - 14 * u, hy + 3 * u + wave * 0.5);
  ctx.stroke();
  // Determined face, looking where he faces.
  ctx.fillStyle = "#1a0f08";
  ctx.beginPath();
  ctx.arc(hx + 3.4 * u, hy + 0.2 * u, 0.95 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1a0f08";
  ctx.lineWidth = 0.9 * u;
  ctx.beginPath();
  ctx.moveTo(hx + 1.6 * u, hy - 1.6 * u);
  ctx.lineTo(hx + 5 * u, hy - 0.9 * u);
  ctx.moveTo(hx + 2.8 * u, hy + 3.6 * u);
  ctx.lineTo(hx + 5.2 * u, hy + 3.3 * u);
  ctx.stroke();

  // Near limbs on top.
  shadedLimb(ctx, [hipN, kneeN, footN], 9.5 * u, GI, GI_LIT);
  foot(ctx, footN, pose.hipN - pose.kneeN, u);
  shadedLimb(ctx, [shN, elbN, handN], 7 * u, GI, GI_LIT);
  ball(ctx, handN[0], handN[1], 3 * u, SKIN, SKIN_LIT);

  ctx.restore();
}

/** A bare foot, toes pointing forward relative to the shin. */
function foot(ctx: CanvasRenderingContext2D, at: P, shinDeg: number, u: number) {
  ctx.save();
  ctx.translate(at[0], at[1]);
  ctx.rotate(-shinDeg * D2R);
  const g = ctx.createLinearGradient(0, -2 * u, 0, 2 * u);
  g.addColorStop(0, SKIN_LIT);
  g.addColorStop(1, SKIN);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(2.2 * u, 0.2 * u, 4.4 * u, 2 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
