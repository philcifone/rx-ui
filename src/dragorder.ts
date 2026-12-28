// Where a dragged row of the edited list goes, and what it is held over: the
// rules alone, for dragrows.ts to ask each frame.
//
// The list is blocks: loose steps, and groups holding theirs (one level). The
// row's own gap is in the list too, where it would land. Each frame the row is
// compared with its gap's neighbors only, and moves by one place at most; the
// list is laid out again and asked again. A neighbor is passed once the row is
// beyond the far edge of its middle half, and the middle itself is where a step
// is held to group the two. Passing moves the neighbor to the row's other side,
// well away from it, so nothing swaps back and forth.

export interface Span {
  top: number;
  bottom: number;
}
export type Block =
  | ({ kind: 'step'; id: string } & Span)
  | ({
      kind: 'group';
      id: string;
      /** A setlist's: nothing goes in or comes out. */
      locked: boolean;
      head: Span;
      steps: ({ id: string } & Span)[];
    } & Span);

/** A step or a whole group. */
export interface Held {
  kind: 'step' | 'group';
  id: string;
}

/** A place in the list: how many of the other steps are above it, and the group
 *  it is in. */
export interface Place {
  at: number;
  group?: string;
}

const mid = (s: Span) => (s.top + s.bottom) / 2;
/** The middle half of a row: held there, a step groups with it. */
const middle = (s: Span): [number, number] => {
  const quarter = (s.bottom - s.top) / 4;
  return [s.top + quarter, s.bottom - quarter];
};
const count = (b: Block) => (b.kind === 'step' ? 1 : b.steps.length);

/**
 * What the row at `row` does next, its gap being where `blocks` has `held`:
 * move the gap `to` another place, or rest `over` a step or a group it can be
 * grouped with, or neither. `past`: the place is over a group's edge, and the row
 * this many pixels beyond it (see crosswait.ts).
 */
export function next(blocks: Block[], held: Held, row: Span): { to?: Place; over?: Held; past?: number } {
  const i = blocks.findIndex((b) => (b.kind === held.kind && b.id === held.id) || (b.kind === 'group' && held.kind === 'step' && b.steps.some((s) => s.id === held.id)));
  if (i < 0) return {};
  const mine = blocks[i];
  const y = mid(row);
  let at = blocks.slice(0, i).reduce((n, b) => n + count(b), 0);

  if (mine.kind === 'group' && held.kind === 'step') {
    // In a group: past its steps, and out over its edges.
    const j = mine.steps.findIndex((s) => s.id === held.id);
    at += j;
    const [above, below] = [mine.steps[j - 1], mine.steps[j + 1]];
    if (below ? y > mid(below) : false) return { to: { at: at + 1, group: mine.id } };
    if (above ? y < mid(above) : false) return { to: { at: at - 1, group: mine.id } };
    if (!mine.locked && !below && y > mine.bottom) return { to: { at }, past: y - mine.bottom };
    if (!mine.locked && !above && y < mine.top) return { to: { at }, past: mine.top - y };
    return {};
  }

  const [up, down] = [blocks[i - 1], blocks[i + 1]];
  /** Passed whole: by a group, and a setlist's group by anything. The row's
   *  leading edge says so, for either may be tall. */
  const whole = (b: Block) => held.kind === 'group' || (b.kind === 'group' && b.locked);
  if (down) {
    if (whole(down)) {
      if (row.bottom > mid(down)) return { to: { at: at + count(down) } };
    } else {
      const [a, b] = middle(down.kind === 'group' ? down.head : down);
      if (y > b) return down.kind === 'group' ? { to: { at, group: down.id }, past: y - b } : { to: { at: at + 1 } };
      if (y >= a) return { over: { kind: down.kind, id: down.id } };
    }
  }
  if (up) {
    if (whole(up)) {
      if (row.top < mid(up)) return { to: { at: at - count(up) } };
    } else if (up.kind === 'group') {
      if (y < up.bottom) return { to: { at, group: up.id }, past: up.bottom - y };
    } else {
      const [a, b] = middle(up);
      if (y < a) return { to: { at: at - 1 } };
      if (y <= b) return { over: { kind: 'step', id: up.id } };
    }
  }
  return {};
}

/** What the rules need of an app's step. */
export interface Ordered {
  uid: string;
  group?: string;
}

/** `steps` with the held step or group at `to`, as a new list. */
export function arrange<T extends Ordered>(steps: T[], held: Held, to: Place): T[] {
  const mine = steps.filter((s) => (held.kind === 'step' ? s.uid === held.id : s.group === held.id));
  const rest = steps.filter((s) => !mine.includes(s));
  const moved = held.kind === 'group' ? mine : mine.map((s) => regroup(s, to.group));
  return [...rest.slice(0, to.at), ...moved, ...rest.slice(to.at)];
}

/** `steps` with `uid` the last of `group`. */
export function append<T extends Ordered>(steps: T[], uid: string, group: string): T[] {
  const rest = steps.filter((s) => s.uid !== uid);
  const at = rest.map((s) => s.group).lastIndexOf(group) + 1;
  return at ? arrange(steps, { kind: 'step', id: uid }, { at, group }) : steps;
}

/** `steps` with `uid` just under the loose step `target`, ready to be grouped with it. */
export function under<T extends Ordered>(steps: T[], uid: string, target: string): T[] {
  const at = steps.filter((s) => s.uid !== uid).findIndex((s) => s.uid === target) + 1;
  return at ? arrange(steps, { kind: 'step', id: uid }, { at }) : steps;
}

function regroup<T extends Ordered>(s: T, group: string | undefined): T {
  if (s.group === group) return s;
  const { group: _was, ...rest } = s;
  return (group ? { ...rest, group } : rest) as T;
}
