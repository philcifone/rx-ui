import { describe, expect, it } from 'vitest';
import { CROSS_MS, CROSS_PX, CrossWait, SCROLLED_MS } from './crosswait';

describe('crossing a group\'s edge', () => {
  it('takes a moment held past it', () => {
    const w = new CrossWait();
    expect(w.may('out', 3, false, 1000)).toBe(false);
    expect(w.may('out', 5, false, 1000 + CROSS_MS - 1)).toBe(false);
    expect(w.may('out', 5, false, 1000 + CROSS_MS)).toBe(true);
  });

  it('is at once well past it', () => {
    expect(new CrossWait().may('out', CROSS_PX, false, 0)).toBe(true);
  });

  it('never flickers under a finger that trembles on the edge', () => {
    const w = new CrossWait();
    let crossed = 0;
    // In and out every frame for two seconds: neither is ever held.
    for (let t = 0; t < 2000; t += 16) {
      if (t % 32) w.reset();
      else if (w.may('out', 2, false, t)) crossed++;
    }
    expect(crossed).toBe(0);
  });

  it('takes longer when the list scrolled there by itself', () => {
    const w = new CrossWait();
    w.may('out', 3, true, 0);
    // The list stands still meanwhile, which does not shorten it.
    expect(w.may('out', 3, false, CROSS_MS)).toBe(false);
    expect(w.may('out', 3, false, SCROLLED_MS)).toBe(true);
  });

  it('starts over for another place', () => {
    const w = new CrossWait();
    w.may('a', 1, false, 0);
    expect(w.may('b', 1, false, CROSS_MS)).toBe(false);
    expect(w.may('b', 1, false, 2 * CROSS_MS)).toBe(true);
  });
});
