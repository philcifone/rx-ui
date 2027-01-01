<script lang="ts">
  // A question that needs an answer before anything happens: the question as its
  // title, what happens in a sentence or two, and its keys at the foot, Cancel first
  // and the one it asks about last. Red is for what cannot be undone. A key's work
  // may take a while, or fail: the window stays, and says why. For something small
  // on a page, the key that asks in place (ConfirmKeys).
  import type { Snippet } from 'svelte';
  import Problem from './Problem.svelte';

  interface Key {
    name: string;
    kind?: 'plain' | 'primary' | 'danger';
    /** Closes the window when done; what it throws is said in it. */
    act: () => unknown;
  }
  interface Props {
    title: string;
    keys: Key[];
    children?: Snippet;
    /** Cancel, Escape or Android's Back. */
    oncancel?: () => void;
  }
  let { title, keys, children, oncancel }: Props = $props();

  let dialog: HTMLDialogElement;
  let busy = $state('');
  let why = $state('');
  const uid = $props.id();

  /** A second call while it is open is ignored. */
  export function show(): void {
    if (dialog.open) return;
    why = busy = '';
    dialog.showModal();
  }

  function cancel() {
    if (busy) return;
    dialog.close();
    oncancel?.();
  }

  async function press(k: Key) {
    busy = k.name;
    why = '';
    try {
      await k.act();
      dialog.close();
    } catch (e) {
      why = e instanceof Error ? e.message : String(e);
    } finally {
      busy = '';
    }
  }
</script>

<dialog bind:this={dialog} aria-labelledby={uid} oncancel={(e) => (e.preventDefault(), cancel())}>
  <div class="ask">
    <h2 id={uid}>{title}</h2>
    {@render children?.()}
    {#if why}<Problem>{why}</Problem>{/if}
    <div class="keys">
      <button class="button" onclick={cancel} disabled={!!busy}>Cancel</button>
      {#each keys as k (k.name)}
        <button class={['button', { primary: k.kind === 'primary', danger: k.kind === 'danger', busy: busy === k.name }]} onclick={() => press(k)} disabled={!!busy}>
          {#if busy === k.name}<i class="run"></i>{/if}{k.name}
        </button>
      {/each}
    </div>
  </div>
</dialog>

<style>
  /* In the middle on a phone too: it is small, and not a sheet. */
  dialog {
    width: min(400px, calc(100vw - 32px));
    margin: auto;
    padding: 0;
    border-radius: var(--radius-window, 14px);
  }

  .ask {
    --under: var(--card);
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 18px 16px 16px;
    line-height: 1.4;
  }

  h2 {
    font-size: 1.25rem;
    overflow-wrap: anywhere;
  }

  .ask > :global(p) {
    margin: 0;
  }

  .keys {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 6px;
  }

  .keys .button {
    min-height: 40px;
  }
</style>
