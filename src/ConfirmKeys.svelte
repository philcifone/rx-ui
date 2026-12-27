<script lang="ts">
  // A key that asks before it acts, in place: a tap turns it into what it would
  // do, in words, for a few seconds; a tap on those does it. With more than one
  // thing it could do, there is a key for each. As the Raw toolbox's key offers
  // Unsmush. The trash can is a hardware key; `flat`, a bare icon, for a cross that
  // closes something; or the app's own key (`key`), given what asks. With nothing
  // to lose (`sure`), it acts at once.
  import type { Component, Snippet } from 'svelte';
  import { tip } from './hold';

  type AnyIcon = Component<{ size?: number; strokeWidth?: number }>;
  interface Choice {
    /** On the key: "Delete mask". */
    name: string;
    title?: string;
    /** Its own mark, where the key's says something else. */
    Icon?: AnyIcon;
    act: () => void;
  }
  interface Props {
    /** What the key says before it is asked. */
    title: string;
    Icon?: AnyIcon;
    flat?: boolean;
    key?: Snippet<[() => void]>;
    sure?: boolean;
    disabled?: boolean;
    choices: Choice[];
    /** It is asking now. */
    asking?: boolean;
  }
  let { title, Icon, flat = false, key, sure = false, disabled = false, choices, asking = $bindable(false) }: Props = $props();

  const press = () => {
    if (sure) choices[0]?.act();
    else asking = true;
  };

  /** How long it asks. */
  const ASK_MS = 5000;
  $effect(() => {
    if (!asking) return;
    const t = setTimeout(() => (asking = false), ASK_MS);
    return () => clearTimeout(t);
  });
</script>

{#if asking}
  {#each choices.map((c) => ({ ...c, Mark: c.Icon ?? Icon })) as { Mark, ...c } (c.name)}
    <button
      class="raised glow lit ask"
      onclick={() => {
        asking = false;
        c.act();
      }}
      title={c.title}
    >
      {#if Mark}<Mark size={17} strokeWidth={1.75} />{/if}
      {c.name}
    </button>
  {/each}
{:else if key}
  {@render key(press)}
{:else}
  <button
    class={flat ? 'icon-btn flat' : 'raised glow red'}
    onclick={press}
    disabled={disabled || !choices.length}
    {title}
    aria-label={title}
    {@attach tip}
  >
    {#if Icon}<Icon size={flat ? 20 : 17} strokeWidth={1.75} />{/if}
  </button>
{/if}

<style>
  /* As large as the keys it sits among; its light is red, for what it does. */
  .red {
    flex: none;
    display: grid;
    place-items: center;
    width: 40px;
    min-height: 34px;
    padding: 0;
  }

  .red:not(:disabled) > :global(svg) {
    color: var(--danger);
  }

  .ask {
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 34px;
    margin-right: 8px;
    padding: 4px 10px;
    font-size: 0.85rem;
    font-weight: 400;
    white-space: nowrap;
  }
</style>
