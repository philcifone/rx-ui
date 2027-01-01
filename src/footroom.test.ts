import { expect, test } from 'vitest';
import { footRoom } from './footroom';

test('nothing at the foot', () => {
  expect(footRoom([], 800)).toBe(0);
  // A bar somewhere else is not in the way.
  expect(footRoom([{ top: 0, bottom: 44 }], 800)).toBe(0);
});

test('bars stand on one another, in any order', () => {
  const line = { top: 770, bottom: 800 };
  const keys = { top: 700, bottom: 769 };
  expect(footRoom([line], 800)).toBe(30);
  expect(footRoom([keys, line], 800)).toBe(100);
});

test('a hidden one and an opened drawer do not count', () => {
  expect(footRoom([{ top: 0, bottom: 0 }], 800)).toBe(0);
  expect(footRoom([{ top: 300, bottom: 800 }], 800)).toBe(0);
});

test('one partly below the window counts for what shows', () => {
  expect(footRoom([{ top: 780, bottom: 830 }], 800)).toBe(20);
});

test('a bar floating just over another is one of them', () => {
  expect(footRoom([{ top: 797, bottom: 858 }, { top: 869, bottom: 900 }], 900)).toBe(103);
  // Something further up is not.
  expect(footRoom([{ top: 700, bottom: 800 }, { top: 869, bottom: 900 }], 900)).toBe(31);
});
