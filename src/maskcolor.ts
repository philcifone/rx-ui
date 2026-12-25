// The picture a mask part reads (a brightness range, a color range), and the
// colors in it, compared as the engine does (glitchrx-core's
// `mask/color.rs`): in OKLab (Bjorn Ottosson, 2020), where equal steps look
// equal, by hue and by lightness apart.

import type { ColorPin } from './mask';

/** How much light each 8-bit sRGB value stands for. */
const LINEAR = Float64Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});

/** An sRGB color as OKLab lightness (0 to 1), chroma, and hue in turns. */
export function oklch(r: number, g: number, b: number): [number, number, number] {
  const [lr, lg, lb] = [LINEAR[r], LINEAR[g], LINEAR[b]];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const light = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const turn = Math.atan2(bb, a) / (2 * Math.PI);
  return [light, Math.hypot(a, bb), turn < 0 ? turn + 1 : turn];
}

/** Below this chroma a color starts to count as a gray, which has no hue. */
const GRAY = 0.03;
/** How gray a color is, 0 to 1: where it is 1 only its light counts. */
export const grayness = (rgb: readonly [number, number, number]): number => ramp((GRAY - oklch(...rgb)[1]) / 0.012);

/** Widths of the fades past a span's ends: of light, and of hue in turns. */
const LIGHT_FADE = 0.035;
const HUE_FADE = 0.02;
const ramp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** How far around its color a new pin goes, as half a span. */
const NEW_HUE = 0.05;
const NEW_LIGHT = 0.24;
/** The most colors in one part (the engine's limit). */
export const MAX_COLORS = 6;

const round4 = (v: number) => Math.round(v * 10000) / 10000;

/** A pin on the color `rgb`, found at `at`; as wide as `like`, if given. */
export function pinOn(rgb: [number, number, number], at: [number, number], like?: ColorPin): ColorPin {
  const [light, , hue] = oklch(...rgb);
  return { rgb, at, hue: [round4(hue), like?.hue[1] ?? NEW_HUE], light: [round4(ramp(light)), like?.light[1] ?? NEW_LIGHT] };
}

/** A pin widened by a drag `far` along its way, 0 to 1. */
export function widened(p: ColorPin, far: number): ColorPin {
  const t = ramp(far);
  return { ...p, hue: [p.hue[0], round4(0.01 + t * 0.3)], light: [p.light[0], round4(0.08 + t * 0.6)] };
}

/** A picture's pixels (R, G, B, A bytes), for the parts that read one. */
export class Picture {
  private planes: { light: Float32Array; chroma: Float32Array; hue: Float32Array } | null = null;
  private levels: Float32Array | null = null;
  /** The last color part drawn from it. */
  private last: { key: string; v: Float32Array } | null = null;

  constructor(
    readonly w: number,
    readonly h: number,
    private readonly rgba: ArrayLike<number>,
  ) {}

  /** Its brightness, 0 to 1 a pixel. */
  brightness(): Float32Array {
    if (this.levels) return this.levels;
    const p = this.rgba;
    const v = new Float32Array(this.w * this.h);
    for (let i = 0, k = 0; i < v.length; i++, k += 4) v[i] = (0.2126 * p[k] + 0.7152 * p[k + 1] + 0.0722 * p[k + 2]) / 255;
    return (this.levels = v);
  }

  /** The color at a share of the picture: the mean of the few pixels there,
   *  so a speck of noise is not what is picked. */
  colorAt(x: number, y: number): [number, number, number] {
    const mid = (v: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(v * n)));
    const [cx, cy] = [mid(x, this.w), mid(y, this.h)];
    const sum = [0, 0, 0];
    let n = 0;
    for (let j = Math.max(0, cy - 1); j <= Math.min(this.h - 1, cy + 1); j++) {
      for (let i = Math.max(0, cx - 1); i <= Math.min(this.w - 1, cx + 1); i++, n++) {
        for (let c = 0; c < 3; c++) sum[c] += this.rgba[(j * this.w + i) * 4 + c];
      }
    }
    return [Math.round(sum[0] / n), Math.round(sum[1] / n), Math.round(sum[2] / n)];
  }

  /** How well each pixel matches any of the pins, the best one counting. */
  matching(pins: ColorPin[]): Float32Array {
    // Where a pin was picked does not matter to the mask.
    const key = JSON.stringify(pins.map(({ at: _, ...p }) => p));
    if (this.last?.key === key) return this.last.v;
    const { light, chroma, hue } = (this.planes ??= this.split());
    const v = new Float32Array(light.length);
    for (const p of pins) {
      const own = oklch(...p.rgb)[1];
      const gray = ramp((GRAY - own) / 0.012);
      const least = Math.max(0.015, own * 0.3);
      const [[lm, lh], [hm, hh]] = [p.light, p.hue];
      for (let i = 0; i < v.length; i++) {
        const off = Math.abs(light[i] - lm);
        if (off >= lh + LIGHT_FADE) continue;
        let fits = 0;
        if (gray < 1) {
          // The short way round the circle.
          let d = Math.abs(hue[i] - hm);
          if (d > 0.5) d = 1 - d;
          fits += ramp((hh + HUE_FADE - d) / HUE_FADE) * ramp((chroma[i] - least) / 0.015) * (1 - gray);
        }
        if (gray > 0) fits += ramp((0.035 - chroma[i]) / 0.012) * gray;
        fits *= ramp((lh + LIGHT_FADE - off) / LIGHT_FADE);
        if (fits > v[i]) v[i] = fits;
      }
    }
    this.last = { key, v };
    return v;
  }

  private split() {
    const n = this.w * this.h;
    const [light, chroma, hue] = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
    const p = this.rgba;
    for (let i = 0, k = 0; i < n; i++, k += 4) [light[i], chroma[i], hue[i]] = oklch(p[k], p[k + 1], p[k + 2]);
    return { light, chroma, hue };
  }
}
