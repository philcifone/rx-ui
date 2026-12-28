import { describe, expect, it } from 'vitest';
import { glowFrames, glows } from './heartbeat';

describe('the mark glows with the spikes', () => {
  it('once for each, as the line reaches it', () => {
    // A phone's line: spikes at 22 and 86 of 134 px.
    expect(glows(134, 0).map(Math.round)).toEqual([378, 1133]);
  });
  it('once beside a smush, whose line has room for one', () => {
    for (let n = 0; n < 4; n++) expect(glows(60, n)).toHaveLength(1);
  });
  it('never flashes on a long line', () => {
    for (const width of [250, 400, 900])
      for (let n = 0; n < 4; n++) {
        const at = glows(width, n);
        expect(at.length).toBeGreaterThan(0);
        for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(600);
      }
  });
  it('starts and ends unlit, in order', () => {
    const f = glowFrames(134, 1);
    expect([f[0].opacity, f.at(-1)!.opacity]).toEqual([0, 0]);
    const at = f.map((k) => k.offset!);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });
  it('stays out where no spike fits', () => {
    expect(glows(10, 0)).toEqual([]);
  });
});
