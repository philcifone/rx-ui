<script lang="ts">
  // A piece in a window of its own (frame.html), as wide as a phone's or a desktop's
  // and drawn smaller where there is no room, so its own rules for narrow and wide
  // windows hold, and what floats floats there.
  import { file, type Piece } from './catalog';

  interface Props {
    piece: Piece;
    size: 'phone' | 'desktop';
    theme: 'light' | 'dark';
  }
  let { piece, size, theme }: Props = $props();

  const width = $derived(size === 'phone' ? 390 : 900);
  const src = $derived(`frame.html?piece=${file(piece.name)}&theme=${theme}`);
  let frame = $state<HTMLIFrameElement>();
  let room = $state(0);
  let asked = $state(120);
  const height = $derived(piece.floats ?? asked);
  const scale = $derived(room ? Math.min(1, room / width) : 1);
</script>

<svelte:window
  onmessage={(e) => {
    if (e.source === frame?.contentWindow && e.origin === location.origin) asked = e.data.height;
  }}
/>

<figure class={size}>
  <div class="room" bind:clientWidth={room} style:height="{height * scale}px">
    <iframe bind:this={frame} {src} loading="lazy" title="{piece.name}, {size}, {theme}" style:width="{width}px" style:height="{height}px" style:transform="scale({scale})"></iframe>
  </div>
  <figcaption><a href={src} target="_blank">{size === 'phone' ? 'Phone' : 'Desktop'}, {theme}</a></figcaption>
</figure>

<style>
  figure {
    min-width: 0;
    margin: 0;
  }
  .phone {
    flex: 0 1 390px;
  }
  .desktop {
    flex: 1 1 560px;
    max-width: 900px;
  }
  .room {
    overflow: hidden;
    border-radius: var(--radius-lg);
    box-shadow: 0 0 0 1px var(--line);
  }
  iframe {
    display: block;
    border: 0;
    transform-origin: 0 0;
  }
  figcaption {
    padding: 4px 2px 0;
    font-size: 0.8rem;
  }
  a {
    color: var(--fg-dim);
  }
</style>
