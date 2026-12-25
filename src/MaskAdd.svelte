<script lang="ts">
  // What a mask can be made of, as icon keys (a hold or the mouse shows a
  // key's name): what is drawn, then what is found in the photo, with the
  // setlist's own masks and pieces, and Paste, while there are any. Several of
  // those open a row to choose from; a lone one needs no choosing.
  import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
  import { tip } from './hold';
  import { usable } from './lists';
  import { partName, type Reference, type Start } from './mask';
  import type { MaskHost } from './maskhost';
  import { DRAWN, FOUND, SHAPE_ICON } from './maskicons';
  import MaskThumb from './MaskThumb.svelte';

  interface Props {
    host: MaskHost;
    /** The named mask it is for, by number; 0 for a step's own. */
    within?: number;
    onadd: (start: Start) => void;
    onpaste?: () => void;
    /** Whether copied parts may be pasted here. */
    paste?: boolean;
    /** What the keys are for, for a screen reader. */
    label?: string;
    disabled?: boolean;
  }
  let { host, within = 0, onadd, onpaste, paste = true, label = 'Add to the mask', disabled = false }: Props = $props();

  const copied = $derived(host.maskClipboard.length);
  const pasting = $derived(`Paste ${copied} ${copied === 1 ? 'part' : 'parts'}`);

  const has = $derived(usable(host.maskLists, within));
  const LISTS = [
    { kind: 'mask', name: 'A mask from Masks' },
    { kind: 'piece', name: 'A Collage piece' },
  ] as const;
  const choices = $derived({
    mask: has.masks.map((mask): Reference => ({ shape: 'mask', mode: 'add', mask })),
    piece: has.pieces.map((piece): Reference => ({ shape: 'piece', mode: 'add', piece })),
  });
  let open = $state<Reference['shape'] | null>(null);
  const shown = $derived(open ? choices[open] : []);

  function choose(kind: Reference['shape']) {
    if (choices[kind].length === 1) onadd(choices[kind][0]);
    else open = open === kind ? null : kind;
  }
</script>

<div class="keys" role="group" aria-label={label}>
  {#each [...DRAWN, ...FOUND] as { shape, name, Icon } (shape)}
    <button class="button" onclick={() => onadd(shape)} {disabled} title={name} aria-label={name} {@attach tip}>
      <Icon size={18} strokeWidth={1.75} />
    </button>
  {/each}
  {#each LISTS.map((l) => ({ ...l, Icon: SHAPE_ICON[l.kind] })) as { kind, name, Icon } (kind)}
    {#if choices[kind].length}
      <button
        class={['button', { on: open === kind }]}
        onclick={() => choose(kind)}
        aria-expanded={choices[kind].length > 1 ? open === kind : undefined}
        {disabled}
        title={name}
        aria-label={name}
        {@attach tip}
      >
        <Icon size={18} strokeWidth={1.75} />
      </button>
    {/if}
  {/each}
  {#if copied && paste}
    <button class="button" onclick={onpaste} {disabled} title={pasting} aria-label={pasting} {@attach tip}>
      <ClipboardPaste size={18} strokeWidth={1.75} />
    </button>
  {/if}
</div>
{#if shown.length > 1}
  <div class="tiles" role="group" aria-label={LISTS.find((l) => l.kind === open)?.name}>
    {#each shown as start, i (i)}
      <button class="button tile" onclick={() => onadd(start)} {disabled}>
        <MaskThumb {host} op={[start]} />
        <span>{partName(start, host.maskLists)}</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .keys {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 72px));
    gap: 6px;
  }

  .keys .button {
    display: grid;
    place-items: center;
    min-width: 0;
    min-height: 40px;
    padding: 0;
    color: var(--accent);
  }

  .on {
    --face: color-mix(in srgb, var(--accent) 18%, var(--key));
  }

  .tiles {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    scrollbar-width: none;
    /* Room for the keys' sides, inside what is clipped. */
    margin: -2px -4px;
    padding: 2px 4px 6px;
  }

  .tile {
    flex: none;
    flex-direction: column;
    gap: 5px;
    max-width: 112px;
    padding: 6px;
    font-size: 0.8rem;
  }

  .tile span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
