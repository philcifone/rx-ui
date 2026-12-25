<script lang="ts">
  // What a mask can be made of, in one grid, and Paste with it while there is
  // something to paste.
  import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
  import { SHAPE_LABEL, type NewShape } from './mask';
  import { SHAPES, SHAPE_ICON } from './maskicons';

  interface Props {
    onadd: (shape: NewShape) => void;
    onpaste: () => void;
    /** How many parts are waiting to be pasted. */
    copied: number;
    disabled?: boolean;
  }
  let { onadd, onpaste, copied, disabled = false }: Props = $props();
</script>

<div class="menu" role="group" aria-label="Add to the mask">
  {#each SHAPES.map((shape) => ({ shape, Icon: SHAPE_ICON[shape] })) as { shape, Icon } (shape)}
    <button class="button" onclick={() => onadd(shape)} {disabled}>
      <Icon size={17} strokeWidth={1.75} />
      <span>{SHAPE_LABEL[shape]}</span>
    </button>
  {/each}
  {#if copied}
    <button class="button" onclick={onpaste} {disabled} title="Paste {copied} {copied === 1 ? 'part' : 'parts'}">
      <ClipboardPaste size={17} strokeWidth={1.75} />
      <span>Paste{copied > 1 ? ` ${copied}` : ''}</span>
    </button>
  {/if}
</div>

<style>
  .menu {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 9px;
  }

  .button {
    flex-direction: column;
    gap: 3px;
    padding: 7px 2px;
    min-height: 50px;
    font-size: 0.78rem;
    color: var(--accent);
  }
</style>
