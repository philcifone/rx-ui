<script lang="ts">
  // How a step (or a group) applies: its opacity, and the mask that decides
  // where the result shows. A plain section of its card, under a hairline of
  // its own, always in sight. The parts are only listed here; a tap on one,
  // or adding one, opens the mask screen (MaskScreen), where they are worked
  // on. With no parts there is no mask: the step shows everywhere.
  //
  // A group's, over its cards, is one line: the opacity and Add mask.
  //
  // The mask is one of the photo's (Masks), by name. The trash can asks: off this
  // step, or, if nothing else uses it, gone from Masks too.
  import Copy from '@lucide/svelte/icons/copy';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { tip } from './hold';
  import ConfirmKeys from './ConfirmKeys.svelte';
  import { listedAs, usedOnce } from './lists';
  import { inUse, type Mask } from './mask';
  import AddMaskKey from './AddMaskKey.svelte';
  import MaskAdd from './MaskAdd.svelte';
  import type { MaskHost } from './maskhost';
  import MaskParts from './MaskParts.svelte';
  import SliderRow from './SliderRow.svelte';
  import XMark from './XMark.svelte';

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

  /** On one line. */
  const tight = $derived(what === 'group');
  const ops = $derived(mask?.op ?? []);
  const number = $derived(listedAs(mask));
  const removals = $derived([
    ...(number ? [{ name: 'Take off', Icon: XMark, title: `This ${what} shows everywhere again; the mask stays in Masks`, act: () => host.takeOffMask(id) }] : []),
    ...(!number || usedOnce(number, [...host.maskUsers], host.maskLists)
      ? [{ name: 'Delete mask', title: 'Delete the mask for good', act: () => host.takeOffMask(id, true) }]
      : []),
  ]);
  let asking = $state(false);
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
    within={number}
    masksFirst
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

{#snippet addKey()}
  <AddMaskKey bind:open={adding} lit={inUse(mask)} disabled={!usable} title="Add mask: choose where this {what} shows" />
{/snippet}

<section class="blend" aria-label="Opacity and mask">
  <div class={{ line: tight }}>
  <SliderRow
    name="Opacity"
    pos={Math.round(opacity * 100)}
    max={100}
    defaultPos={100}
    value="{Math.round(opacity * 100)}%"
    rest={opacity === 1}
    chars={4}
    oninput={(v) => onopacity(v / 100)}
    onchange={() => host.commit()}
    onreset={() => {
      onopacity(1);
      host.commit();
    }}
  />
  {#if tight && (maskable || mask)}{@render addKey()}{/if}
  </div>
  {#if tight && adding}{@render add()}{/if}

  {#if mask}
    <MaskParts
      {mask}
      lists={host.maskLists}
      disabled={!usable}
      onpick={(i) => host.selectComponent(id, i)}
      ontoggle={(i) => host.toggleMaskOff(id, number ? undefined : i)}
      onremove={number ? undefined : (i) => host.removeMaskOps(id, [i])}
    />
  {/if}
  {#if tight ? ops.length : maskable || mask}
  <div class="row actions">
    {#if !tight}{@render addKey()}{/if}
    <span class="said dim" aria-live="polite">{copied}</span>
    {#if ops.length}
      <!-- While it asks, the question has the row. -->
      {#if !asking}
        <button class="icon" onclick={copy} disabled={!usable} title="Copy the whole mask" aria-label="Copy the whole mask">
          <Copy size={17} strokeWidth={1.75} />
        </button>
      {/if}
      <ConfirmKeys bind:asking title="Remove the mask" Icon={Trash2} choices={removals} disabled={!usable} />
    {/if}
  </div>
  {/if}
  {#if adding && !tight}{@render add()}{/if}
</section>

<style>
  .blend {
    border-top: var(--hairline);
    padding: 12px 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .line {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .line > :global(.slider-row) {
    flex: 1;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .actions {
    gap: 2px;
  }

  .said {
    flex: 1;
    text-align: right;
    font-size: 0.8rem;
    padding-right: 4px;
  }
</style>
