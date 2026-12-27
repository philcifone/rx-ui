import { describe, expect, it } from 'vitest';
import type { Mask, MaskOp } from './mask';
import { drawMask } from './maskdraw';
import { addPiece, copyPieces, dropUnused, freeName, LISTS, savedLists, joinLists, listsOf, partsIn, pileOf, unlinkMask, saveMask, listedAs, usable, useOf, usedOnce, usersOf, withPile, type Lists, type Naming } from './lists';

const coat: Lists = {
  masks: [{ name: 'Sky' }, { name: 'Coat', op: [{ shape: 'mask', mode: 'subtract', mask: 1 }] }],
  pieces: [{ mask: 2, center: [0.3, 0.4], copy: [{ offset: [0.2, 0.1] }] }],
};
const pieceMask = (piece: number): Naming['mask'] => ({ op: [{ shape: 'piece', mode: 'add', piece, which: 'original' }] });
/** Three pieces, with one, two and one copies, told apart by their offsets. */
const three: Lists = {
  masks: [{ name: 'A' }, { name: 'B' }, { name: 'C' }],
  pieces: [
    { mask: 1, center: [0, 0], copy: [{ offset: [0.1, 0] }] },
    { mask: 2, center: [0, 0], copy: [{ offset: [0.2, 0] }, { offset: [0.3, 0] }] },
    { mask: 3, center: [0, 0], copy: [{ offset: [0.4, 0] }] },
  ],
};

describe('lists', () => {
  it('leaves empty lists out', () => {
    expect(listsOf({ masks: [], pieces: [] })).toEqual({});
    expect(listsOf(null)).toEqual({});
  });

  it('joins two setlists, and what comes still names its own', () => {
    const { lists, moved } = joinLists(coat, coat);
    expect(lists.masks?.map((m) => m.name)).toEqual(['Sky', 'Coat', 'Sky', 'Coat']);
    expect(lists.masks?.[3].op).toEqual([{ shape: 'mask', mode: 'subtract', mask: 3 }]);
    expect(lists.pieces?.map((p) => p.mask)).toEqual([2, 4]);
    expect(moved({ pieces: [1], order: [[1, 1]], mask: pieceMask(1) })).toMatchObject({ pieces: [2], order: [[2, 1]], mask: { op: [{ piece: 2, which: 'original' }] } });
  });

  it('adds a piece with an outline and a name of its own, and a copy in its place', () => {
    const one = addPiece({}, 'Mask', []);
    expect(one).toEqual({ lists: { masks: [{ name: 'Mask', op: [] }], pieces: [{ mask: 1, center: [0.5, 0.5], copy: [{ offset: [0, 0] }] }] }, piece: 1 });
    const two = addPiece(one.lists, 'Mask', []);
    expect(two.piece).toBe(2);
    expect(two.lists.masks?.[1].name).toBe('Mask 2');
    expect(two.lists.pieces?.[1].mask).toBe(2);
    expect(freeName('Mask', two.lists.masks)).toBe('Mask 3');
  });

  it('copies a step\'s pieces onto the same outlines, apart from the first', () => {
    const { lists, step } = copyPieces(three, { pieces: [3, 1], order: [[1, 1], [3, 1]], mask: pieceMask(1) });
    expect(step).toEqual({ pieces: [4, 5], order: [[5, 1], [4, 1]], mask: pieceMask(1) });
    expect(lists.pieces?.map((p) => p.mask)).toEqual([1, 2, 3, 3, 1]);
    lists.pieces![4].copy![0].offset[0] = 0.9;
    expect(three.pieces![0].copy![0].offset[0]).toBe(0.1);
    expect(copyPieces(three, {}).lists).toBe(three);
  });

  it('drops a piece nothing names, and every number after it follows', () => {
    const l: Lists = {
      masks: [{ name: 'Empty', op: [] }, { name: 'Coat', op: [{ shape: 'linear', mode: 'add', from: [0, 0], to: [1, 1] }] }, { name: 'Hat', op: [{ shape: 'mask', mode: 'add', mask: 2 }] }],
      pieces: [
        { mask: 1, center: [0, 0] },
        { mask: 2, center: [0, 0] },
        { mask: 3, center: [0, 0] },
      ],
    };
    // A step with the third, and a group whose mask follows it too.
    const { lists, users } = dropUnused(l, [{ pieces: [3], order: [[3, 1]] }, { mask: pieceMask(3) }, {}]);
    // The outline nothing was drawn in goes with its piece; Coat stays.
    expect(lists.masks?.map((m) => m.name)).toEqual(['Coat', 'Hat']);
    expect(lists.masks?.[1].op).toEqual([{ shape: 'mask', mode: 'add', mask: 1 }]);
    expect(lists.pieces).toEqual([{ mask: 2, center: [0, 0] }]);
    expect(users).toEqual([{ pieces: [1], order: [[1, 1]] }, { mask: pieceMask(1) }, {}]);
  });

  it('keeps a piece only a mask follows, and changes nothing without need', () => {
    const users = [{ mask: pieceMask(1) }];
    expect(dropUnused({ ...coat, masks: [{ name: 'Sky', op: [] }, coat.masks![1]] }, users).users).toBe(users);
  });
});

describe("a step's pile of copies", () => {
  const xs = (p: { offset: number[] }[]) => p.map((c) => c.offset[0]);

  it('lies piece by piece, or in the order given, the unnamed on top', () => {
    expect(xs(pileOf(three, { pieces: [1, 2] }))).toEqual([0.1, 0.2, 0.3]);
    expect(xs(pileOf(three, { pieces: [2, 1], order: [[2, 2], [1, 1]] }))).toEqual([0.3, 0.1, 0.2]);
    expect(pileOf(three, {})).toEqual([]);
  });

  it('goes back as it lay, whatever the order', () => {
    const step = { pieces: [1, 2, 3] };
    const pile = pileOf(three, step);
    const turned = [pile[2], pile[3], pile[0], pile[1]];
    const next = withPile(three, step, turned);
    expect(next.order).toEqual([[2, 1], [3, 1], [1, 1], [2, 2]]);
    expect(pileOf(next.lists, next)).toEqual(turned);
    expect(withPile(three, step, pile)).toEqual({ lists: three, pieces: [1, 2, 3] });
  });

  it('lets go of a piece whose last copy is gone', () => {
    const step = { pieces: [1, 2, 3] };
    const { lists, ...left } = withPile(three, step, pileOf(three, step).filter((c) => c.piece !== 2));
    expect(left).toEqual({ pieces: [1, 3] });
    const { users, lists: after } = dropUnused(lists, [left]);
    expect(users).toEqual([{ pieces: [1, 2] }]);
    expect(xs(pileOf(after, users[0]))).toEqual([0.1, 0.4]);
  });
});

describe('what uses what', () => {
  const l: Lists = {
    masks: [
      { name: 'Sky', op: [{ shape: 'brightness', mode: 'add', low: 0.5, high: 1, soft: 0 }] },
      { name: 'Coat', op: [{ shape: 'mask', mode: 'subtract', mask: 1 }] },
      { name: 'Empty' },
    ],
    pieces: [{ mask: 2, center: [0.3, 0.4] }],
  };

  it('finds every part inside, which read the photo itself', () => {
    expect(partsIn([{ shape: 'piece', mode: 'add', piece: 1 }], l).map((o) => o.shape)).toEqual(['piece', 'mask', 'brightness']);
    // A named mask reads what it says; a piece is cut from the photo itself.
    expect(partsIn([{ shape: 'mask', mode: 'add', mask: 1 }], l)[1]).not.toHaveProperty('original');
    expect(partsIn([{ shape: 'piece', mode: 'add', piece: 1 }], l)[2]).toMatchObject({ original: true });
  });

  it('counts the steps that show a mask, through a piece or another mask too', () => {
    expect(useOf(1, [pieceStep, {}, { mask: { op: [{ shape: 'mask', mode: 'add', mask: 1 }] } }], l)).toEqual({ steps: 2, any: true });
    expect(useOf(2, [{ pieces: [1] }], l).steps).toBe(1);
    expect(useOf(1, [], l)).toEqual({ steps: 0, any: true });
    expect(useOf(3, [{ pieces: [1] }], l)).toEqual({ steps: 0, any: false });
  });
  const pieceStep: Naming = { mask: pieceMask(1) };

  it('names those that show a mask, and says when it is on one step alone', () => {
    const step = (mask?: Mask): Naming => (mask ? { mask } : {});
    const users = [step({ op: [{ shape: 'mask', mode: 'add', mask: 2 }] }), step({ op: [{ shape: 'mask', mode: 'add', mask: 2 }] }), step()];
    const lists: Lists = { masks: l.masks };
    expect(usersOf(2, users, lists)).toEqual(users.slice(0, 2));
    expect([usedOnce(2, users, lists), usedOnce(2, users.slice(1), lists), usedOnce(2, users.slice(2), lists)]).toEqual([false, true, false]);
    // A piece cut out with it needs it too.
    expect(usedOnce(l.pieces![0].mask, [step({ op: [{ shape: 'mask', mode: 'add', mask: l.pieces![0].mask }] })], l)).toBe(false);
  });

  it('offers no mask to itself, nor to one it uses, nor an empty one', () => {
    expect(usable(l)).toEqual({ masks: [1, 2], pieces: [1] });
    expect(usable(l, 1)).toEqual({ masks: [], pieces: [] });
    expect(usable(l, 2)).toEqual({ masks: [1], pieces: [] });
  });
});

describe("a step's own mask and the list", () => {
  const at = { x: 0, y: 0, w: 24, h: 16 };
  const rect: MaskOp = { shape: 'rect', mode: 'add', center: [0.4, 0.5], size: [0.5, 0.3] };
  const hole: MaskOp = { shape: 'rect', mode: 'subtract', center: [0.5, 0.5], size: [0.2, 0.2] };
  const limit: MaskOp = { shape: 'linear', mode: 'intersect', from: [0.2, 0], to: [0.9, 0] };
  const drawn = (lists: Lists, mask: Naming['mask']) => [...drawMask(mask!, at, at, at, { lists }).v].map((v) => Math.round(v * 1e6) / 1e6);
  const masks: Record<string, Mask> = { plain: { op: [rect, hole] }, 'painted out': { invert: true, op: [{ ...rect, mode: 'subtract' as const }] } };

  for (const [name, mask] of Object.entries(masks)) {
    it(`covers the same once saved, and once it is unlinked: ${name}`, () => {
      const saved = saveMask({}, mask);
      expect(listedAs(saved.mask)).toBe(1);
      expect(drawn(saved.lists, saved.mask)).toEqual(drawn({}, mask));
      const cut = unlinkMask(saved.lists, saved.mask, 0);
      expect(cut.mask).toEqual(mask);
      expect(cut.number).toBeUndefined();
    });

    it(`covers the same cut loose from among other parts: ${name}`, () => {
      const { lists } = saveMask({}, mask);
      const use: MaskOp = { shape: 'mask', mode: 'add', mask: 1 };
      for (const op of [[use, limit], [rect, { ...use, mode: 'subtract' as const }], [{ ...use, grow: 0.05 }]]) {
        const was = drawn(lists, { op });
        const cut = JSON.parse(JSON.stringify(unlinkMask(lists, { op }, op.findIndex((o) => o.shape === 'mask')))) as ReturnType<typeof unlinkMask>;
        expect(drawn(cut.lists, cut.mask)).toEqual(was);
        // And no longer follows the one in the list.
        cut.lists.masks![0].op = [];
        expect(drawn(cut.lists, cut.mask)).toEqual(was);
      }
    });
  }

  it('reads the original in lists saved before a part could say', () => {
    const range: MaskOp = { shape: 'brightness', mode: 'add', low: 0, high: 1, soft: 0 };
    const masks = [{ name: 'Sky', op: [range, rect] }, { name: 'Empty' }];
    expect(savedLists({ masks })).toEqual({ masks: [{ name: 'Sky', op: [{ ...range, original: true }, rect] }, { name: 'Empty' }] });
    expect(savedLists({ masks, lists_version: LISTS })).toEqual({ masks });
    expect(savedLists(null)).toEqual({});
  });

  it('keeps what a part reads, in the list too', () => {
    const op: MaskOp[] = [{ shape: 'brightness', mode: 'add', low: 0, high: 1, soft: 0 }];
    expect(saveMask({}, { op }, 'Sky').lists.masks).toEqual([{ name: 'Sky', op }]);
  });

  it('says where a mask went when others are taken out', () => {
    const l: Lists = { masks: [{ name: 'Empty' }, { name: 'Coat', op: [rect] }] };
    const { lists, number } = dropUnused(l, []);
    expect(lists.masks!.map((m) => m.name)).toEqual(['Coat']);
    expect([number(1), number(2)]).toEqual([0, 1]);
  });
});
