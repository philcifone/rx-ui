<script lang="ts">
  // What went wrong, in a form or a window: a red line, with an icon so that it does
  // not rest on color alone. It stands by the key that was pressed, or right under
  // the field to put right. `mild`: a warning, nothing failed. `head`: a strip under
  // a window's head, whose key it is about.
  import type { Snippet } from 'svelte';
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

  interface Props {
    children: Snippet;
    mild?: boolean;
    head?: boolean;
    /** Only where trying again could help. */
    retry?: () => void;
  }
  let { children, mild = false, head = false, retry }: Props = $props();
</script>

<div class={['problem', { mild, head, again: retry }]} role={mild ? 'note' : 'alert'}>
  <span class="mark" aria-hidden="true"><TriangleAlert size={17} strokeWidth={1.75} /></span>
  <span class="why">{@render children()}</span>
  {#if retry}<button class="button" onclick={retry}>Try again</button>{/if}
</div>

<style>
  .problem {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    color: var(--danger);
    font-size: 0.9rem;
    line-height: 1.35;
  }

  /* On its key's line. */
  .again {
    align-items: center;
  }

  .mild {
    color: inherit;
  }

  .mild .mark {
    color: var(--label-yellow, #fabd2f);
  }

  .head {
    flex: none;
    padding: 9px var(--pad);
    border-bottom: var(--hairline);
  }

  .mark {
    flex: none;
    display: grid;
    margin-top: 1px;
  }

  .why {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .button {
    flex: none;
    align-self: center;
    color: var(--fg);
  }
</style>
