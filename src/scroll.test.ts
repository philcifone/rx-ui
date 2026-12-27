import { describe, expect, it } from 'vitest';
import { within } from './scroll';

describe('a scroll', () => {
  const box = { scrollTop: 480, scrollHeight: 958, clientHeight: 285 };

  it('stops at the ends of the pane, never past them', () => {
    expect(within(box, 100)).toBe(100);
    expect(within(box, 229)).toBe(193);
    expect(within(box, -900)).toBe(-480);
  });

  it('is none in a pane with nothing to scroll', () => {
    expect(within({ scrollTop: 0, scrollHeight: 200, clientHeight: 285 }, 60)).toBe(0);
  });
});
