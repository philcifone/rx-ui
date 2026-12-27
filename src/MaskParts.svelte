<script lang="ts">
  // A mask's parts as a list that reads like a sum: how each joins the ones
  // above it (+, −, ∩), what it is, its switch and its trash can. In a
  // step's card a tap opens the mask screen; on the screen it picks the
  // part, and a hold (or a shift-click) selects several.
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { hold } from './hold';
  import type { Lists } from './lists';
  import { KIND_SIGN, kindOf, opDetail, opFeather, opGrow, opOpacity, partName, percent, signedPercent, type Mask, type MaskOp } from './mask';
  import { partIcon } from './maskicons';
  import MaskToggle from './MaskToggle.svelte';

  interface Props {
    mask: Mask;
    /** The setlist's lists, for the names of parts that use them. */
    lists?: Lists;
    /** The part open on the screen, and all that are selected. */
    active?: number | null;
    selected?: number[];
    disabled?: boolean;
    onpick: (index: number) => void;
    /** Select one more, or let it go; without it, a hold does nothing. */
    onselect?: (index: number) => void;
    ontoggle: (index: number) => void;
    /** Without it, the rows have no trash can. */
    onremove?: (index: number) => void;
  }
  let { mask, lists = {}, active = null, selected = [], disabled = false, onpick, onselect, ontoggle, onremove }: Props = $props();

  /** What it holds, and how it counts where that is not the default. */
  function detail(op: MaskOp): string {
    const [o, g, f] = [opOpacity(op), opGrow(op), opFeather(op)];
    return [opDetail(op), o < 1 ? `${Math.round(o * 100)}%` : '', g ? `grow ${signedPercent(g)}` : '', f > 0 ? `feather ${percent(f)}` : ''].filter(Boolean).join(', ');
  }

  const rows = $derived(
    (mask.op ?? []).map((op) => ({
      op,
      kind: kindOf(mask, op),
      Icon: partIcon(op),
      name: partName(op, lists),
      text: detail(op),
      // With the whole mask off, every part shows off.
      off: !!op.off || !!mask.off,
    })),
  );

  function pick(e: MouseEvent, i: number) {
    if (onselect && (e.shiftKey || e.metaKey || e.ctrlKey)) onselect(i);
    else onpick(i);
  }
</script>

<ul aria-label="Mask parts">
  {#each rows as { name, kind, Icon, text, off }, i (i)}
    <li class={{ selected: selected.includes(i), off }}>
      <button
        class="pick"
        aria-pressed={active === i}
        onclick={(e) => pick(e, i)}
        {@attach onselect ? hold(() => onselect(i), { touchOnly: true }) : null}
        {disabled}
      >
        <span class="sign" title={{ in: 'Paints in', out: 'Paints out', intersect: 'Only where they overlap' }[kind]}>{KIND_SIGN[kind]}</span>
        <span class="glyph"><Icon size={17} strokeWidth={1.75} /></span>
        <span class="text">
          <span>{name}</span>
          {#if text}<span class="detail dim">{text}</span>{/if}
        </span>
      </button>
      <MaskToggle {off} what="this part" onclick={() => ontoggle(i)} {disabled} />
      {#if onremove}
        <button class="icon danger" onclick={() => onremove(i)} title="Remove this part" aria-label="Remove {name}" {disabled}>
          <Trash2 size={17} strokeWidth={1.75} />
        </button>
      {/if}
    </li>
  {/each}
</ul>

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  li {
    position: relative;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 6px 4px 9px;
    --under: color-mix(in srgb, var(--fg) 8%, var(--card)); /* --fill on a card, opaque */
    background: var(--fill);
    border-radius: var(--radius);
    /* Drawn inside, so selecting a row does not move it. */
    box-shadow: inset 0 0 0 1.5px transparent;
    transition: box-shadow 0.15s;
  }

  li.selected {
    box-shadow: inset 0 0 0 1.5px var(--accent);
  }

  li.off .text,
  li.off .glyph,
  li.off .sign {
    opacity: 0.55;
  }

  /* The whole row picks the part: the name's ::after lies over it, under
     the row's other keys. */
  .pick {
    flex: 1;
    min-width: 0;
    min-height: 38px;
    justify-content: flex-start;
    gap: 8px;
    padding: 2px;
    background: none;
    border: none;
    color: inherit;
    text-align: left;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }

  .pick::after {
    content: '';
    position: absolute;
    inset: 0;
  }

  li > :global(:not(.pick)) {
    position: relative;
    z-index: 1;
  }

  .sign {
    flex: none;
    width: 22px;
    height: 22px;
    display: grid;
    place-items: center;
    border-radius: 6px;
    background: var(--fill-strong);
    font-weight: 600;
    line-height: 1;
  }

  .glyph {
    flex: none;
    display: inline-flex;
    color: var(--accent);
  }

  .text {
    min-width: 0;
    display: flex;
    flex-direction: column;
    line-height: 1.2;
    font-size: 0.9rem;
  }

  .text > * {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .detail {
    font-size: 0.8rem;
  }

  .icon {
    min-height: 32px;
    min-width: 32px;
    padding: 4px;
  }
</style>
