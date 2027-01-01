import { expect, test } from 'vitest';
import { exports } from '../package.json';
import { file, GROUPS, LATER } from '../gallery/catalog';

const pieces = GROUPS.flatMap((g) => g.pieces);

test('every component the package exports is in the gallery, or listed as still to come', () => {
  const shown = new Set([...pieces.flatMap((p) => p.from ?? []), ...LATER.map((l) => `rx-ui/${l.name}.svelte`)]);
  const all = Object.keys(exports).filter((k) => k.endsWith('.svelte')).map((k) => k.replace('.', 'rx-ui'));
  expect(all.filter((k) => !shown.has(k))).toEqual([]);
  expect([...shown].filter((k) => !all.includes(k))).toEqual([]);
});

test('every piece shown has its demo', () => {
  const demos = Object.keys(import.meta.glob('../gallery/demos/*.svelte')).map((f) => f.match(/([^/]+)\.svelte$/)![1]);
  expect(demos.sort()).toEqual(pieces.map((p) => file(p.name)).sort());
});
