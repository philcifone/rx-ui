<script lang="ts">
  // The magnifier: a round lens that shows what a finger covers, for any fine
  // drag on a picture (a small brush, a mask's handle, a crop's corner, a
  // spot, a pipette).
  //
  // For a finger it keeps to a top corner, off the photo where there is room,
  // and changes corner only when the finger comes near. With `beside` it stays
  // next to the point instead: a mouse covers nothing, and the eye is there.
  //
  // What it shows, one of two ways:
  // - `from`: the pictures (<img>) in that element, drawn on a canvas, then
  //   whatever `paint` adds, in the stage's own pixels;
  // - `children`: the page's own elements, laid out as on the stage. For a
  //   picture under a perspective transform, which a canvas cannot draw.
  import type { Snippet } from 'svelte';

  interface Props {
    /** The point looked at, in the stage's CSS pixels; null puts it away. */
    at: { x: number; y: number } | null;
    /** The stage's size. The lens is placed in it: its parent covers the stage. */
    stage: { w: number; h: number };
    times?: number;
    beside?: boolean;
    from?: Element | null;
    paint?: (ctx: CanvasRenderingContext2D) => void;
    children?: Snippet;
    /** Hairlines meeting on the point. Off for a brush, which draws its ring. */
    cross?: boolean;
    /** Each of the picture's pixels as a square, the one at the point outlined
     *  and its color round the rim. `color` names the color, if it is known. */
    pixels?: boolean;
    color?: string;
    /** Changes when the picture does, to draw it again under a still finger. */
    rev?: unknown;
  }
  let { at, stage, times = 2.2, beside = false, from, paint, children, cross = true, pixels = false, color, rev }: Props = $props();

  const LENS = 112;
  const GAP = 8;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  let side = $state<'left' | 'right'>('left');
  const corner = (s: 'left' | 'right') => ({ x: s === 'left' ? LENS / 2 + GAP : stage.w - LENS / 2 - GAP, y: LENS / 2 + GAP });
  $effect.pre(() => {
    if (!at || beside) return;
    const c = corner(side);
    if (Math.hypot(at.x - c.x, at.y - c.y) < LENS / 2 + 46) side = side === 'left' ? 'right' : 'left';
  });
  /** The lens's middle. Beside the point: up and to the right, or wherever
   *  that would leave the stage, the other way. */
  const place = $derived.by(() => {
    if (!at) return null;
    if (!beside) return corner(side);
    const off = LENS / 2 + 18;
    const room = LENS / 2 + GAP;
    return {
      x: at.x + off + room > stage.w ? at.x - off : at.x + off,
      y: at.y - off - room < 0 ? at.y + off : at.y - off,
    };
  });

  let canvas = $state<HTMLCanvasElement>();
  let rim = $state<string | null>(null);

  $effect(() => {
    void [at?.x, at?.y, stage.w, stage.h, times, rev, from, color];
    if (!at || !canvas) return;
    // Next frame: by then the page has drawn what this move changed.
    const f = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(f);
  });

  function draw() {
    const c = canvas;
    const ctx = c?.getContext('2d', { willReadFrequently: pixels });
    if (!c || !ctx || !at || !from) return;
    const b = from.getBoundingClientRect();
    const k = (c.width / LENS) * times;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = 'rgb(119 119 119)';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.setTransform(k, 0, 0, k, c.width / 2 - at.x * k, c.height / 2 - at.y * k);
    ctx.imageSmoothingEnabled = !pixels;
    // Picture by picture, as they lie on each other on the stage.
    for (const img of from.querySelectorAll('img')) {
      if (!img.complete || !img.naturalWidth) continue;
      const r = img.getBoundingClientRect();
      ctx.drawImage(img, r.x - b.x, r.y - b.y, r.width, r.height);
    }
    if (pixels && !color) {
      const [r, g, bl] = ctx.getImageData(c.width >> 1, c.height >> 1, 1, 1).data;
      rim = `rgb(${r} ${g} ${bl})`;
    }
    ctx.save();
    paint?.(ctx);
    ctx.restore();
  }
</script>

{#if place && at}
  <div
    class={['lens', { pixels }]}
    style:left="{place.x - LENS / 2}px"
    style:top="{place.y - LENS / 2}px"
    style:width="{LENS}px"
    style:height="{LENS}px"
    style:--rim={pixels ? (color ?? rim) : null}
    aria-hidden="true"
  >
    {#if children}
      <div
        class="inside"
        style:width="{stage.w}px"
        style:height="{stage.h}px"
        style:transform="translate({LENS / 2 - at.x * times}px, {LENS / 2 - at.y * times}px) scale({times})"
      >
        {@render children()}
      </div>
    {:else}
      <canvas bind:this={canvas} width={LENS * dpr} height={LENS * dpr}></canvas>
    {/if}
    {#if pixels}
      <span class="pixel"></span>
    {:else if cross}
      <span class="hair h"></span><span class="hair v"></span>
    {/if}
  </div>
{/if}

<style>
  .lens {
    position: absolute;
    z-index: 5;
    overflow: hidden;
    border-radius: 50%;
    background: rgb(119 119 119);
    pointer-events: none;
    box-shadow:
      0 0 0 2.5px white,
      0 3px 12px rgb(0 0 0 / 0.5);
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .inside {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
  }

  /* Hairlines with a gap, so the point itself shows. */
  .hair {
    position: absolute;
    background: white;
    box-shadow: 0 0 0 0.75px rgb(0 0 0 / 0.4);
    --gap: transparent calc(50% - 7px) calc(50% + 7px);
  }
  .hair.h {
    inset: calc(50% - 0.5px) 28% auto;
    height: 1px;
    mask: linear-gradient(to right, #000 calc(50% - 7px), var(--gap), #000 calc(50% + 7px));
  }
  .hair.v {
    inset: 28% auto 28% calc(50% - 0.5px);
    width: 1px;
    mask: linear-gradient(#000 calc(50% - 7px), var(--gap), #000 calc(50% + 7px));
  }

  /* The color under the point, round the rim. */
  .pixels::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    border: 8px solid var(--rim, transparent);
  }
  .pixel {
    position: absolute;
    inset: calc(50% - 5px);
    outline: 1.5px solid white;
    box-shadow: 0 0 0 2.5px rgb(0 0 0 / 0.45);
  }
</style>
