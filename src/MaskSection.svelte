<script lang="ts">
  // How a step (or a group) applies: its opacity, and the mask that decides
  // where the result shows. A plain section of its card, under a hairline of
  // its own, always in sight. The parts are only listed here; a tap on one,
  // or adding one, opens the mask screen (MaskScreen), where they are worked
  // on. With no parts there is no mask: the step shows everywhere.
  import Copy from '@lucide/svelte/icons/copy';
  import Plus from '@lucide/svelte/icons/plus';
  import Share from '@lucide/svelte/icons/share';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { tip } from './hold';
  import { listedAs } from './lists';
  import { drawn, type Mask } from './mask';
  import MaskAdd from './MaskAdd.svelte';
  import type { MaskHost } from './maskhost';
  import MaskParts from './MaskParts.svelte';

  interface Props {
    host: MaskHost;
    /** The step's or the group's. */
    id: string;
    mask?: Mask;
    opacity: number;
    onopacity: (v: number) => void;
    /** It runs, and there is a photo to show it on. */
    usable: boolean;
    /** What it is called here: "step", "jam", "group". */
    what?: string;
    /** Whether it may be given a mask here; one it has shows all the same. */
    maskable?: boolean;
  }
  let { host, id, mask, opacity, onopacity, usable, what = 'step', maskable = true }: Props = $props();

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
    {host}
    onadd={(start) => {
      adding = false;
      host.addComponent(id, start);
    }}
    onpaste={() => {
      adding = false;
      host.pasteMaskOps(id);
    }}
    disabled={!usable}
  />
{/snippet}

<section class="blend" aria-label="Opacity and mask">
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

  {#if mask}
    <MaskParts
      {mask}
      lists={host.maskLists}
      disabled={!usable}
      onpick={(i) => host.selectComponent(id, i)}
      ontoggle={(i) => host.toggleMaskOff(id, i)}
      onremove={(i) => host.removeMaskOps(id, [i])}
    />
  {/if}
  {#if maskable || mask}
  <div class="row actions">
    <button class="plain add" onclick={() => (adding = !adding)} disabled={!usable} aria-expanded={adding} title="Choose where this {what} shows">
      <Plus size={16} strokeWidth={1.75} />
      Add mask
    </button>
    <span class="said dim" aria-live="polite">{copied}</span>
    {#if ops.length}
      <button class="icon" onclick={copy} disabled={!usable} title="Copy the whole mask" aria-label="Copy the whole mask">
        <Copy size={17} strokeWidth={1.75} />
      </button>
      {#if !listedAs(mask)}
        <button class="icon" onclick={() => host.saveMask(id)} disabled={!usable || !ops.some(drawn)} title="Add it to Masks, for other {what}s to use" aria-label="Add this mask to Masks" {@attach tip}>
          <Share size={17} strokeWidth={1.75} />
        </button>
      {/if}
      <button class="icon danger" onclick={() => host.removeMaskOps(id, ops.map((_, i) => i))} disabled={!usable} title="Delete the whole mask" aria-label="Delete the whole mask" {@attach tip}>
        <Trash2 size={17} strokeWidth={1.75} />
      </button>
    {/if}
  </div>
  {/if}
  {#if adding}{@render add()}{/if}
</section>

<style>
  .blend {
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
