<script lang="ts">
  // One message, on a card that floats at the foot of the window (NoticeDock):
  // - news: something went fine. It goes by itself after a few seconds, or at a tap;
  //   a mouse resting on it holds it. `ongone` takes it away.
  // - read: something to know. It stays until OK (`onok`).
  // - bad: as read, with a red mark: something failed.
  // - wait: the app is busy. A line along its foot, moving, or filled as far as the
  //   work is (`part`).
  import type { Component, Snippet } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { fly } from 'svelte/transition';
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

  type AnyIcon = Component<{ size?: number; strokeWidth?: number }>;
  interface Props {
    kind?: 'news' | 'read' | 'bad' | 'wait';
    Icon?: AnyIcon;
    title?: string;
    detail?: string;
    /** More than words, under them. */
    children?: Snippet;
    /** How far along, 0 to 1. */
    part?: number | null;
    /** What can be done about it: Show in folder. */
    action?: { name: string; Icon?: AnyIcon; act: () => void };
    /** Keys of its own, in place of OK. */
    keys?: Snippet;
    onok?: () => void;
    ongone?: () => void;
    /** How long news stays. */
    stay?: number;
  }
  let { kind = 'news', Icon, title, detail, children, part = null, action, keys, onok, ongone, stay = 5000 }: Props = $props();

  const Mark = $derived(Icon ?? (kind === 'bad' ? TriangleAlert : undefined));
  const Act = $derived(action?.Icon);
  const still = $derived(prefersReducedMotion.current);

  let held = $state(false);
  $effect(() => {
    void [title, detail]; // other news starts its time again
    if (kind !== 'news' || held || !ongone) return;
    const t = setTimeout(ongone, stay);
    return () => clearTimeout(t);
  });
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (it goes by itself too) -->
<div
  class={['card', kind]}
  role={kind === 'bad' ? 'alert' : 'status'}
  in:fly={{ y: still ? 0 : 40, duration: 260 }}
  out:fly={{ y: still ? 0 : 20, duration: 160 }}
  onclick={(e) => kind === 'news' && !(e.target as HTMLElement).closest('button') && ongone?.()}
  onpointerenter={(e) => (held = e.pointerType === 'mouse')}
  onpointerleave={() => (held = false)}
>
  {#if Mark}<span class="mark" aria-hidden="true"><Mark size={20} strokeWidth={1.75} /></span>{/if}
  <div class="text">
    {#if title}<span class={{ head: detail }}>{title}</span>{/if}
    {#if detail}<span class="detail">{detail}</span>{/if}
    {@render children?.()}
  </div>
  {#if action}
    <button class="button" onclick={action.act}>{#if Act}<Act size={17} strokeWidth={1.75} />{/if}{action.name}</button>
  {/if}
  {#if keys}{@render keys()}{:else if onok}<button class="button" onclick={onok}>OK</button>{/if}
  {#if kind === 'wait'}
    <span class={['line', { known: part !== null }]} aria-hidden="true"><i style:transform={part !== null ? `scaleX(${part})` : null}></i></span>
  {/if}
</div>

<style>
  .card {
    --under: var(--card);
    position: relative;
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 52px;
    padding: 10px 12px 10px 14px;
    border-radius: var(--radius-window, 14px);
    background: var(--card);
    color: var(--fg);
    box-shadow:
      var(--raised),
      inset 0 0 0 1px rgb(255 255 255 / var(--outline, 0.09));
  }

  .mark {
    flex: none;
    display: grid;
    color: var(--accent);
  }

  .bad .mark {
    color: var(--danger);
  }

  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
    line-height: 1.35;
    overflow-wrap: anywhere;
    /* A long reason scrolls, so its OK stays in reach. */
    max-height: 40dvh;
    overflow-y: auto;
  }

  .head {
    font-weight: 600;
  }

  .detail {
    font-size: 0.85rem;
  }

  .card > .button {
    flex: none;
  }

  .button > :global(svg) {
    color: var(--accent);
  }

  .line {
    position: absolute;
    inset: auto 14px 0;
    height: 2px;
    border-radius: 1px;
    overflow: hidden;
  }

  .known {
    background: var(--fill-strong);
  }

  .line i {
    position: absolute;
    inset: 0;
    background: var(--accent);
    transform-origin: 0 50%;
  }

  .known i {
    transition: transform 0.3s ease-out;
  }

  .line:not(.known) i {
    right: auto;
    width: 22%;
    animation: pass 1.4s cubic-bezier(0.45, 0, 0.55, 1) infinite;
  }

  @keyframes pass {
    from {
      transform: translateX(-100%);
    }
    to {
      transform: translateX(455%);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .line:not(.known) i {
      left: 39%;
      animation: none;
    }
  }
</style>
