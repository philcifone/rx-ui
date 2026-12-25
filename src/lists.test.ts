import { describe, expect, it } from 'vitest';
import { addPiece, copyPieces, dropUnused, freeName, joinLists, listsOf, partsIn, pileOf, usable, usersOf, withPile, type Lists, type Naming } from './lists';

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
    expect(partsIn([{ shape: 'mask', mode: 'add', mask: 1 }], l)[1]).toMatchObject({ original: true });
  });

  it('counts the steps that show a mask, through a piece or another mask too', () => {
    expect(usersOf(1, [pieceStep, {}, { mask: { op: [{ shape: 'mask', mode: 'add', mask: 1 }] } }], l)).toBe(2);
    expect(usersOf(2, [{ pieces: [1] }], l)).toBe(1);
    expect(usersOf(3, [{ pieces: [1] }], l)).toBe(0);
  });
  const pieceStep: Naming = { mask: pieceMask(1) };

  it('offers no mask to itself, nor to one it uses, nor an empty one', () => {
    expect(usable(l)).toEqual({ masks: [1, 2], pieces: [1] });
    expect(usable(l, 1)).toEqual({ masks: [], pieces: [] });
    expect(usable(l, 2)).toEqual({ masks: [1], pieces: [] });
  });
});
