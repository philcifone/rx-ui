<script lang="ts">
  // The canvas a picture lies on, drawn on a stage: once under the picture (the
  // paper, and what lies between) and once over it. The app places one of each
  // around its picture, so the picture itself, its zoom and its sharp pieces
  // stay as they are.
  import { letters } from './letters';
  import type { Paper, Rect } from './paper';
  import { drawPaper } from './paperdraw';

  interface Props {
    paper: Paper;
    /** Where the picture lies on the stage, in CSS pixels. */
    photo: Rect;
    /** The stage's size. */
    stage: { w: number; h: number };
    side: 'under' | 'over';
    /** Nearly out of the way: something under it is being worked on. */
    faded?: boolean;
  }
  let { paper, photo, stage, side, faded = false }: Props = $props();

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
    drawPaper(ctx, paper, photo, side);
  });
</script>

<canvas class={{ faded }} bind:this={canvas} aria-hidden="true"></canvas>

<style>
  canvas {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    transition: opacity 0.15s;
  }

  .faded {
    opacity: 0.2;
  }
</style>
