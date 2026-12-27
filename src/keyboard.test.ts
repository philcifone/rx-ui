import { describe, expect, it } from 'vitest';
import { liftFor } from './keyboard';

describe('a field over the keyboard', () => {
  const seen = { from: 100, to: 500 };
  it('stays where there is room under it', () => expect(liftFor({ top: 300, bottom: 340 }, 76, seen)).toBe(0));
  it('goes up by what it is short of', () => expect(liftFor({ top: 450, bottom: 490 }, 76, seen)).toBe(66));
  it('never goes out at the top', () => expect(liftFor({ top: 150, bottom: 480 }, 76, seen)).toBe(38));
  it('is not pulled down', () => expect(liftFor({ top: 90, bottom: 520 }, 76, seen)).toBe(0));
});
