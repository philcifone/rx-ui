<script lang="ts">
  // Where the app's messages stand (NoticeCard): at the foot of the window, one over
  // another, above whatever bars are there (`over`, a selector) and above every page.
  // One in the app; a window that has something of its own to say while it is open
  // has one too, as the page under it can be seen and not pressed.
  import type { Snippet } from 'svelte';
  import { footRoom } from './footroom';

  interface Props {
    /** The bars it must not cover: `[data-foot]`. */
    over?: string;
    /** Changes with each message, to be drawn over a window opened since the last. */
    raise?: unknown;
    children: Snippet;
  }
  let { over, raise, children }: Props = $props();

  let dock = $state<HTMLElement>();
  let room = $state(0);

  function measure() {
    room = over ? footRoom([...document.querySelectorAll(over)].map((e) => e.getBoundingClientRect()), innerHeight) : 0;
  }

  $effect(() => {
    void raise;
    if (!dock) return;
    // A popover is drawn over an open window, if it was opened after it.
    if (dock.matches(':popover-open')) dock.hidePopover();
    dock.showPopover();
    measure();
  });
  // Bars come and go and slide while a message stands.
  $effect(() => {
    if (!over) return;
    const t = setInterval(() => dock?.childElementCount && measure(), 250);
    return () => clearInterval(t);
  });
</script>

<svelte:window onresize={measure} />

<div class="dock" popover="manual" bind:this={dock} style:--room="{room}px">{@render children()}</div>

<style>
  .dock {
    position: fixed;
    inset: auto 0 calc(12px + max(var(--room), env(safe-area-inset-bottom)));
    margin: 0 auto;
    width: min(480px, calc(100vw - 24px));
    padding: 0;
    border: 0;
    background: none;
    color: var(--fg);
    overflow: visible;
    display: flex;
    flex-direction: column;
    gap: 10px;
    pointer-events: none;
    transition: bottom 0.2s ease-out;
  }

  .dock > :global(*) {
    pointer-events: auto;
  }

  @media (prefers-reduced-motion: reduce) {
    .dock {
      transition: none;
    }
  }
</style>
