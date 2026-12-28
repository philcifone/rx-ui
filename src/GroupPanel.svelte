<script lang="ts">
  // A group of the user's own: a tray sunk in the list, its cards standing in
  // it. Above them its name, a fold, one key that leaves all of it out of
  // the render, and how it blends as one (MaskSection); below them what the
  // app can do with it (`foot`) and Ungroup. A list item: it goes in the list
  // of cards.
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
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
    /** Under the cards, on Ungroup's line: the app's own. */
    foot?: Snippet;
    /** On the header: held, Edit mode with the group in the hand (liftInto). */
    lift?: Attachment<HTMLElement>;
  }

  let { noun, name, num = '', size, open, onfold, off, onswitch, opacity, onungroup, badge, children, blend, foot, lift }: Props = $props();
</script>

<li class={['panel', { off }]} aria-label="Group {name}{num}">
  <div class="ghead" {@attach lift}>
    <button class="name" onclick={onfold} aria-expanded={open} title={open ? 'Fold the group' : 'Open the group'}>
      <span class="chev">{#if open}<ChevronDown size={16} strokeWidth={1.75} />{:else}<ChevronRight size={16} strokeWidth={1.75} />{/if}</span>
      <span class="serif label">{name}{#if num}<span class="num">{num}</span>{/if}</span>
      <span class="count">{count(size, noun)}</span>
    </button>
    {@render badge?.()}
    {#if opacity < 1}<span class="enc">{Math.round(opacity * 100)}%</span>{/if}
    <span class="grow"></span>
    <label class="toggle" title={off ? 'Turn this group on' : 'Turn this group off'}>
      <!-- The cards' own switch: a hardware key on its side, lit while on. -->
      <button class={['raised hk', { lit: !off }]} role="switch" aria-checked={!off} aria-label="Group enabled" onclick={onswitch}><i class="led"></i></button>
    </label>
  </div>
  {#if open}
    <div class="tools">{@render blend()}</div>
    <ol class="inner">{@render children()}</ol>
    <div class="gfoot">
      {@render foot?.()}
      <button class="plain ungroup" onclick={onungroup} title="Keep the {noun.many}, drop the group">Ungroup</button>
    </div>
  {/if}
</li>

<style>
  .panel {
    --under: color-mix(in srgb, #000 var(--tray-ink), var(--pane, var(--bg)));
    background: var(--under);
    box-shadow: var(--well);
    border-radius: calc(var(--radius-lg) + 4px);
    padding: 6px 8px;
    transition:
      opacity 0.2s,
      transform 0.15s;
  }

  /* Held, it sinks a little, as a card does. */
  .panel:has(> .ghead:global(.pressing)) {
    transform: scale(0.98);
    transition:
      opacity 0.2s,
      transform 0.45s ease-in;
  }

  .panel.off {
    opacity: 0.5;
  }

  .ghead {
    display: flex;
    align-items: center;
    gap: 6px;
    padding-left: 4px;
    min-width: 0;
    /* Holding it is a gesture: no selected text or system menu. */
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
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

  /* Its keys have the cards' face, not the dark floor's. */
  .ghead,
  .tools {
    --under: var(--card);
  }

  .hk {
    display: grid;
    place-items: center;
    width: 44px;
    height: 26px;
    min-width: 0;
    min-height: 0;
    padding: 0;
  }

  .led {
    width: 20px;
    height: 4px;
    border-radius: 2px;
    background: color-mix(in srgb, var(--fg) 24%, transparent);
    transition:
      background 0.1s,
      box-shadow 0.1s;
  }

  .lit .led {
    background: var(--accent);
    box-shadow: 0 0 6px 1px var(--accent);
  }

  .inner {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  /* In the tray, a card stands higher than in the list. */
  .inner :global(article) {
    box-shadow: var(--raised);
  }

  .tools {
    padding: 0 6px;
  }

  /* Right under the header: no rule above it, and less room. */
  .tools :global(.blend) {
    border-top: none;
    padding: 2px 0 10px;
  }

  .gfoot {
    display: flex;
    flex-wrap: wrap;
    align-items: start;
    margin-top: 6px;
  }

  .ungroup {
    margin-left: auto;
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
