<script lang="ts">
  // The settings of a text, wherever it is: on the canvas, in a Text step, or
  // the letters of a mask, which have no color.
  import AlignCenter from '@lucide/svelte/icons/text-align-center';
  import AlignLeft from '@lucide/svelte/icons/text-align-start';
  import AlignRight from '@lucide/svelte/icons/text-align-end';
  import AlignJustify from '@lucide/svelte/icons/text-align-justify';
  import FontRow from './FontRow.svelte';
  import { letters, type Align, type Text } from './letters';
  import SliderRow from './SliderRow.svelte';
  import { SLIDER_STEPS } from './slider';
  import Swatches from './Swatches.svelte';

  interface Props {
    text: Text;
    color?: string;
    /** A change; `done` false while a finger is still down, or typing. */
    onchange: (patch: Partial<Text> & { color?: string }, done: boolean) => void;
    disabled?: boolean;
  }
  let { text, color, onchange, disabled = false }: Props = $props();

  const ALIGN: { id: Align; name: string; Icon: typeof AlignLeft }[] = [
    { id: 'left', name: 'Left', Icon: AlignLeft },
    { id: 'center', name: 'Centered', Icon: AlignCenter },
    { id: 'right', name: 'Right', Icon: AlignRight },
    { id: 'justify', name: 'Both edges', Icon: AlignJustify },
  ];

  // The size, in thousandths of the photo's longer side: whole numbers that are
  // fine enough for small print. Finer steps where it is small.
  const [SMALLEST, LARGEST] = [0.005, 0.8];
  const sizeAt = (pos: number) => Math.round((SMALLEST + (LARGEST - SMALLEST) * (pos / SLIDER_STEPS) ** 2) * 1000) / 1000;
  const posOf = (size: number) => Math.round(Math.sqrt(Math.max(0, size - SMALLEST) / (LARGEST - SMALLEST)) * SLIDER_STEPS);
  const sizeText = (size: number) => String(Math.round(size * 1000));
  const spacing = $derived(text.spacing ?? 1.2);

  // Typing is a change to undo after a pause, not at the end alone: a tap on a key
  // does not always end it on an iPhone.
  const PAUSE_MS = 700;
  let pause: ReturnType<typeof setTimeout> | undefined;
  function typed(words: string) {
    onchange({ words }, false);
    clearTimeout(pause);
    pause = setTimeout(done, PAUSE_MS);
  }
  function done() {
    clearTimeout(pause);
    pause = undefined;
    onchange({}, true);
  }
  $effect(() => () => clearTimeout(pause));

  const missing = $derived(letters.of(text)?.missing ?? '');
  const font = $derived(letters.fonts.find((f) => f.id === text.font));
  /** Marks the font has no letters of its own for. */
  const plain = $derived.by(() => {
    if (!font) return '';
    const bold = !font.bold && /\*\*[^*]+\*\*/.test(text.words);
    const italic = !font.italic && /(^|[^*])\*[^*\s][^*]*\*(?!\*)/.test(text.words);
    return bold && italic ? 'bold or italic' : bold ? 'bold' : italic ? 'italic' : '';
  });
</script>

<div class="text-card">
  <textarea
    value={text.words}
    rows="3"
    placeholder="Text"
    aria-label="Text"
    {disabled}
    oninput={(e) => typed(e.currentTarget.value)}
    onchange={done}
    spellcheck="false"
  ></textarea>
  <p class="hint dim">**bold** &nbsp; *italic* &nbsp; # heading &nbsp; - list</p>
  {#if missing}<p class="hint dim">No font here has {[...missing].join(' ')}: left out.</p>{/if}
  {#if plain}<p class="hint dim">{font?.name} has no {plain}.</p>{/if}
  <FontRow value={text.font} onpick={(f) => onchange({ font: f }, true)} />
  <div>
    <SliderRow
      name="Size"
      pos={posOf(text.size)}
      max={SLIDER_STEPS}
      value={sizeText(text.size)}
      chars={3}
      at={(p) => sizeText(sizeAt(p))}
      {disabled}
      oninput={(p) => onchange({ size: sizeAt(p) }, false)}
      onchange={() => onchange({}, true)}
    />
    <SliderRow
      name="Spacing"
      pos={Math.round((spacing - 0.7) * 20)}
      max={46}
      defaultPos={10}
      value={spacing.toFixed(2)}
      chars={4}
      rest={spacing === 1.2}
      {disabled}
      oninput={(p) => onchange({ spacing: Math.round((0.7 + p / 20) * 100) / 100 }, false)}
      onchange={() => onchange({}, true)}
      onreset={() => onchange({ spacing: 1.2 }, true)}
    />
  </div>
  <div class="segmented" role="radiogroup" aria-label="Lines">
    {#each ALIGN.map((a) => ({ ...a, on: (text.align ?? 'left') === a.id })) as { id, name, Icon, on } (id)}
      <button role="radio" aria-checked={on} class={{ on }} onclick={() => onchange({ align: id }, true)} title={name} aria-label={name} {disabled}><Icon size={18} strokeWidth={1.75} /></button>
    {/each}
  </div>
  {#if color}<Swatches value={color} label="Color" onpick={(c, done) => onchange({ color: c }, done)} />{/if}
</div>

<style>
  .text-card {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }

  /* 16 px, or iOS zooms the page to it. */
  textarea {
    display: block;
    width: 100%;
    min-height: 84px;
    padding: 9px 11px;
    border: 0;
    border-radius: 8px;
    resize: vertical;
    font: inherit;
    font-size: 16px;
    line-height: 1.4;
    color: var(--fg);
    background: color-mix(in srgb, var(--track) var(--track-ink), transparent);
    box-shadow: var(--field);
  }

  .hint {
    margin: -4px 0 0;
    font-size: 0.75rem;
  }

  .segmented button {
    display: grid;
    place-items: center;
    min-height: 34px;
  }
</style>
