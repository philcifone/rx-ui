import { expect, test } from 'vitest';
import { count } from './words';

const step = { one: 'step', many: 'steps' };

test('one is singular, the rest plural', () => {
  expect([0, 1, 2].map((n) => count(n, step))).toEqual(['0 steps', '1 step', '2 steps']);
});
