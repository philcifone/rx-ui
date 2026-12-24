<script lang="ts">
  // The Toolbox of a step (or a group): opacity, and the mask that decides
  // where the result shows. The parts are only listed here; a tap on one,
  // or adding one, opens the mask screen (MaskScreen), where they are
  // worked on. With no parts there is no mask: the step shows everywhere.
  import Copy from '@lucide/svelte/icons/copy';
  import Plus from '@lucide/svelte/icons/plus';
  import type { Mask } from './mask';
  import MaskAdd from './MaskAdd.svelte';
  import type { MaskHost } from './maskhost';
  import MaskParts from './MaskParts.svelte';
  import Toolbox from './Toolbox.svelte';

  interface Props {
    host: MaskHost;
    /** The step's or the group's. */
    id: string;
    mask?: Mask;
    opacity: number;
    onopacity: (v: number) => void;
    /** It runs, and there is a photo to show it on. */
    usable: boolean;
    open: boolean;
    ontoggle: () => void;
    /** A word after the heading, as "group" on a group's. */
    tag?: string;
    /** What it is called here: "step", "jam", "group". */
    what?: string;
  }
  let { host, id, mask, opacity, onopacity, usable, open, ontoggle, tag, what = 'step' }: Props = $props();

  const ops = $derived(mask?.op ?? []);
  let adding = $state(false);
  let copied = $state('');
  let timer: ReturnType<typeof setTimeout> | undefined;
  function copy() {
    host.copyMaskOps(id);
    const n = host.maskClipboard.length;
    copied = `Copied ${n} ${n === 1 ? 'part' : 'parts'}`;
    clearTimeout(timer);
    timer = setTimeout(() => (copied = ''), 1600);
  }
</script>

{#snippet add()}
  <MaskAdd
    onadd={(shape) => {
      adding = false;
      host.addComponent(id, shape);
    }}
    onpaste={() => {
      adding = false;
      host.pasteMaskOps(id);
    }}
    copied={host.maskClipboard.length}
    disabled={!usable}
  />
{/snippet}

<Toolbox {open} {ontoggle} set={opacity < 1 || !!mask} {tag} holds="masks &amp; opacity">
  <div class="body">
    <label class="row">
      <span class="lbl">Opacity</span>
      <input
        type="range"
        min="0"
        max="100"
        step="1"
        value={Math.round(opacity * 100)}
        style:--pct="{opacity * 100}%"
        oninput={(e) => onopacity(Number(e.currentTarget.value) / 100)}
        onchange={() => host.commit()}
      />
      <span class="val">{Math.round(opacity * 100)}%</span>
    </label>

    {#if !mask}
      <p class="dim note">No mask: the {what} shows everywhere. Start one with:</p>
      {@render add()}
    {:else}
      <div class="segmented" role="radiogroup" aria-label="Where the {what} shows">
        {#each [false, true] as out (out)}
          <button role="radio" aria-checked={!!mask.invert === out} class={{ on: !!mask.invert === out }} onclick={() => host.updateMask(id, { invert: out })}>
            {out ? 'Paint out' : 'Paint in'}
          </button>
        {/each}
      </div>
      <MaskParts
        {mask}
        disabled={!usable}
        onpick={(i) => host.selectComponent(id, i)}
        ontoggle={(i) => host.toggleMaskOff(id, i)}
        onremove={(i) => host.removeMaskOps(id, [i])}
      />
      <div class="row actions">
        <button class="plain add" onclick={() => (adding = !adding)} disabled={!usable} aria-expanded={adding || !ops.length}>
          <Plus size={16} strokeWidth={1.75} />
          Add mask
        </button>
        <span class="said dim" aria-live="polite">{copied}</span>
        <button class="icon" onclick={copy} disabled={!usable || !ops.length} title="Copy the whole mask" aria-label="Copy the whole mask">
          <Copy size={17} strokeWidth={1.75} />
        </button>
      </div>
      {#if adding || !ops.length}{@render add()}{/if}
    {/if}
  </div>
</Toolbox>

<style>
  /* What the Toolbox holds, under a hairline of its own (Toolbox says why). */
  .body {
    border-top: var(--hairline);
    padding: 12px 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .row input {
    flex: 1;
    min-width: 0;
  }

  .lbl {
    flex: none;
    width: 5.2em;
    font-size: 0.9rem;
    font-weight: 500;
  }

  .val {
    flex: none;
    min-width: 4.5ch;
    text-align: right;
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
    color: var(--fg-dim);
  }

  .note {
    margin: 0;
    font-size: 0.8rem;
  }

  .actions {
    gap: 2px;
  }

  .add {
    color: var(--accent);
  }

  .said {
    flex: 1;
    text-align: right;
    font-size: 0.8rem;
    padding-right: 4px;
  }
</style>
