<script lang="ts">
  // What a mask can be made of, as one row of icon keys (a hold or the mouse
  // shows a key's name), and Paste with them while there is something to paste.
  import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
  import { tip } from './hold';
  import { SHAPE_LABEL, type NewShape } from './mask';
  import { SHAPES, SHAPE_ICON } from './maskicons';

  interface Props {
    onadd: (shape: NewShape) => void;
    onpaste: () => void;
    /** How many parts are waiting to be pasted. */
    copied: number;
    /** What the keys are for, for a screen reader. */
    label?: string;
    disabled?: boolean;
  }
  let { onadd, onpaste, copied, label = 'Add to the mask', disabled = false }: Props = $props();
  const paste = $derived(`Paste ${copied} ${copied === 1 ? 'part' : 'parts'}`);
</script>

<div class="row" role="group" aria-label={label}>
  {#each SHAPES.map((shape) => ({ shape, Icon: SHAPE_ICON[shape] })) as { shape, Icon } (shape)}
    <button class="button" onclick={() => onadd(shape)} {disabled} title={SHAPE_LABEL[shape]} aria-label={SHAPE_LABEL[shape]} {@attach tip}>
      <Icon size={18} strokeWidth={1.75} />
    </button>
  {/each}
  {#if copied}
    <button class="button" onclick={onpaste} {disabled} title={paste} aria-label={paste} {@attach tip}>
      <ClipboardPaste size={18} strokeWidth={1.75} />
    </button>
  {/if}
</div>

<style>
  .row {
    display: flex;
    gap: 6px;
  }

  .button {
    flex: 1;
    display: grid;
    place-items: center;
    min-width: 0;
    max-width: 72px;
    min-height: 40px;
    padding: 0;
    color: var(--accent);
  }
</style>
