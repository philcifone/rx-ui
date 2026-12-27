// A phone's keyboard and the field being typed in. The browser brings a field
// just into sight above the keyboard, but iOS lays its own keys (the arrows and
// the check) over the page there, right on top of it. So while the keyboard is
// up, the page is lifted by what the field is short of.
//
// Called once, as the app starts. A field that shows more under itself while it
// is typed in says how much, in pixels: `data-room="96"`.

/** What iOS's own keys cover above the keyboard, and a little air. */
const ROOM = 76;
/** Less than this is a browser bar coming or going, not a keyboard. */
const KEYBOARD = 150;
/** Kept clear at the top when there is not room for everything. */
const TOP = 12;

/**
 * How far up to move a field that lies from `top` to `bottom`, with `room`
 * needed under it, for what shows of the page: from `from` to `to`.
 */
export function liftFor(field: { top: number; bottom: number }, room: number, seen: { from: number; to: number }): number {
  const short = field.bottom + room - seen.to;
  return Math.max(0, Math.min(short, field.top - seen.from - TOP));
}

const typedIn = (e: Element | null): e is HTMLElement =>
  e instanceof HTMLTextAreaElement ||
  (e instanceof HTMLElement && e.isContentEditable) ||
  (e instanceof HTMLInputElement && !/^(range|checkbox|radio|color|file|button|submit|reset|image|hidden)$/.test(e.type));

/** Keep the field being typed in clear of the keyboard. Returns what stops it. */
export function clearOfKeyboard(): () => void {
  const vv = window.visualViewport;
  if (!vv) return () => {};
  let moved: HTMLElement | null = null;
  const put = (el: HTMLElement | null, by: number) => {
    if (moved && (moved !== el || !by)) moved.style.translate = '';
    moved = el && by ? el : null;
    if (!moved) return;
    moved.style.transition = matchMedia('(prefers-reduced-motion: reduce)').matches ? '' : 'translate 0.2s ease-out';
    moved.style.translate = `0 ${-by}px`;
  };
  /** How far `el` is moved at this moment, part of the way there too. */
  const now = (el: HTMLElement) => parseFloat(getComputedStyle(el).translate.split(' ')[1] ?? '0') || 0;

  const look = () => {
    const field = document.activeElement;
    // Zoomed in by two fingers, less of the page shows with no keyboard.
    const up = document.documentElement.clientHeight - vv.height * vv.scale > KEYBOARD;
    if (!up || !typedIn(field)) return put(null, 0);
    // A dialog lies over the page and does not move with it.
    const el = field.closest<HTMLElement>('dialog[open], [popover]:popover-open') ?? document.body;
    const r = field.getBoundingClientRect();
    const by = now(el);
    const room = ROOM + (Number(field.dataset.room) || 0);
    put(el, Math.round(liftFor({ top: r.top - by, bottom: r.bottom - by }, room, { from: vv.offsetTop, to: vv.offsetTop + vv.height })));
  };
  // A field that takes over from another: the first one's leaving comes before.
  const later = () => setTimeout(look, 0);
  vv.addEventListener('resize', look);
  vv.addEventListener('scroll', look);
  document.addEventListener('focusin', later);
  document.addEventListener('focusout', later);
  return () => {
    put(null, 0);
    vv.removeEventListener('resize', look);
    vv.removeEventListener('scroll', look);
    document.removeEventListener('focusin', later);
    document.removeEventListener('focusout', later);
  };
}
