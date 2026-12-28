<script lang="ts">
  // A text or a shape that is in the photo, drawn by the page while a finger moves
  // it: the picture is made without it meanwhile, so it keeps up with the finger
  // however long the photo's steps take. The steps after it change it again once it
  // is let go.
  import type { Thing } from './layers';
  import { letters } from './letters';
  import type { Rect } from './paper';
  import { drawThing } from './paperdraw';

  interface Props {
    it: Thing;
    /** The picture its places are shares of, on the stage. */
    on: Rect;
    /** What shows of the photo: it ends there. */
    clip: Rect;
    stage: { w: number; h: number };
    opacity?: number;
  }
  let { it, on, clip, stage, opacity = 1 }: Props = $props();

  let canvas = $state<HTMLCanvasElement>();
  const dpr = window.devicePixelRatio || 1;

  $effect(() => {
    if (!canvas) return;
    canvas.width = Math.max(1, Math.round(stage.w * dpr));
    canvas.height = Math.max(1, Math.round(stage.h * dpr));
  });

  $effect(() => {
    void [stage.w, stage.h];
    letters.arrived();
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, stage.w, stage.h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(clip.x, clip.y, clip.w, clip.h);
    ctx.clip();
    drawThing(ctx, it, on);
    ctx.restore();
  });
</script>

<canvas bind:this={canvas} style:opacity aria-hidden="true"></canvas>

<style>
  canvas {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
</style>
