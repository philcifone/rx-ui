<script lang="ts">
  // A key that asks before it acts, in place: a tap turns it into what it would
  // do, in words, for a few seconds; a tap on those does it. With more than one
  // thing it could do, there is a key for each. As the Raw toolbox's key offers
  // Unsmush.
  import type { Component } from 'svelte';
  import { tip } from './hold';

  interface Choice {
    /** On the key: "Delete mask". */
    name: string;
    title?: string;
    act: () => void;
  }
  interface Props {
    /** What the key says before it is asked. */
    title: string;
    Icon: Component<{ size?: number; strokeWidth?: number }>;
    choices: Choice[];
    /** It is asking now. */
    asking?: boolean;
  }
  let { title, Icon, choices, asking = $bindable(false) }: Props = $props();

  /** How long it asks. */
  const ASK_MS = 5000;
  $effect(() => {
    if (!asking) return;
    const t = setTimeout(() => (asking = false), ASK_MS);
    return () => clearTimeout(t);
  });
</script>

{#if asking}
  {#each choices as c (c.name)}
    <button
      class="raised glow lit ask"
      onclick={() => {
        asking = false;
        c.act();
      }}
      title={c.title}
    >
      <Icon size={17} strokeWidth={1.75} />
      {c.name}
    </button>
  {/each}
{:else}
  <button class="icon danger" onclick={() => (asking = true)} disabled={!choices.length} {title} aria-label={title} {@attach tip}>
    <Icon size={18} strokeWidth={1.75} />
  </button>
{/if}

<style>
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
