import { describe, expect, it } from 'vitest';
import { LEVEL, invert, mapLine, mapPoint, matrix3d, mul, scaled, spinMatrix, tiltMatrix, turnTilt, type Tilt } from './tilt';

const TILT = { angle: 3.5, vertical: -20, horizontal: 12 };

describe('tiltMatrix', () => {
  it('is the engine\'s', () => {
    // glitchrx-core's tilt.rs has a test with these same numbers.
    const m = tiltMatrix(TILT, 3000, 2000);
    const want = [
      [0, 0, -63.4074, -201.5349],
      [3000, 0, 3303.8495, -42.341],
      [700, 1500, 536.4205, 1519.3519],
    ];
    for (const [x, y, wx, wy] of want) {
      const [gx, gy] = mapPoint(m, x, y);
      expect(gx).toBeCloseTo(wx, 3);
      expect(gy).toBeCloseTo(wy, 3);
    }
  });

  it('changes nothing when level', () => {
    const [x, y] = mapPoint(tiltMatrix(LEVEL, 300, 200), 40, 70);
    expect(x).toBeCloseTo(40, 9);
    expect(y).toBeCloseTo(70, 9);
  });

  it('leaves no corner of the frame empty', () => {
    for (const t of [TILT, { angle: 45, vertical: 0, horizontal: 0 }, { angle: -10, vertical: 100, horizontal: -60 }]) {
      const back = invert(tiltMatrix(t, 200, 300))!;
      for (const [x, y] of [[0, 0], [200, 0], [200, 300], [0, 300]]) {
        const [px, py] = mapPoint(back, x, y);
        expect(px).toBeGreaterThan(-1e-6);
        expect(px).toBeLessThan(200 + 1e-6);
        expect(py).toBeGreaterThan(-1e-6);
        expect(py).toBeLessThan(300 + 1e-6);
      }
    }
  });

  it('turns with the photo', () => {
    // Tilting then turning is turning then the turned tilt: exactly for one
    // tilt, and within a pixel here with both.
    const [w, h] = [300, 200];
    const off = (t: Tilt) => {
      const a = mul(spinMatrix(1, { w, h }), tiltMatrix(t, w, h));
      const b = mul(tiltMatrix(turnTilt(t, 1), h, w), spinMatrix(1, { w, h }));
      const [p, q] = [mapPoint(a, 70, 30), mapPoint(b, 70, 30)];
      return Math.hypot(p[0] - q[0], p[1] - q[1]);
    };
    expect(off({ angle: 3.5, vertical: -20, horizontal: 0 })).toBeLessThan(1e-6);
    expect(off({ angle: 3.5, vertical: 0, horizontal: 12 })).toBeLessThan(1e-6);
    expect(off(TILT)).toBeLessThan(1);
    expect(turnTilt(turnTilt(TILT, 1), -1)).toEqual(TILT);
  });
});

it('draws at another scale', () => {
  const m = tiltMatrix(TILT, 300, 200);
  const [x, y] = mapPoint(m, 100, 50);
  const [sx, sy] = mapPoint(scaled(m, 0.5), 50, 25);
  expect(sx).toBeCloseTo(x / 2, 9);
  expect(sy).toBeCloseTo(y / 2, 9);
  expect(matrix3d([[2, 0, 0], [0, 2, 0], [0, 0, 2]])).toBe('matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)');
});

it('takes a line there and back', () => {
  const m = tiltMatrix(TILT, 300, 200);
  const l = mapLine(invert(m)!, mapLine(m, [10, 20, 30, 190]));
  [10, 20, 30, 190].forEach((v, i) => expect(l[i]).toBeCloseTo(v, 6));
});

describe('quarter turns', () => {
  it('puts a turned picture back on the origin', () => {
    const at = (n: number, x: number, y: number) =>
      spinMatrix(n, { w: 300, h: 200 }).slice(0, 2).map((r) => r[0] * x + r[1] * y + r[2]);
    // The top left corner goes clockwise round the turned picture.
    expect(at(0, 0, 0)).toEqual([0, 0]);
    expect(at(1, 0, 0)).toEqual([200, 0]);
    expect(at(2, 0, 0)).toEqual([300, 200]);
    expect(at(-1, 0, 0)).toEqual([0, 300]);
    // The far corner stays inside.
    expect(at(1, 300, 200)).toEqual([0, 300]);
    expect(at(3, 300, 200)).toEqual([200, 0]);
  });
});
