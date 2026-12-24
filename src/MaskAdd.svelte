<script lang="ts">
  // What a mask can be made of, in three groups, and Paste while there is
  // something to paste.
  import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
  import { SHAPE_LABEL, type MaskShape } from './mask';
  import { SHAPE_GROUPS, SHAPE_ICON } from './maskicons';

  interface Props {
    onadd: (shape: MaskShape) => void;
    onpaste: () => void;
    /** How many parts are waiting to be pasted. */
    copied: number;
    disabled?: boolean;
  }
  let { onadd, onpaste, copied, disabled = false }: Props = $props();
</script>

<div class="menu">
  {#each SHAPE_GROUPS as g (g.name)}
    <div class="group" role="group" aria-label={g.name}>
      <span class="section-label">{g.name}</span>
      <div class="keys">
        {#each g.shapes.map((shape) => ({ shape, Icon: SHAPE_ICON[shape] })) as { shape, Icon } (shape)}
          <button class="button" onclick={() => onadd(shape)} {disabled}>
            <Icon size={17} strokeWidth={1.75} />
            <span>{SHAPE_LABEL[shape]}</span>
          </button>
        {/each}
      </div>
    </div>
  {/each}
  {#if copied}
    <button class="button" onclick={onpaste} {disabled}>
      <ClipboardPaste size={16} strokeWidth={1.75} />
      Paste {copied} {copied === 1 ? 'part' : 'parts'}
    </button>
  {/if}
</div>

<style>
  .menu,
  .group {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .menu {
    gap: 12px;
  }

  .keys {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 9px;
  }

  .keys .button {
    flex-direction: column;
    gap: 3px;
    padding: 7px 2px;
    min-height: 50px;
    font-size: 0.78rem;
    color: var(--accent);
  }
</style>
