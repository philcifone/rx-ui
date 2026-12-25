import { describe, expect, it } from 'vitest';
import { addPiece, copyPiece, dropUnused, freeName, joinLists, listsOf, type Lists, type Naming } from './lists';

const coat: Lists = {
  masks: [{ name: 'Sky' }, { name: 'Coat', op: [{ shape: 'mask', mode: 'subtract', mask: 1 }] }],
  pieces: [{ mask: 2, center: [0.3, 0.4], copy: [{ offset: [0.2, 0.1] }] }],
};
const pieceMask = (piece: number): Naming['mask'] => ({ op: [{ shape: 'piece', mode: 'add', piece, which: 'original' }] });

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
    expect(moved({ piece: 1, mask: pieceMask(1) })).toMatchObject({ piece: 2, mask: { op: [{ piece: 2, which: 'original' }] } });
  });

  it('adds a piece with an empty outline and a name of its own', () => {
    const one = addPiece({}, 'Cutout');
    expect(one).toEqual({ lists: { masks: [{ name: 'Cutout', op: [] }], pieces: [{ mask: 1, center: [0.5, 0.5] }] }, piece: 1 });
    const two = addPiece(one.lists, 'Cutout');
    expect(two.piece).toBe(2);
    expect(two.lists.masks?.[1].name).toBe('Cutout 2');
    expect(two.lists.pieces?.[1].mask).toBe(2);
    expect(freeName('Cutout', two.lists.masks)).toBe('Cutout 3');
  });

  it('copies a piece onto the same outline, apart from the first', () => {
    const { lists, piece } = copyPiece(coat, 1);
    expect(piece).toBe(2);
    expect(lists.masks).toHaveLength(2);
    expect(lists.pieces?.[1]).toEqual(lists.pieces?.[0]);
    lists.pieces![1].copy![0].offset[0] = 0.9;
    expect(coat.pieces![0].copy![0].offset[0]).toBe(0.2);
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
    const { lists, users } = dropUnused(l, [{ piece: 3 }, { mask: pieceMask(3) }, {}]);
    // The outline nothing was drawn in goes with its piece; Coat stays.
    expect(lists.masks?.map((m) => m.name)).toEqual(['Coat', 'Hat']);
    expect(lists.masks?.[1].op).toEqual([{ shape: 'mask', mode: 'add', mask: 1 }]);
    expect(lists.pieces).toEqual([{ mask: 2, center: [0, 0] }]);
    expect(users).toEqual([{ piece: 1 }, { mask: pieceMask(1) }, {}]);
  });

  it('keeps a piece only a mask follows, and changes nothing without need', () => {
    const users = [{ mask: pieceMask(1) }];
    expect(dropUnused({ ...coat, masks: [{ name: 'Sky', op: [] }, coat.masks![1]] }, users).users).toBe(users);
  });
});
