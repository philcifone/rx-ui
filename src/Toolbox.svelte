<script lang="ts">
  // A card's Toolbox: the settings a step has besides its own (glitchRx's
  // samples, placement and seed), folded under one heading, so the card
  // shows the step's own first. Opacity and the mask are not in it: they
  // are a section of the card (MaskSection).
  //
  // The heading says what it holds, and a dot shows when something inside
  // differs from a new step's, so a shut Toolbox says whether to look. The
  // app keeps the open state. The sections inside bring their own top
  // hairline and padding: the first one's hairline stands where the card's
  // next one does when shut, so that line never moves.
  import type { Snippet } from 'svelte';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import ToolboxIcon from '@lucide/svelte/icons/toolbox';

  interface Props {
    open: boolean;
    ontoggle: () => void;
    /** Kept open, the heading disabled: something in it is being used. */
    held?: boolean;
    /** Something inside differs from a new step's. */
    set?: boolean;
    /** A word after the heading. */
    tag?: string;
    /** What it holds, after that: "samples & seed". */
    holds: string;
    children: Snippet;
  }

  let { open, ontoggle, held = false, set = false, tag, holds, children }: Props = $props();

  const shown = $derived(open || held);
</script>

<section class="toolbox" aria-label={tag ? `Toolbox, ${tag}` : 'Toolbox'}>
  <button class="toolbox-head" onclick={ontoggle} aria-expanded={shown} disabled={held}>
    <ToolboxIcon size={16} strokeWidth={1.75} />
    <!-- One run of text, so where it is too long for the row it wraps
         between any two words. -->
    <span class="words">
      <span class="section-label">Toolbox</span>
      {#if tag}<span class="section-label tag">·&nbsp;{tag}</span>{/if}
      <span class="section-label tag">·&nbsp;{holds}</span>
    </span>
    {#if set}<span class="dot" aria-label="in use"></span>{/if}
    <span class="grow"></span>
    <span class={['chev', { shown }]}><ChevronDown size={16} strokeWidth={1.75} /></span>
  </button>
  {#if shown}{@render children()}{/if}
</section>

<style>
  .toolbox {
    border-top: var(--hairline);
    padding-top: 6px;
    display: flex;
    flex-direction: column;
  }

  /* The whole row takes the tap. The space under it is the same open or
     shut. */
  .toolbox-head {
    margin-bottom: 6px;
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    padding: 0 2px;
    background: none;
    color: var(--accent);
    border-radius: var(--radius-sm, 8px);
    text-align: left;
  }

  /* The icon keeps its size however long the words. */
  .toolbox-head > :global(svg) {
    flex: none;
  }

  .words {
    flex: 0 1 auto;
    min-width: 0;
  }

  .toolbox-head .section-label {
    color: inherit;
  }

  .toolbox-head .tag {
    opacity: 0.75;
  }

  .dot {
    flex: none;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--accent);
  }

  .grow {
    flex: 1;
  }

  /* Hover only where there is a mouse: iOS keeps a tapped element
     "hovered" until the next tap elsewhere, which left it lit. */
  @media (hover: hover) {
    .toolbox-head:hover:not(:disabled) {
      background: none;
      filter: brightness(1.1);
    }
  }

  .toolbox-head:disabled {
    opacity: 1;
    cursor: default;
  }

  .chev {
    display: inline-flex;
    transition: transform 0.15s ease;
  }

  .chev.shown {
    transform: rotate(180deg);
  }

  @media (prefers-reduced-motion: reduce) {
    .chev {
      transition: none;
    }
  }
</style>
