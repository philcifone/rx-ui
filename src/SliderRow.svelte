<script lang="ts">
  // One setting on one line: its name, its slider and its value. Each card fits
  // its names and values (rowfit.ts) and the sliders take the rest of its width:
  // they line up within a card, and do not move as a value changes. A very long
  // name takes two lines.
  //
  // - the value is text, or with `field` a number or size to type, which looks
  //   the same until it is touched
  // - `help` is behind a tiny (i), and shows under the row
  // - holding the name peeks at the default, where the app does that
  // - rows follow one another with no gap, being high enough for a finger: a
  //   container with one says it as --row-gap
  // - `children` takes the slider's place (a span with two ends); with no value
  //   it runs to the row's end
  import type { Snippet } from 'svelte';
  import { hold } from './hold';
  import InfoKey from './InfoKey.svelte';
  import RangeInput from './RangeInput.svelte';
  import { fitRow } from './rowfit';

  interface Props {
    name: string;
    /** What a screen reader calls the slider, when not its name. */
    label?: string;
    /** The slider (RangeInput). */
    pos?: number;
    max?: number;
    defaultPos?: number | null;
    middle?: boolean;
    oninput?: (pos: number) => void;
    onchange?: () => void;
    onreset?: () => void;
    onkeydown?: (e: KeyboardEvent) => void;
    at?: (pos: number) => unknown;
    disabled?: boolean;
    /** On hover, over the name and the slider: `help`'s place without an (i). */
    title?: string;
    /** The value as it reads; `rest` while it is the default, which is dim. */
    value?: string;
    rest?: boolean;
    /** The most characters the value can have (`valueChars`, for a parameter):
     *  without it, a value that gets longer moves the slider. */
    chars?: number;
    /** The value can be typed. `onchange` gets the box: a value that is not
     *  taken is put back there. */
    field?: {
      id?: string;
      type: 'number' | 'text';
      min?: number;
      max?: number;
      step?: number;
      placeholder?: string;
      onchange: (box: HTMLInputElement) => void;
    };
    help?: string;
    /** The name is held, and let go; `peeking` meanwhile. */
    onpeek?: () => void;
    onpeekend?: () => void;
    peeking?: boolean;
    children?: Snippet;
  }
  let {
    name,
    label = name,
    pos = 0,
    max,
    defaultPos = null,
    middle = false,
    oninput = () => {},
    onchange = () => {},
    onreset,
    onkeydown,
    at,
    disabled = false,
    title,
    value,
    rest = false,
    chars = value?.length ?? 0,
    field,
    help,
    onpeek,
    onpeekend,
    peeking = false,
    children,
  }: Props = $props();

  let open = $state(false);
</script>

<div class={['slider-row', { wide: value === undefined, span: children }]} {@attach fitRow(children ? 0 : chars)}>
  <span class="name">
    {#if onpeek}
      <label
        class={['held', { peeking }]}
        for={field?.id}
        title={[title ?? help, 'Hold to see the default'].filter(Boolean).join('\n')}
        {@attach hold(() => onpeek?.(), { onend: () => onpeekend?.() })}>{name}</label
      >
    {:else}
      <span {title}>{name}</span>
    {/if}
    {#if help}<InfoKey bind:open {name} title={help} />{/if}
  </span>
  {#if children}
    {@render children()}
  {:else}
    <RangeInput {pos} {max} {defaultPos} {middle} {label} {title} {disabled} valuetext={value} {oninput} {onchange} {onreset} {onkeydown} {at} />
  {/if}
  {#if field}
    <span class="value">
      <input
        id={field.id}
        class={{ rest }}
        type={field.type}
        {value}
        min={field.min}
        max={field.max}
        step={field.step}
        placeholder={field.placeholder}
        {disabled}
        aria-label={name}
        onchange={(e) => field.onchange(e.currentTarget)}
        onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        spellcheck="false"
        autocomplete="off"
      />
    </span>
  {:else if value !== undefined}
    <span class={['value', { rest }]}>{value}</span>
  {/if}
</div>
{#if help && open}<p class="help">{help}</p>{/if}

<style>
  .slider-row {
    display: grid;
    grid-template-columns: var(--name-w, 6.4em) minmax(0, 1fr) var(--value-w, 4.6em);
    align-items: center;
    gap: 12px; /* the (i) can be tapped 9 px past its edge */
    min-width: 0;
    min-height: 36px;
    font-size: 0.85rem;
  }

  :global(.slider-row) + .slider-row {
    margin-top: calc(-1 * var(--row-gap, 0px));
  }

  .slider-row.wide {
    grid-template-columns: var(--name-w, 6.4em) minmax(0, 1fr);
  }

  /* Both its ends are a longer value than any other's: it has a width of its
     own rather than the whole card's. */
  .slider-row.span:not(.wide) {
    grid-template-columns: var(--name-w, 6.4em) minmax(0, 1fr) 4.6em;
  }

  /* The name dim, the value bright once set. As wide as it reads, for its card
     to measure. */
  .name {
    display: flex;
    align-items: center;
    gap: 5px;
    justify-self: start;
    width: max-content;
    min-width: min-content;
    max-width: 7em; /* one long word may be wider */
    line-height: 1.15;
    color: var(--fg-dim);
  }

  .name > :first-child::first-letter {
    text-transform: uppercase;
  }

  .held {
    /* ::first-letter needs a block. */
    display: block;
    cursor: pointer;
    /* Held for a peek: no text selection or callout under the finger. */
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    transition: color 0.15s ease;
  }

  .held.peeking {
    color: var(--accent);
  }

  .value {
    min-width: 0;
    text-align: right;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .rest {
    color: var(--fg-dim);
  }

  /* A box to type in, that looks like plain text until it is touched. */
  .value input {
    --box: 8px;
    width: calc(100% + var(--box));
    min-height: 30px;
    margin-right: calc(-1 * var(--box));
    padding: 2px var(--box) 2px 2px;
    background: none;
    box-shadow: none;
    border-radius: 7px;
    font-size: inherit;
    font-weight: inherit;
    text-align: right;
    appearance: textfield;
    -moz-appearance: textfield;
  }

  .value input::-webkit-inner-spin-button {
    display: none;
  }

  .value input:hover:not(:disabled) {
    background: var(--fill);
  }

  .value input:focus {
    background: var(--fill);
    color: var(--fg);
  }

  /* An iPhone zooms the page into a box whose text is under 16 px, so there it
     is 16 px, drawn as small as the rest. */
  @media (pointer: coarse) {
    .value input {
      --small: 0.85;
      width: calc((100% + var(--box)) / var(--small));
      padding-right: calc(var(--box) / var(--small));
      font-size: 16px;
      transform: scale(var(--small));
      transform-origin: right center;
      margin-left: calc((100% + var(--box)) * (1 - 1 / var(--small)));
    }
  }

  .help {
    margin: calc(-1 * var(--row-gap, 0px)) 0 4px;
    font-size: 0.8rem;
    line-height: 1.35;
    color: var(--fg-dim);
  }
</style>
