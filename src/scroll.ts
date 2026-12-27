// Bring an element into view by scrolling only its nearest scrolling box.
//
// Element.scrollIntoView() scrolls every scrollable ancestor, the page
// itself included. The app is one screen tall, but on iOS the page can
// still scroll a little (the toolbars change the viewport), so each call
// nudged the whole app up and left a blank band at the bottom that grew
// with every step added. This scrolls the step list and nothing else.

import { flushSync } from 'svelte';

const paneOf = (el: Element): HTMLElement | null => {
  let box = el.parentElement;
  while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
  return box;
};

/** Air left over a card brought to the top. */
const TOP_GAP = 8;

export function revealIn(el: Element | null | undefined, smooth = true): void {
  if (!el) return;
  const box = paneOf(el);
  if (!box) return;
  const r = el.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  // As 'nearest': down just enough to show its bottom, but never past its top.
  let dy = 0;
  if (r.bottom > b.bottom) dy = r.bottom - b.bottom;
  if (r.top - dy < b.top) dy = r.top - b.top;
  if (dy) box.scrollBy({ top: dy, behavior: smooth ? 'smooth' : 'auto' });
}

/** Make a change around `el` (a card above it folding, say) with `el` staying
 *  where it is on screen, as far as the pane can scroll. */
export function keepStill(el: Element, change: () => void): void {
  const was = el.getBoundingClientRect().top;
  change();
  flushSync();
  const box = paneOf(el);
  if (box) box.scrollTop += el.getBoundingClientRect().top - was;
}

/** As much of a scroll by `dy` as the pane can do. More must not be asked for:
 *  Safari on iOS draws a smooth scroll past the end and leaves it there, while
 *  a tap is still placed as if it had stopped, so it lands on what is above. */
export function within(box: Pick<Element, 'scrollTop' | 'scrollHeight' | 'clientHeight'>, dy: number): number {
  const end = Math.max(0, box.scrollHeight - box.clientHeight);
  return Math.min(end, Math.max(0, box.scrollTop + dy)) - box.scrollTop;
}

/** Slide the pane until `el` (a card just opened) starts at its top, or as near
 *  as the pane can scroll: at the end of a list a short card is whole on screen
 *  before that. */
export function toTop(el: Element | null | undefined): void {
  const box = el && paneOf(el);
  if (!box) return;
  const dy = within(box, el.getBoundingClientRect().top - box.getBoundingClientRect().top - TOP_GAP);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (Math.abs(dy) > 1) box.scrollBy({ top: dy, behavior: calm ? 'auto' : 'smooth' });
}
