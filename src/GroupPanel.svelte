<script lang="ts">
  // A group of the user's own: its cards on a green-tinted panel, under a
  // header with its name, a fold, and one switch that leaves all of it out
  // of the render. Below the cards, on a deeper green so it is not read as
  // the last card's, how the group blends as one (MaskSection) and
  // Ungroup. A list item: it goes in the list of cards.
  import type { Snippet } from 'svelte';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import { count, type Noun } from './words';

  interface Props {
    noun: Noun;
    name: string;
    /** The number at the end of a default name ("Group 1"), set in the text
     *  face, as the serif's figures are old style. */
    num?: string;
    size: number;
    open: boolean;
    onfold: () => void;
    off: boolean;
    onswitch: () => void;
    /** 0 to 1; shown on the header when under 1. */
    opacity: number;
    onungroup: () => void;
    /** On the header after the name: the group mask's switch. */
    badge?: Snippet;
    /** The cards, each in an <li>. */
    children: Snippet;
    /** How it blends as one: its opacity and mask. */
    blend: Snippet;
  }

  let { noun, name, num = '', size, open, onfold, off, onswitch, opacity, onungroup, badge, children, blend }: Props = $props();
</script>

<li class={['panel', { off }]} aria-label="Group {name}{num}">
  <div class={['ghead', { open }]}>
    <button class="name" onclick={onfold} aria-expanded={open} title={open ? 'Fold the group' : 'Open the group'}>
      <span class="chev">{#if open}<ChevronDown size={16} strokeWidth={1.75} />{:else}<ChevronRight size={16} strokeWidth={1.75} />{/if}</span>
      <span class="serif label">{name}{#if num}<span class="num">{num}</span>{/if}</span>
      <span class="count">{count(size, noun)}</span>
    </button>
    {@render badge?.()}
    {#if opacity < 1}<span class="enc">{Math.round(opacity * 100)}%</span>{/if}
    <span class="grow"></span>
    <label class="toggle" title={off ? 'Turn this group on' : 'Turn this group off'}>
      <input class="switch" type="checkbox" checked={!off} onchange={onswitch} />
      <span class="visually-hidden">Group enabled</span>
    </label>
  </div>
  {#if open}
    <ol class="inner">{@render children()}</ol>
    <div class="tools">
      {@render blend()}
      <div class="gfoot">
        <span class="grow"></span>
        <button class="plain" onclick={onungroup} title="Keep the {noun.many}, drop the group">Ungroup</button>
      </div>
    </div>
  {/if}
</li>

<style>
  .panel {
    background: color-mix(in srgb, var(--accent) 9%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 22%, transparent);
    border-radius: calc(var(--radius-lg) + 4px);
    padding: 4px 6px 2px;
    transition: opacity 0.2s;
  }

  .panel.off {
    opacity: 0.5;
  }

  .ghead {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 0 4px 2px;
    min-width: 0;
  }

  .ghead.open {
    margin-bottom: 8px;
    border-bottom: 1px solid color-mix(in srgb, var(--accent) 25%, transparent);
  }

  .name {
    flex: 0 1 auto;
    min-width: 0;
    justify-content: flex-start;
    gap: 6px;
    padding: 4px 2px;
    background: none;
    font-weight: 400;
  }

  .name:hover:not(:disabled) {
    background: none;
  }

  .chev {
    display: inline-flex;
    color: var(--fg-dim);
  }

  .label {
    font-size: 1.05rem;
    line-height: 1.4;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .num {
    font-family: var(--font);
    font-variant-numeric: lining-nums tabular-nums;
    font-size: 0.9em;
  }

  .count {
    flex: none;
    font-size: 0.72rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--fg-dim);
  }

  /* An opacity under 100%, as a card's header shows its own. */
  .enc {
    font-size: 0.72rem;
    font-weight: 500;
    color: var(--fg-dim);
    background: var(--fill);
    padding: 1px 6px;
    border-radius: 5px;
  }

  .grow {
    flex: 1;
  }

  .toggle {
    display: inline-flex;
    align-items: center;
    padding: 0 6px;
    min-height: 36px;
    cursor: pointer;
  }

  .inner {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .tools {
    margin-top: 8px;
    padding: 0 12px;
    --under: color-mix(in srgb, var(--accent) 13%, var(--card));
    background: var(--under);
    box-shadow:
      inset 0 0 0 1px color-mix(in srgb, var(--accent) 38%, transparent),
      var(--raised-low);
    border-radius: var(--radius-lg);
    --hairline: 1px solid color-mix(in srgb, var(--accent) 25%, transparent);
  }

  /* It is first on its card: no rule above it. */
  .tools :global(.blend) {
    border-top: none;
  }

  .gfoot {
    display: flex;
    align-items: center;
    border-top: var(--hairline);
    padding: 2px 0;
  }

  .gfoot .plain {
    font-size: 0.9rem;
  }

  @media (pointer: coarse) {
    .toggle {
      min-height: var(--touch);
    }
  }
</style>
