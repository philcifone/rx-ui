<script lang="ts">
  // A mask in small: the photo where it covers, gray where it does not. All of
  // it is read from the photo itself: which step's picture would it be here?
  import type { MaskOp } from './mask';
  import { drawMask } from './maskdraw';
  import type { MaskHost } from './maskhost';

  interface Props {
    host: MaskHost;
    op: MaskOp[];
    invert?: boolean;
  }
  let { host, op, invert = false }: Props = $props();

  /** Drawn at twice the size it shows, for sharp screens. */
  const LONG = 144;
  let canvas = $state<HTMLCanvasElement>();
  const picture = $derived(host.maskPictures.original);
  const size = $derived.by(() => {
    if (!picture) return { w: LONG, h: Math.round((LONG * 2) / 3) };
    const k = LONG / Math.max(picture.w, picture.h);
    return { w: Math.max(1, Math.round(picture.w * k)), h: Math.max(1, Math.round(picture.h * k)) };
  });
  const parts = $derived($state.snapshot(op) as MaskOp[]);
  const lists = $derived($state.snapshot(host.maskLists) as MaskHost['maskLists']);

  $effect(() => {
    const ctx = canvas?.getContext('2d');
    if (!ctx || !picture) return;
    const { w, h } = size;
    const all = { x: 0, y: 0, w, h };
    // The photo reaches past the picture where a crop comes before the steps.
    const c = host.maskCanvas ?? { x: 0, y: 0, w: 1, h: 1 };
    const photo = { x: (-c.x / c.w) * w, y: (-c.y / c.h) * h, w: w / c.w, h: h / c.h };
    const m = drawMask({ op: parts, invert }, photo, all, all, { lists, picture: () => picture, pictureOn: c });
    const img = ctx.createImageData(w, h);
    for (let i = 0, k = 0; i < m.v.length; i++, k += 4) {
      const rgb = picture.colorAt(((i % w) + 0.5) / w, (Math.floor(i / w) + 0.5) / h);
      for (let j = 0; j < 3; j++) img.data[k + j] = 85 + (rgb[j] - 85) * m.v[i];
      img.data[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
</script>

<canvas bind:this={canvas} width={size.w} height={size.h} style:aspect-ratio="{size.w} / {size.h}" aria-hidden="true"></canvas>

<style>
  canvas {
    display: block;
    max-width: 72px;
    max-height: 52px;
    border-radius: 6px;
    background: rgb(85 85 85);
  }
</style>
