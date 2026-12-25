// Straighten and perspective on the page: where they move the picture, so the
// crop screen can show it as a slider moves, without asking the server, and
// so what lies on the photo (glitchRx's masks) can move with it.
//
// The arithmetic is rx-develop's (photoRx's crates/rx-develop, geometry.rs,
// which says why it is so): a turned or tilted camera seen through its lens is
// a 3 x 3 matrix, K R K^-1, and the picture is enlarged just enough to fill
// its frame. The perspective goes first, then the turn. The tests hold it to
// numbers the engine gave.

/** A 3 x 3 matrix, row by row. */
export type Mat = number[][];

/** Degrees clockwise (-45 to 45), and tilts of -100 to 100. */
export interface Tilt {
  angle: number;
  vertical: number;
  horizontal: number;
}

export const LEVEL: Tilt = { angle: 0, vertical: 0, horizontal: 0 };

export const isLevel = (t: Tilt): boolean => !t.angle && !t.vertical && !t.horizontal;

/** The strongest tilt: the camera pointed 30 degrees up, down or sideways. */
const MAX_TILT = 30;

/** The product `a * b`: of a point, `b` acts first. */
export function mul(a: Mat, b: Mat): Mat {
  return a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));
}

/** The inverse by the adjugate; null when there is none. */
export function invert(m: Mat): Mat | null {
  const c = (r0: number, r1: number, c0: number, c1: number) => m[r0][c0] * m[r1][c1] - m[r0][c1] * m[r1][c0];
  const adj = [
    [c(1, 2, 1, 2), -c(0, 2, 1, 2), c(0, 1, 1, 2)],
    [-c(1, 2, 0, 2), c(0, 2, 0, 2), -c(0, 1, 0, 2)],
    [c(1, 2, 0, 1), -c(0, 2, 0, 1), c(0, 1, 0, 1)],
  ];
  const det = m[0][0] * adj[0][0] + m[0][1] * adj[1][0] + m[0][2] * adj[2][0];
  if (Math.abs(det) < 1e-12) return null;
  return adj.map((row) => row.map((v) => v / det));
}

/** Where `m` takes (x, y), with the projective divide. */
export function mapPoint(m: Mat, x: number, y: number): [number, number] {
  const w = m[2][0] * x + m[2][1] * y + m[2][2];
  return [(m[0][0] * x + m[0][1] * y + m[0][2]) / w, (m[1][0] * x + m[1][1] * y + m[1][2]) / w];
}

/** The largest share (at most 1) of the half-frame `hw` x `hh` that lies
 *  inside the four-cornered `quad` when centred on `at`: each corner is
 *  pushed out from there until it meets an edge. */
function fit(quad: [number, number][], at: [number, number], hw: number, hh: number): number {
  let t = 1;
  quad.forEach((a, i) => {
    const b = quad[(i + 1) % 4];
    // The edge's outward normal: the side away from the centre.
    let n = [b[1] - a[1], a[0] - b[0]];
    let d = n[0] * a[0] + n[1] * a[1];
    if (n[0] * at[0] + n[1] * at[1] > d) {
      n = [-n[0], -n[1]];
      d = -d;
    }
    const room = d - (n[0] * at[0] + n[1] * at[1]);
    const reach = Math.abs(n[0]) * hw + Math.abs(n[1]) * hh;
    if (reach > 0) t = Math.min(t, room / reach);
  });
  return Math.max(t, 1e-3);
}

/** One warp (the perspective, or the turn): from a pixel of the result back
 *  to the picture's. */
function sampling({ angle, vertical, horizontal }: Tilt, w: number, h: number): Mat {
  const turn = (deg: number) => [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
  const [sv, cv] = turn((vertical / 100) * MAX_TILT);
  const [sh, ch] = turn((horizontal / 100) * MAX_TILT);
  const [sa, ca] = turn(angle);
  const rx = [[1, 0, 0], [0, cv, -sv], [0, sv, cv]];
  const ry = [[ch, 0, sh], [0, 1, 0], [-sh, 0, ch]];
  const rz = [[ca, -sa, 0], [sa, ca, 0], [0, 0, 1]];
  const r = mul(rz, mul(ry, rx));
  // Seen through the lens: its focal length is the photo's long side.
  const f = Math.max(w, h);
  const lens = (m: Mat) => mul([[f, 0, 0], [0, f, 0], [0, 0, 1]], mul(m, [[1 / f, 0, 0], [0, 1 / f, 0], [0, 0, 1]]));
  const there = lens(r);
  // A rotation's inverse is its transpose.
  const back = lens([0, 1, 2].map((i) => [0, 1, 2].map((j) => r[j][i])));
  const [hw, hh] = [w / 2, h / 2];
  const quad = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => mapPoint(there, x, y));
  const at = mapPoint(there, 0, 0);
  const t = fit(quad, at, hw, hh);
  return mul([[1, 0, hw], [0, 1, hh], [0, 0, 1]], mul(back, [[t, 0, -t * hw + at[0]], [0, t, -t * hh + at[1]], [0, 0, 1]]));
}

/** From a pixel of a `w` x `h` picture to where it lies when tilted. */
export function tiltMatrix(t: Tilt, w: number, h: number): Mat {
  const back = mul(sampling({ ...t, angle: 0 }, w, h), sampling({ ...LEVEL, angle: t.angle }, w, h));
  // No setting in range flattens the picture.
  return invert(back) ?? [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
}

/** `n` quarter turns clockwise of a picture this size, back onto (0, 0). */
export function spinMatrix(n: number, { w, h }: { w: number; h: number }): Mat {
  const turns = [
    [[1, 0, 0], [0, 1, 0]],
    [[0, -1, h], [1, 0, 0]],
    [[-1, 0, w], [0, -1, h]],
    [[0, 1, 0], [-1, 0, w]],
  ];
  return [...turns[((n % 4) + 4) % 4], [0, 0, 1]];
}

/** The same picture drawn `s` times as large. */
export const scaled = (m: Mat, s: number): Mat => mul([[s, 0, 0], [0, s, 0], [0, 0, 1]], mul(m, [[1 / s, 0, 0], [0, 1 / s, 0], [0, 0, 1]]));

/** A 3 x 3 matrix as CSS: a 4 x 4 one with the z row and column left alone,
 *  listed by columns: x, y, z, then the constants. Its last number is made 1,
 *  as browsers want it. */
export function matrix3d(mat: Mat): string {
  const m = mat.map((row) => row.map((v) => v / mat[2][2]));
  const css = [m[0][0], m[1][0], 0, m[2][0], m[0][1], m[1][1], 0, m[2][1], 0, 0, 1, 0, m[0][2], m[1][2], 0, m[2][2]];
  return `matrix3d(${css.join(',')})`;
}

/**
 * A tilt after a quarter turn of the photo, clockwise (1) or back (-1). A tilt
 * is a camera's, so turning the photo turns it: clockwise, vertical v becomes
 * horizontal v, and horizontal h vertical -h. The angle stays. With both set
 * it is not quite the same picture, as the two are not done at once: a pixel
 * in three hundred, at a strong tilt.
 */
export function turnTilt(t: Tilt, dir: 1 | -1): Tilt {
  // `0 -` and not `-`: there is no -0 in a setlist.
  return dir === 1
    ? { angle: t.angle, vertical: 0 - t.horizontal, horizontal: t.vertical }
    : { angle: t.angle, vertical: t.horizontal, horizontal: 0 - t.vertical };
}

// Guided upright: lines drawn along edges that should be straight. They are
// kept in the level photo's pixels, so they stay on their edges as it moves.

/** A line: x1, y1, x2, y2. */
export type Line = [number, number, number, number];

/** A line through `m`. */
export const mapLine = (m: Mat, l: Line): Line => [...mapPoint(m, l[0], l[1]), ...mapPoint(m, l[2], l[3])];

/** The most lines kept; a new one past it replaces the oldest. */
export const MAX_LINES = 4;
