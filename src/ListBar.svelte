<script lang="ts">
  // The list's title bar: its name, and the keys that fold every card and edit
  // the list. The keys' icons are their light: lit while every card is folded,
  // and in Edit mode, which the same key ends.
  //
  // A smush is said here too, in a line under the name: how much was pressed
  // into the picture the list starts from. A tap opens the card on what was
  // smushed, read only, and Unsmush. While editing the list it is only said.
  //
  // While the app works (`working`), the mark glows slowly, as a lit key does;
  // with `beat`, a heartbeat runs along the line too. Both only move and fade,
  // so they keep going while the page itself is held up.
  import type { Component } from 'svelte';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import ChevronsDownUp from '@lucide/svelte/icons/chevrons-down-up';
  import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
  import FoldVertical from '@lucide/svelte/icons/fold-vertical';
  import Pencil from '@lucide/svelte/icons/pencil';
  import UnfoldVertical from '@lucide/svelte/icons/unfold-vertical';
  import { tip } from './hold';
  import { count, type Noun } from './words';

  interface Smushed {
    /** How many went in, and the picture's size in a project. */
    count: number;
    bytes?: number;
    /** Those that can come back; none when it was one-way. */
    kept: { id: string; name: string; Icon: Component; off?: boolean }[];
    /** A saved project carries them. */
    saved?: boolean;
  }
  interface Props {
    /** "Steps", and what one is called. */
    name: string;
    /** Its mark, before the name. */
    Icon?: Component<{ size?: number; strokeWidth?: number }>;
    words: Noun;
    /** There is something in the list. */
    any: boolean;
    editing: boolean;
    /** How many are selected, while editing. */
    selected?: number;
    /** Every card is folded. */
    folded: boolean;
    smush?: Smushed;
    onfold: () => void;
    onedit: () => void;
    onunsmush: () => void;
    /** Something you are waiting for is under way: the mark glows. */
    working?: boolean;
    /** The line beats while it does. */
    beat?: boolean;
  }
  let { name, Icon, words, any, editing, selected = 0, folded, smush, onfold, onedit, onunsmush, working = false, beat = false }: Props = $props();

  let opened = $state(false);
  const open = $derived(opened && !!smush && !editing);

  /** Bytes as people read them: 2.1 MB, 640 KB. */
  const size = (b: number) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
  const said = $derived(
    smush
      ? [`${smush.count} smushed`, !smush.kept.length ? 'one-way' : smush.saved === false ? 'not saved' : '', smush.bytes ? size(smush.bytes) : '']
          .filter(Boolean)
          .join(' · ')
      : '',
  );
</script>

{#snippet title()}
  <h2 class="serif">
    {name}{#if editing && selected}<span class="count">&nbsp;· {selected} selected</span>{/if}
  </h2>
{/snippet}

{#snippet smushed()}
  <span class="said">
    <FoldVertical size={13} strokeWidth={1.75} />
    <span class="text">{said}</span>
    {#if !editing}<span class={['turn', { open }]}><ChevronDown size={13} strokeWidth={2} /></span>{/if}
  </span>
{/snippet}

<div class="list-bar">
  <div class="line">
    {#if Icon}
      <span class={['mark', { working }]}>
        <Icon size={20} strokeWidth={1.75} />
        <!-- The same, lit, faded in and out over it. -->
        <span class="shine"><Icon size={20} strokeWidth={1.75} /></span>
      </span>
    {/if}
    {#if smush && !editing}
      <button class="name" onclick={() => (opened = !opened)} aria-expanded={open} title="{count(smush.count, words)} smushed into the picture: {open ? 'hide' : 'show'} them">
        {@render title()}
        {@render smushed()}
      </button>
    {:else}
      <div class="name">
        {@render title()}
        {#if smush}{@render smushed()}{/if}
      </div>
    {/if}
    <span class={['title-line', { working }]}>
      {#if beat}
        <span class="run" aria-hidden="true"><svg viewBox="0 0 56 28" width="56" height="28"><path d="M0 14h12c2 0 2-3 4-3s2 3 4 3h3l3-11 5 21 3-10h4c3 0 3-4 6-4s3 4 6 4h6" /></svg></span>
      {/if}
    </span>
    <div class="keys" role="group" aria-label="The list of {words.many}">
      <button
        class={['raised glow', { lit: folded }]}
        onclick={onfold}
        disabled={editing || !any}
        title="{folded ? 'Expand' : 'Collapse'} all {words.many}"
        aria-label="{folded ? 'Expand' : 'Collapse'} all {words.many}"
        {@attach tip}
      >
        <!-- Carets pointing apart open everything; pointing together fold it. -->
        {#if folded}<ChevronsUpDown size={20} strokeWidth={1.75} />{:else}<ChevronsDownUp size={20} strokeWidth={1.75} />{/if}
      </button>
      <button
        class={['raised glow', { lit: editing }]}
        onclick={onedit}
        disabled={!any}
        aria-pressed={editing}
        title={editing ? 'Done: back to the cards' : `Edit the list: select, reorder, duplicate, remove (or hold a ${words.one})`}
        aria-label="Edit the list of {words.many}"
        {@attach tip}
      >
        <Pencil size={19} strokeWidth={1.75} />
      </button>
    </div>
  </div>

  {#if open && smush}
    <div class="more">
      {#if smush.kept.length}
        <ol aria-label="Smushed {words.many}">
          {#each smush.kept as { id, name, Icon, off }, i (id)}
            <li class={{ off }}>
              <span class="n">{i + 1}</span>
              <Icon size={15} strokeWidth={1.75} />
              <span class="serif">{name}</span>
              {#if off}<span class="dim">off</span>{/if}
            </li>
          {/each}
        </ol>
        <button class="plain" onclick={onunsmush} title="Bring the kept {words.many} back on top">
          <UnfoldVertical size={16} strokeWidth={1.75} /> Unsmush
        </button>
      {:else}
        <p class="dim">One-way: the {words.many} are gone, only their picture is here. Undo still brings them back.</p>
      {/if}
    </div>
  {/if}
</div>

<style>
  .list-bar {
    --under: var(--card);
    background: var(--card);
    box-shadow: var(--raised-low);
    border-radius: var(--radius-lg);
    padding: 10px 10px 10px 14px;
  }

  .line {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 36px;
  }

  .mark {
    flex: none;
    position: relative;
    display: grid;
    color: var(--accent);
  }

  .shine {
    position: absolute;
    inset: 0;
    display: grid;
    opacity: 0;
    /* depth.css's lit key. */
    filter: drop-shadow(0 0 3px var(--accent)) drop-shadow(0 0 7px color-mix(in srgb, var(--accent) 60%, transparent));
  }

  .working .shine {
    animation: swell 1.4s ease-in-out infinite;
  }

  @keyframes swell {
    50% {
      opacity: 1;
    }
  }

  .title-line {
    container-type: inline-size;
    position: relative;
  }

  /* The beat hides the flat line under it, and is cut at the line's ends. */
  .run {
    position: absolute;
    inset: -14px 0 -13px;
    overflow: hidden;
    visibility: hidden;
  }

  .working .run {
    visibility: visible;
  }

  .run svg {
    display: block;
    background: var(--card);
    animation: beat 1.8s linear infinite;
    animation-play-state: paused;
  }

  .working .run svg {
    animation-play-state: running;
  }

  .run path {
    fill: none;
    stroke: var(--accent);
    stroke-width: 1.5;
    stroke-linejoin: round;
  }

  @keyframes beat {
    from {
      transform: translateX(-56px);
    }
    to {
      transform: translateX(100cqw);
    }
  }

  /* As wide as its words: the line runs from them to the keys. */
  .name {
    flex: 0 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 1px;
    text-align: left;
  }

  button.name {
    position: relative;
    min-height: 36px;
    padding: 0;
    background: none;
    border: none;
    border-radius: 6px;
    color: inherit;
  }

  button.name:hover:not(:disabled) {
    background: none;
  }

  /* The whole card's height can be tapped. */
  button.name::after {
    content: '';
    position: absolute;
    inset: -10px 0 -10px -14px;
  }

  /* In the font of the cards' names, a size up: it heads them. */
  h2 {
    max-width: 100%;
    margin: 0;
    font-size: 1.25rem;
    font-weight: 400;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .count {
    font-family: var(--font);
    font-size: 0.85rem;
    color: var(--accent);
  }

  .said {
    display: flex;
    align-items: center;
    gap: 4px;
    max-width: 100%;
    font-size: 0.78rem;
    font-weight: 400;
    line-height: 1.2;
    color: var(--fg-dim);
  }

  .said > :global(svg) {
    flex: none;
    color: var(--accent);
  }

  .text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  .turn {
    flex: none;
    display: inline-flex;
    transition: rotate 0.15s;
  }

  .turn.open {
    rotate: 180deg;
  }

  .keys {
    flex: none;
    display: flex;
    gap: 8px;
  }

  .keys button {
    display: grid;
    place-items: center;
    width: 40px;
    min-height: 36px;
    padding: 0;
  }

  .keys button:disabled {
    opacity: 0.45;
  }

  .more {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin-top: 10px;
    padding-top: 8px;
    border-top: var(--hairline);
  }

  ol {
    flex: 1;
    min-width: 0;
    list-style: none;
    margin: 0;
    padding: 6px 0 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  li {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    line-height: 1.2;
    color: var(--fg-dim);
  }

  li .serif {
    color: var(--fg);
    font-size: 0.95rem;
  }

  li.off {
    opacity: 0.6;
  }

  .n {
    width: 1.2em;
    font-size: 0.78rem;
    font-variant-numeric: tabular-nums;
  }

  .more .plain {
    flex: none;
    gap: 6px;
    min-height: 32px;
    font-size: 0.9rem;
  }

  p {
    margin: 0;
    font-size: 0.78rem;
  }

  @media (prefers-reduced-motion: reduce) {
    .turn {
      transition: none;
    }

    .working .shine {
      animation: none;
      opacity: 1;
    }

    .run {
      display: none;
    }
  }
</style>
