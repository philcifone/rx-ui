// A drag whose end never came. A finger that lifts always says so, except when
// the phone goes to another app in the middle: the page is put to sleep, and
// may hear nothing, or only a pointercancel, which the drags here do not
// believe (iOS sends one too when it takes a touch for a scroll, and the touch
// goes on). What was in the hand then stays on the screen, and no press is
// taken any more.
//
// So while something is held, it is put back when the page is left, and when
// another first finger (or the mouse) comes down: the one before is gone.

/** Call `back` if the hold ends unheard. Returns what stops listening; call it
 *  when the hold ends as it should. */
export function ifLost(back: () => void): () => void {
  const hidden = () => document.visibilityState === 'hidden' && back();
  // Ahead of the page's own, so this press already finds nothing held. The
  // press that began the hold is past the window by now.
  const down = (e: PointerEvent) => e.isPrimary && back();
  document.addEventListener('visibilitychange', hidden);
  window.addEventListener('pagehide', back);
  window.addEventListener('pointerdown', down, true);
  return () => {
    document.removeEventListener('visibilitychange', hidden);
    window.removeEventListener('pagehide', back);
    window.removeEventListener('pointerdown', down, true);
  };
}
