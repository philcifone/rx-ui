<script lang="ts">
  // The mask screen: working on a mask takes the steps' place in the panel,
  // so a whole part's settings fit beside (or, on a phone, under) the photo.
  // The header stays put: the mask's name (a tap renames it), the apple that
  // shows or hides the mask, the arrow beside it for the other views and the
  // colors, the trash can and Done. Under it, what the mask is on.
  //
  // A new name for a mask that several steps use is a question when it was opened
  // from one of them: for all, or for a new mask that only this one uses? Both are
  // keys under the name. The first has Done's check, and Done and Enter answer it.
  //
  // Phone (`sheet`): the parts in a strip, then the chosen one in two tabs,
  // its own settings and its Edge; whether it paints in or out is under the
  // tabs, always one tap away. A part with no settings of its own has no
  // tabs. Desktop: the list on top and all of a part's settings under it.
  //
  // In a card (`inline`, a Collage's): the parts and the chosen one's settings
  // as on a phone, without the header or a panel of their own.
  //
  // A hold on a part (or a shift-click) selects several: opacity and feather
  // then set all of them, and copy, cut and remove take them together.
  import Apple from '@lucide/svelte/icons/apple';
  import Check from '@lucide/svelte/icons/check';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
  import Copy from '@lucide/svelte/icons/copy';
  import Eraser from '@lucide/svelte/icons/eraser';
  import MapPin from '@lucide/svelte/icons/map-pin';
  import MapPinOff from '@lucide/svelte/icons/map-pin-off';
  import Lasso from '@lucide/svelte/icons/lasso';
  import Paintbrush from '@lucide/svelte/icons/paintbrush';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Plus from '@lucide/svelte/icons/plus';
  import Scissors from '@lucide/svelte/icons/scissors';
  import Spline from '@lucide/svelte/icons/spline';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Unlink from '@lucide/svelte/icons/unlink';
  import X from '@lucide/svelte/icons/x';
  import BandRange from './BandRange.svelte';
  import ConfirmKeys from './ConfirmKeys.svelte';
  import DoneKey from './DoneKey.svelte';
  import DualRange from './DualRange.svelte';
  import { hold, tip } from './hold';
  import {
    KIND_LABEL,
    KIND_SIGN,
    FLOW_MIN,
    GRAY_STOPS,
    HUE_STOPS,
    TINTS,
    brushScale,
    inUse,
    featherScale,
    growScale,
    kindOf,
    opFeather,
    opGrow,
    opRefine,
    partName,
    signedPercent,
    usedBy,
    refineScale,
    opOpacity,
    percent,
    type MaskKind,
    type MaskLook,
    type MaskOp,
    type Press,
    type Tint,
  } from './mask';
  import { useOf, usedOnce } from './lists';
  import AddMaskKey from './AddMaskKey.svelte';
  import MaskAdd from './MaskAdd.svelte';
  import { MAX_COLORS, grayness } from './maskcolor';
  import type { MaskHost } from './maskhost';
  import { partIcon } from './maskicons';
  import MaskParts from './MaskParts.svelte';
  import MaskToggle from './MaskToggle.svelte';
  import SliderRow from './SliderRow.svelte';
  import SwitchKey from './SwitchKey.svelte';
  import TextCard from './TextCard.svelte';
  import { OFF_PATHS } from './offpaths';
  import Slashed from './Slashed.svelte';
  import { SLIDER_STEPS } from './slider';
  import { STEPS, count, type Noun } from './words';
  import XMark from './XMark.svelte';

  interface Props {
    host: MaskHost;
    /** In a phone's bottom sheet. */
    sheet?: boolean;
    /** In a step's card. */
    inline?: boolean;
    /** What steps are called here. */
    words?: Noun;
  }
  let { host, sheet = false, inline = false, words = STEPS }: Props = $props();

  const id = $derived(host.masking ?? '');
  const mask = $derived(host.maskTarget?.mask);
  const ops = $derived(mask?.op ?? []);
  const active = $derived(host.activeOp);
  const op = $derived(active === null ? null : (ops[active] ?? null));
  const several = $derived(host.selected.length > 1);
  const tool = $derived(host.tool);

  let adding = $state(false);
  const menu = $derived(adding || !ops.length);

  type Tab = 'own' | 'edge';
  let tab = $state<Tab>('own');
  const OWN: MaskOp['shape'][] = ['brush', 'path', 'text', 'brightness', 'color', 'piece', 'mask'];
  const own = $derived(!!op && OWN.includes(op.shape));
  const name = $derived(op ? partName(op, host.maskLists) : '');
  const tabs = $derived<{ id: Tab; name: string }[]>([
    { id: 'own', name },
    { id: 'edge', name: 'Edge' },
  ]);
  const at = $derived(own ? tab : 'edge');

  const LOOKS: { id: MaskLook; name: string }[] = [
    { id: 'color', name: 'Color' },
    { id: 'bw', name: 'B&W' },
    { id: 'cutout', name: 'Cutout' },
  ];
  // A lone part has nothing to limit.
  const kinds = $derived<MaskKind[]>(ops.length > 1 ? ['in', 'out', 'intersect'] : ['in', 'out']);
  const KIND_TITLE: Record<MaskKind, string> = {
    in: 'Part of the mask',
    out: 'Left out of the mask',
    intersect: 'The mask above it, only where this is too',
  };
  const rgb = (t: Tint) => `rgb(${TINTS[t].join(' ')})`;

  const picked = $derived(op?.shape === 'path' && host.penPoint !== null ? (op.points[host.penPoint] ?? null) : null);

  /** The listed mask open here, or the one the part in hand uses. */
  const number = $derived(host.maskTarget?.listed ? (host.maskTarget.number ?? 0) : op?.shape === 'mask' ? op.mask : 0);
  const use = $derived(number ? useOf(number, [...host.maskUsers], host.maskLists) : null);

  // Its name, and what it is on.
  const title = $derived(host.maskTarget?.name ?? '');
  const from = $derived(host.maskTarget?.from);
  const on = $derived(host.maskTarget?.on ?? []);
  const draft = $derived(host.maskDraft?.trim() ?? '');
  /** The name typed is a new one, and it matters for whom. */
  const forWhom = $derived(!!from && on.length > 1 && !!draft && draft !== title);
  const where = $derived.by(() => {
    if (!ops.length && use?.any) return 'Empty: what uses it shows nowhere.';
    if (!on.length) return use?.any ? 'Used in another mask, or a cut' : `Not on any ${words.one} yet`;
    if (on.length === 1) return `On ${on[0]}`;
    return on.length === 2 ? `On ${on[0]} and ${on[1]}: a change shows in both` : `On ${count(on.length, words)}: a change shows in all`;
  });
  /** Done with the name: all that use the mask get to see it. */
  function rename() {
    const name = host.maskDraft;
    host.maskDraft = null;
    if (name !== null) host.renameMask(number, name);
  }
  /** Typing starts with the whole name selected, to type over. */
  const typing = (field: HTMLInputElement) => {
    field.focus();
    field.select();
  };

  /** What the header's trash can takes out: the parts in hand, or all of it. On
   *  a desktop each part has its own in the list. One that steps use stays. */
  const removals = $derived.by(() => {
    const chosen = $state.snapshot(host.selected);
    const [listed, any] = [!!host.maskTarget?.listed, !!use?.any];
    const off = { name: 'Take off', Icon: XMark, title: `${from?.name} shows everywhere again; the mask stays in Masks`, act: () => host.takeOffMask(from!.id) };
    // The one it is on, and nothing else, may let it go for good.
    const gone = !!from && usedOnce(number, [...host.maskUsers], host.maskLists);
    const parts = {
      name: several ? `Remove ${chosen.length} parts` : 'Remove part',
      title: 'Take it out of the mask',
      act: () => host.removeMaskOps(id, chosen),
    };
    const whole = {
      name: 'Delete mask',
      title: 'Delete the whole mask for good',
      act: () => (from ? host.takeOffMask(from.id, true) : listed ? host.removeMask(number) : host.removeMaskOps(id, ops.map((_, i) => i))),
    };
    const some = sheet && chosen.length > 0 && !adding && (chosen.length < ops.length || (listed && any && !from));
    if (listed && from) return some ? [parts, off] : [off, ...(gone ? [whole] : [])];
    return [...(some ? [parts] : []), ...((listed ? !any : sheet && ops.length) ? [whole] : [])];
  });
  let asking = $state(false);
  // Another part or mask in hand: the question was about the last one.
  $effect(() => {
    void [id, host.activeOp, host.selected.length, ops.length];
    asking = false;
  });

  /** The color in hand of a color range. */
  const pin = $derived(op?.shape === 'color' && op.color?.length ? Math.min(host.colorPin ?? 0, op.color.length - 1) : null);
  const inHand = $derived(op?.shape === 'color' && pin !== null ? (op.color?.[pin] ?? null) : null);
  const gray = $derived(!!inHand && grayness(inHand.rgb) === 1);
  /** Change it: its hues, or its light. */
  function band(i: number, patch: { hue?: [number, number]; light?: [number, number] }) {
    if (op?.shape !== 'color') return;
    const color = ($state.snapshot(op.color) ?? []).map((c, k) => (k === pin ? { ...c, ...patch } : c));
    host.updateMaskOp(id, i, { color }, false);
  }
  function dropColor(i: number) {
    if (op?.shape !== 'color' || pin === null) return;
    const color = ($state.snapshot(op.color) ?? []).filter((_, k) => k !== pin);
    host.updateMaskOp(id, i, { color });
    host.colorPin = color.length ? Math.min(pin, color.length - 1) : null;
  }

  const PRESSES: { id: Press; name: string; title: string }[] = [
    { id: 'flow', name: 'Strength', title: 'Pressing harder lays down more' },
    { id: 'size', name: 'Size', title: 'Pressing harder paints wider' },
    { id: 'both', name: 'Both', title: 'Pressing harder lays down more, and wider' },
  ];
  const WHICH = [
    { id: 'copy', name: 'Copies' },
    { id: 'original', name: 'Original' },
    { id: 'both', name: 'Both' },
  ] as const;

  function look(next: Partial<{ look: MaskLook; tint: Tint }>) {
    // Picking a view shows it.
    host.setTool({ ...next, ...(tool.show ? {} : { show: true }) });
  }

  // The chip of the part in hand stays in sight.
  let strip = $state<HTMLElement>();
  $effect(() => {
    void [active, ops.length];
    strip?.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
</script>

{#snippet slider(o: {
  name: string;
  at: number;
  max: number;
  text: string;
  /** What it would read at a position, where several read the same. */
  reads?: (v: number) => string;
  set: (v: number) => void;
  done?: () => void;
  title?: string;
  /** Where it rests: a double tap goes there. */
  home?: number;
  middle?: boolean;
})}
  <SliderRow
    name={o.name}
    pos={o.at}
    max={o.max}
    defaultPos={o.home}
    middle={o.middle}
    value={o.text}
    chars={o.middle ? 5 : 4}
    rest={o.at === o.home}
    title={o.title}
    at={o.reads}
    oninput={o.set}
    onchange={() => o.done?.()}
    onreset={o.home === undefined
      ? undefined
      : () => {
          o.set(o.home ?? 0);
          o.done?.();
        }}
  />
{/snippet}

{#snippet original(p: Extract<MaskOp, { shape: 'color' | 'brightness' }>, i: number)}
  <!-- A piece is always cut from the original. -->
  {#if !host.maskTarget?.number || host.maskTarget.listed}
    <label class="row">
      <span class="grow small">Read the original photo</span>
      <SwitchKey
        on={!!p.original}
        label="Read the original photo"
        onclick={() => host.updateMaskOp(id, i, { original: !p.original || undefined })}
        title="Off: the picture as the steps above have made it"
      />
    </label>
  {/if}
{/snippet}

{#snippet ownSettings(p: MaskOp, i: number)}
  {#if p.shape === 'brush'}
    <div class="segmented" role="radiogroup" aria-label="Brush">
      <button role="radio" aria-checked={tool.tool === 'paint'} class={{ on: tool.tool === 'paint' }} onclick={() => host.setTool({ tool: 'paint' })} title="Paint (B)">
        <Paintbrush size={15} strokeWidth={1.75} /> Paint
      </button>
      <button role="radio" aria-checked={tool.tool === 'erase'} class={{ on: tool.tool === 'erase' }} onclick={() => host.setTool({ tool: 'erase' })} title="Erase (E)">
        <Eraser size={15} strokeWidth={1.75} /> Erase
      </button>
    </div>
    {@render slider({
      name: 'Size',
      at: brushScale.toSlider(tool.size),
      max: SLIDER_STEPS,
      text: percent(tool.size),
      reads: (v) => percent(brushScale.fromSlider(v)),
      set: (v) => host.setTool({ size: brushScale.fromSlider(v) }),
      title: 'Brush size ([ and ] keys)',
    })}
    {@render slider({
      name: 'Hardness',
      at: Math.round(tool.hardness * 100),
      max: 100,
      text: `${Math.round(tool.hardness * 100)}%`,
      set: (v) => host.setTool({ hardness: v / 100 }),
      title: 'How crisp the edge of the strokes you paint next is',
    })}
    {@render slider({
      name: 'Flow',
      at: Math.round(tool.flow * 100),
      max: 100,
      text: `${Math.round(tool.flow * 100)}%`,
      set: (v) => host.setTool({ flow: Math.max(FLOW_MIN, v / 100) }),
      title: 'How much each stroke lays down: strokes over one another add up',
    })}
    {#if tool.pen}
      <div class="row">
        <span class="lbl">Pressure</span>
        <div class="segmented grow" role="radiogroup" aria-label="What pressing harder with a pen changes">
          {#each PRESSES.map((o) => ({ ...o, on: tool.press === o.id })) as o (o.id)}
            <button role="radio" aria-checked={o.on} class={{ on: o.on }} onclick={() => host.setTool({ press: o.id })} title={o.title}>{o.name}</button>
          {/each}
        </div>
      </div>
    {/if}
  {:else if p.shape === 'color'}
    {#if p.color && inHand}
      <div class="row tight">
        <div class="swatches wrap" role="radiogroup" aria-label="Colors">
          {#each p.color as { rgb: [r, g, b] }, k (k)}
            <button
              class={['swatch', { on: k === pin }]}
              role="radio"
              aria-checked={k === pin}
              aria-label="Color {k + 1}"
              style:--swatch="rgb({r} {g} {b})"
              onclick={() => (host.colorPin = k)}
            ></button>
          {/each}
        </div>
        <span class="grow"></span>
        <button class="icon" onclick={() => host.setTool({ pins: !tool.pins })} aria-pressed={tool.pins} title={tool.pins ? 'Hide the pins' : 'Show the pins'} aria-label="Show the pins" {@attach tip}>
          {#if tool.pins}<MapPin size={17} strokeWidth={1.75} />{:else}<MapPinOff size={17} strokeWidth={1.75} />{/if}
        </button>
        <button class="icon danger" onclick={() => dropColor(i)} title="Remove this color" aria-label="Remove this color" {@attach tip}>
          <X size={17} strokeWidth={1.75} />
        </button>
      </div>
      <SliderRow name="Hues">
        <BandRange span={inHand.hue} stops={HUE_STOPS} round label="Hues" disabled={gray} oninput={(hue) => band(i, { hue })} onchange={() => host.commit()} />
      </SliderRow>
      <SliderRow name="Dark to light">
        <BandRange span={inHand.light} stops={GRAY_STOPS} label="Dark to light" oninput={(light) => band(i, { light })} onchange={() => host.commit()} />
      </SliderRow>
      {#if gray}<p class="note dim">This one is gray, so only its light counts.</p>{/if}
      <p class="note dim">{p.color.length < MAX_COLORS ? 'Tap another color to add it; drag away from it to take in more like it.' : `${MAX_COLORS} colors is the most. Drag a pin to move it.`}</p>
    {:else}
      <p class="note dim">Tap a color on the photo. Drag away from it to take in more like it.</p>
    {/if}
    {@render original(p, i)}
  {:else if p.shape === 'text'}
    <TextCard
      text={p}
      onchange={(patch, done) => {
        // The last touch of a change only ends it.
        if (Object.keys(patch).length) host.updateMaskOp(id, i, patch, done);
        else if (done) host.commit();
      }}
    />
  {:else if p.shape === 'piece'}
    <div class="segmented" role="radiogroup" aria-label="Which of them">
      {#each WHICH.map((w) => ({ ...w, on: (p.which ?? 'copy') === w.id })) as w (w.id)}
        <button role="radio" aria-checked={w.on} class={{ on: w.on }} onclick={() => host.updateMaskOp(id, i, { which: w.id === 'copy' ? undefined : w.id })}>{w.name}</button>
      {/each}
    </div>
    <p class="note dim">It follows the piece as you move its copies.</p>
  {:else if p.shape === 'mask'}
    <div class="row tight">
      <span class="note dim grow">
        {(use?.steps ?? 0) > 1 ? `On ${count(use?.steps ?? 0, words)}: a change shows in all of them.` : 'One of the masks in Masks.'}
      </span>
      <button class="icon" onclick={() => host.editMask(p.mask)} title="Change it, wherever it is used" aria-label="Change this mask, wherever it is used" {@attach tip}>
        <Pencil size={17} strokeWidth={1.75} />
      </button>
      <button class="icon" onclick={() => host.unlinkMask(id, i)} title="Cut the link: changes to {name} no longer show here" aria-label="Cut the link to {name}" {@attach tip}>
        <Unlink size={17} strokeWidth={1.75} />
      </button>
    </div>
  {:else if p.shape === 'brightness'}
    <SliderRow name="Range" value="{Math.round(p.low * 100)}-{Math.round(p.high * 100)}">
      <DualRange
        lo={Math.round(p.low * 100)}
        hi={Math.round(p.high * 100)}
        step={1}
        labelLo="Darkest brightness included"
        labelHi="Brightest brightness included"
        oninput={(lo, hi) => host.updateMaskOp(id, i, { low: lo / 100, high: hi / 100 }, false)}
        onchange={() => host.commit()}
      />
    </SliderRow>
    {@render slider({
      name: 'Soft',
      at: Math.round(p.soft * 200),
      max: 100,
      text: String(Math.round(p.soft * 100)),
      set: (v) => host.updateMaskOp(id, i, { soft: v / 200 }, false),
      done: () => host.commit(),
      title: 'How gently it starts and ends',
    })}
    {@render original(p, i)}
  {:else if p.shape === 'path'}
    {#if p.loop && p.points.length < 3}
      <p class="note dim">Draw round something with one finger. It closes by itself.</p>
    {:else if host.penPlacing}
      <div class="row">
        <span class="note dim grow">Tap to add points; drag as you place one to curve its sides. Tap the first point to close.</span>
        <button class="button" onclick={() => host.finishPen()} title="Stop adding points (Enter)">
          <Check size={15} strokeWidth={1.75} /> Finish
        </button>
      </div>
    {:else if picked}
      <div class="row">
        <div class="segmented grow" role="radiogroup" aria-label="Point">
          <button role="radio" aria-checked={picked.length !== 4} class={{ on: picked.length !== 4 }} onclick={() => picked.length === 4 && host.togglePenSmooth()} title="A sharp corner">Corner</button>
          <button role="radio" aria-checked={picked.length === 4} class={{ on: picked.length === 4 }} onclick={() => picked.length !== 4 && host.togglePenSmooth()} title="Handles that curve its sides">
            <Spline size={14} strokeWidth={1.75} /> Smooth
          </button>
        </div>
        <button class="icon" onclick={() => host.removePenPoint()} disabled={p.points.length <= 1} title="Remove this point (Delete)" aria-label="Remove this point">
          <X size={17} strokeWidth={1.75} />
        </button>
      </div>
    {:else}
      <div class="row">
        <span class="note dim grow">Drag its points. Tap a side to add one, or a point for its handles.</span>
        {#if p.loop}
          <button class="icon" onclick={() => host.setPenPoints([])} title="Draw it again" aria-label="Draw the loop again" {@attach tip}>
            <Lasso size={17} strokeWidth={1.75} />
          </button>
        {/if}
      </div>
    {/if}
  {/if}
{/snippet}

{#snippet edge(p: MaskOp)}
  {@render slider({
    name: 'Opacity',
    home: 100,
    at: Math.round(opOpacity(p) * 100),
    max: 100,
    text: `${Math.round(opOpacity(p) * 100)}%`,
    set: (v) => host.setOpsBlend(id, { opacity: v / 100 }, false),
    done: () => host.commit(),
  })}
  {@render slider({
    name: 'Grow',
    at: growScale.toSlider(opGrow(p)),
    max: SLIDER_STEPS,
    text: signedPercent(opGrow(p)),
    reads: (v) => signedPercent(growScale.fromSlider(v)),
    set: (v) => host.setOpsBlend(id, { grow: growScale.fromSlider(v) }, false),
    done: () => host.commit(),
    title: 'Moves every edge of this part out, or in',
    middle: true,
    home: growScale.toSlider(0),
  })}
  {#if host.maskEdges}
    {@render slider({
      name: 'Refine',
      home: 0,
      at: refineScale.toSlider(opRefine(p)),
      max: SLIDER_STEPS,
      text: percent(opRefine(p)),
      reads: (v) => percent(refineScale.fromSlider(v)),
      set: (v) => host.setOpsBlend(id, { refine: refineScale.fromSlider(v) }, false),
      done: () => host.commit(),
      title: "Settles this part onto the photo's own edges, looking this far around for them",
    })}
  {/if}
  {@render slider({
    name: 'Feather',
    home: 0,
    at: featherScale.toSlider(opFeather(p)),
    max: SLIDER_STEPS,
    text: percent(opFeather(p)),
    reads: (v) => percent(featherScale.fromSlider(v)),
    set: (v) => host.setOpsBlend(id, { feather: featherScale.fromSlider(v) }, false),
    done: () => host.commit(),
    title: 'Softens the edge of everything in this part, painted or drawn',
  })}
{/snippet}

{#snippet join(p: MaskOp, i: number)}
  <div class="segmented grow" role="radiogroup" aria-label="In or out">
    {#each kinds.map((k) => ({ k, on: kindOf(mask, p) === k })) as { k, on } (k)}
      <button role="radio" aria-checked={on} class={{ on }} onclick={() => host.setMaskOpKind(id, i, k)} title={KIND_TITLE[k]}>{KIND_LABEL[k]}</button>
    {/each}
  </div>
{/snippet}

{#snippet clipboard()}
  <button class="icon" onclick={() => host.copyMaskOps(id)} disabled={!host.selected.length} title="Copy" aria-label="Copy the selected parts">
    <Copy size={17} strokeWidth={1.75} />
  </button>
  <button class="icon" onclick={() => host.cutMaskOps(id)} disabled={!host.selected.length} title="Cut (paste into another step to move it)" aria-label="Cut the selected parts">
    <Scissors size={17} strokeWidth={1.75} />
  </button>
  <button class="icon" onclick={() => host.pasteMaskOps(id)} disabled={!host.maskClipboard.length} title="Paste" aria-label="Paste">
    <ClipboardPaste size={17} strokeWidth={1.75} />
  </button>
{/snippet}

{#snippet trash()}
  <button class="icon danger" onclick={() => host.removeMaskOps(id, $state.snapshot(host.selected))} title="Remove" aria-label={several ? 'Remove the selected parts' : 'Remove this part'}>
    <Trash2 size={17} strokeWidth={1.75} />
  </button>
{/snippet}

{#snippet addMenu()}
  <MaskAdd
    {host}
    within={host.maskTarget?.number}
    onadd={(start) => {
      adding = false;
      tab = 'own';
      host.addComponent(id, start);
    }}
    onpaste={() => {
      adding = false;
      host.pasteMaskOps(id);
    }}
  />
{/snippet}

<div class={['screen', { sheet, inline }]} role="group" aria-label="Mask">
  {#if !inline}
  <div class="head lip">
    {#if host.maskDraft !== null}
      <input
        class="title"
        type="text"
        aria-label="Name"
        maxlength="60"
        data-room={from && on.length > 1 ? 88 : undefined}
        value={host.maskDraft}
        oninput={(e) => (host.maskDraft = e.currentTarget.value)}
        onblur={() => !forWhom && rename()}
        onkeydown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') rename();
          else if (e.key === 'Escape') host.maskDraft = null;
        }}
        {@attach typing}
      />
    {:else if host.maskTarget?.listed}
      <h3 class="title">
        <button class="rename serif" onclick={() => (host.maskDraft = title)} title="Rename">
          <span>{title}</span>
          <Pencil size={15} strokeWidth={1.75} />
        </button>
      </h3>
    {:else}
      <h3 class="title serif"><span class="dim">Mask:</span> {title}</h3>
    {/if}
    <!-- While it asks, the question has the row. -->
    {#if !asking}
      <button
        class="icon"
        onclick={() => host.setTool({ show: !tool.show })}
        aria-pressed={tool.show}
        aria-label="Show the mask"
        title={tool.show ? 'Hide the mask to see the picture' : 'Show the mask'}
      >
        {#if tool.show}<Apple size={19} strokeWidth={1.75} style="fill: {rgb(tool.tint)}" />{:else}<Slashed paths={OFF_PATHS.apple} size={19} />{/if}
      </button>
      <button
        class={['icon arrow', { open: tool.views }]}
        onclick={() => host.setTool({ views: !tool.views })}
        aria-expanded={tool.views}
        aria-label="Mask views and colors"
        title="Mask views and colors"
      >
        <ChevronDown size={17} strokeWidth={1.75} />
      </button>
    {/if}
    {#if sheet || host.maskTarget?.listed}
      <ConfirmKeys bind:asking title={removals.length ? 'Remove' : 'In use: it can be removed once nothing uses it'} Icon={Trash2} choices={removals} />
    {/if}
    <span class="apart"></span>
    <DoneKey title="Done with the mask (Enter)" onclick={() => host.stopMasking()} />
  </div>
  {#if host.maskTarget?.listed}
    <div class="where dim">
      {#if forWhom && from}
        <button class="raised glow lit" onclick={rename}>
          <Check size={17} strokeWidth={1.75} />
          <span>{on.length === 2 ? 'Rename on both' : `Rename on all ${on.length}`}</span>
        </button>
        <button class="raised glow lit" onclick={() => host.splitMask()}>
          <Unlink size={17} strokeWidth={1.75} />
          <span>Save as new mask for {from.name}</span>
        </button>
      {:else}<span>{where}</span>{/if}
    </div>
  {/if}
  {/if}

  <div class={['settings', { 'scroll-well': !inline }]}>
    {#if tool.views && !inline}
      <div class="card views">
        <div class="segmented looks" role="radiogroup" aria-label="Show the mask as">
          {#each LOOKS.map((l) => ({ ...l, on: tool.show && tool.look === l.id })) as { on, ...l } (l.id)}
            <button role="radio" aria-checked={on} class={{ on }} onclick={() => look({ look: l.id })}>{l.name}</button>
          {/each}
        </div>
        <div class="swatches" role="radiogroup" aria-label="Mask color">
          {#each Object.keys(TINTS) as Tint[] as t (t)}
            <button
              class={['swatch', { on: tool.tint === t }]}
              role="radio"
              aria-checked={tool.tint === t}
              aria-label={t}
              title={t[0].toUpperCase() + t.slice(1)}
              style:--swatch={rgb(t)}
              onclick={() => look({ tint: t, look: 'color' })}
            ></button>
          {/each}
        </div>
      </div>
    {/if}

    {#if sheet || inline}
      <div class="strip" bind:this={strip} aria-label="Mask parts">
        {#each ops.map((p) => ({ p, Icon: partIcon(p), name: partName(p, host.maskLists) })) as { p, Icon, name }, i (i)}
          <button
            class={['button chip', { on: i === active && !adding, more: several && host.selected.includes(i), off: p.off || mask?.off }]}
            aria-pressed={i === active}
            aria-label={name}
            title={name}
            onclick={() => {
              adding = false;
              host.selectComponent(id, i);
            }}
            {@attach hold(() => host.toggleSelected(id, i), { touchOnly: true })}
          >
            {#if ops.length > 1 || kindOf(mask, p) !== 'in'}<span class="sign">{KIND_SIGN[kindOf(mask, p)]}</span>{/if}
            <Icon size={18} strokeWidth={1.75} />
          </button>
        {/each}
        {#if ops.length}
          <button class={['button chip', { on: adding }]} onclick={() => (adding = !adding)} aria-expanded={adding} aria-label={inline ? undefined : 'Add a part'} title="Add a part">
            <Plus size={18} strokeWidth={1.75} />
            {#if inline}Add to cut{/if}
          </button>
        {/if}
      </div>
      {#if menu}
        <div class="card">{@render addMenu()}</div>
      {:else if op && active !== null}
        <div class="card">
          {#if several}
            <div class="row part">
              <span class="serif grow">{host.selected.length} parts</span>
              {@render clipboard()}
              {#if inline}{@render trash()}{/if}
            </div>
            {@render edge(op)}
          {:else}
            <!-- The chip and the first tab say which part it is. -->
            <div class="row part">
              {#if own}
                <div class="segmented grow" role="tablist" aria-label="Settings">
                  {#each tabs as t (t.id)}
                    <button role="tab" aria-selected={at === t.id} class={{ on: at === t.id }} onclick={() => (tab = t.id)}>{t.name}</button>
                  {/each}
                </div>
              {:else}{@render join(op, active)}{/if}
              <MaskToggle off={!!op.off || !!mask?.off} what="this part" onclick={() => host.toggleMaskOff(id, active)} />
              {#if inline}{@render trash()}{/if}
            </div>
            {#if own}<div class="row">{@render join(op, active)}</div>{/if}
            {#if at === 'own'}
              {@render ownSettings(op, active)}
            {:else}
              {@render edge(op)}
              <div class="row">
                <span class="grow"></span>
                {@render clipboard()}
              </div>
            {/if}
          {/if}
        </div>
      {/if}
    {:else}
      <div class="card">
        {#if mask && ops.length}
          <MaskParts
            {mask}
            lists={host.maskLists}
            {active}
            selected={host.selected}
            onpick={(i) => host.selectComponent(id, i)}
            onselect={(i) => host.toggleSelected(id, i)}
            ontoggle={(i) => host.toggleMaskOff(id, i)}
            onremove={(i) => host.removeMaskOps(id, [i])}
          />
          <div class="row tight">
            <AddMaskKey bind:open={adding} lit={inUse(mask)} />
            <span class="grow"></span>
            {@render clipboard()}
          </div>
        {/if}
        {#if menu}{@render addMenu()}{/if}
      </div>
      {#if op && active !== null}
        <div class="card">
          <span class="serif">{several ? `${host.selected.length} parts` : name}</span>
          {#if !several}
            <div class="row">{@render join(op, active)}</div>
            {@render ownSettings(op, active)}
          {/if}
          {@render edge(op)}
        </div>
      {/if}
    {/if}
  </div>
</div>

<style>
  .screen {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    position: relative;
  }

  /* The shade at the panel's foot; the header casts the upper one. */
  .screen::after {
    content: '';
    position: absolute;
    z-index: 1;
    inset: auto 0 0;
    height: var(--lip-depth);
    pointer-events: none;
    box-shadow: var(--lip-shade-up);
  }

  /* As every tool's header: as high as a finger needs, its keys centered. */
  .head {
    flex: none;
    position: relative; /* its shade falls over the settings */
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 2px;
    min-height: 44px;
    padding: 0 var(--pad) 0 calc(var(--pad) + 4px);
    --under: var(--pane, var(--bg));
    background: var(--under);
  }

  /* An iPhone zooms the page into a box whose text is under 16 px. */
  input.title {
    font-size: max(16px, 1rem);
  }

  .title {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 1rem;
    font-weight: 400;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Two keys side by side need more than two icons do. */
  .apart {
    width: 6px;
  }

  input.title {
    min-height: 34px;
    margin-right: 6px;
    font-family: var(--font-head);
  }

  .rename {
    max-width: 100%;
    gap: 7px;
    padding: 4px 0;
    background: none;
    border: none;
    color: inherit;
    font-size: inherit;
    font-weight: inherit;
  }

  .rename span {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .rename :global(svg) {
    flex: none;
    color: var(--accent);
  }

  .where {
    flex: none;
    position: relative;
    z-index: 1; /* the name's ring lies over it */
    margin-top: -2px;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 4px var(--pad) 8px calc(var(--pad) + 4px);
    --under: var(--pane, var(--bg));
    background: var(--under);
    font-size: 0.85rem;
    line-height: 1.3;
  }

  .where button {
    display: flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    min-height: 34px;
    padding: 4px 11px;
    font-size: 0.85rem;
    font-weight: 400;
    color: var(--fg);
  }

  .where button span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* The arrow belongs to the apple. */
  .arrow {
    margin: 0 6px 0 -6px;
    min-width: 28px;
    padding-inline: 2px;
    transition: transform 0.15s;
  }

  .arrow.open :global(svg) {
    transform: rotate(180deg);
  }

  .settings {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--fill-strong) transparent;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 14px var(--pad) calc(var(--pad) + env(safe-area-inset-bottom));
  }

  /* In a card: its own parts, one under another. */
  .inline,
  .inline .settings {
    display: contents;
  }
  .inline::after {
    display: none;
  }
  .inline .card {
    --under: var(--card);
    padding: 0;
    background: none;
    box-shadow: none;
  }
  .inline .strip {
    margin: -4px -14px;
    padding: 4px 14px 9px;
  }

  .card {
    --under: var(--card);
    background: var(--card);
    box-shadow: var(--raised-low);
    border-radius: var(--radius-lg);
    padding: 12px;
    display: flex;
    flex-direction: column;
    --row-gap: 11px;
    gap: var(--row-gap);
  }

  .row,
  .views {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .row.tight,
  .row.part {
    gap: 4px;
  }

  .views {
    flex-direction: row;
    flex-wrap: wrap;
    justify-content: space-between;
  }

  /* As wide as its words: beside the colors, or over them on a narrow pane. */
  .looks {
    flex: 1 0 auto;
  }

  .looks button {
    padding-inline: 8px;
    white-space: nowrap;
  }

  .grow {
    flex: 1;
    min-width: 0;
  }

  .lbl {
    flex: none;
    width: var(--name-w, 6.4em);
    font-size: 0.85rem;
    line-height: 1.15;
    color: var(--fg-dim);
  }

  .note {
    margin: 0;
    font-size: 0.8rem;
  }

  .small {
    font-size: 0.9rem;
  }


  .segmented button {
    gap: 6px;
  }

  .strip {
    flex: none;
    display: flex;
    gap: 9px;
    overflow-x: auto;
    scrollbar-width: none;
    /* Room for the chips' shadows, inside what is clipped. */
    margin: -4px calc(var(--pad) * -1);
    padding: 4px var(--pad) 9px;
  }

  .chip {
    flex: none;
    gap: 7px;
    min-width: 48px;
    min-height: 40px;
    padding: 4px 11px;
    justify-content: center;
    white-space: nowrap;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }

  .chip.on {
    --under: color-mix(in srgb, var(--accent) 22%, var(--card));
    background: var(--under);
    color: var(--accent);
  }

  .chip.more {
    outline: 1.5px solid var(--accent);
    outline-offset: -1.5px;
  }

  .chip.off {
    opacity: 0.6;
  }

  .chip .sign {
    width: 22px;
    height: 22px;
    display: grid;
    place-items: center;
    border-radius: 6px;
    background: var(--fill-strong);
    color: var(--fg);
    font-weight: 600;
    line-height: 1;
  }

  .swatches {
    flex: none;
    display: flex;
    gap: 9px;
  }

  .wrap {
    flex: 0 1 auto;
    flex-wrap: wrap;
  }

  .swatch {
    width: 28px;
    height: 28px;
    min-height: 0;
    min-width: 0;
    padding: 0;
    border: 3px solid var(--card);
    border-radius: 50%;
    background: var(--swatch);
    box-shadow: 0 0 0 1px var(--fill-strong);
  }

  .swatch:hover:not(:disabled) {
    background: var(--swatch);
  }

  .swatch.on {
    box-shadow: 0 0 0 2.5px var(--accent);
  }
</style>
