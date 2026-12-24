// The icon of each kind of mask part, and the order they are offered in.
import Blinds from '@lucide/svelte/icons/blinds';
import CircleDot from '@lucide/svelte/icons/circle-dot';
import Paintbrush from '@lucide/svelte/icons/paintbrush';
import PenTool from '@lucide/svelte/icons/pen-tool';
import RectangleHorizontal from '@lucide/svelte/icons/rectangle-horizontal';
import SunMedium from '@lucide/svelte/icons/sun-medium';
import type { MaskShape } from './mask';

export const SHAPE_ICON: Record<MaskShape, typeof Paintbrush> = {
  brush: Paintbrush,
  linear: Blinds,
  radial: CircleDot,
  rect: RectangleHorizontal,
  path: PenTool,
  brightness: SunMedium,
};

/** The add menu's groups: each says how its kinds work. */
export const SHAPE_GROUPS: { name: string; shapes: MaskShape[] }[] = [
  { name: 'Draw', shapes: ['brush', 'path'] },
  { name: 'Shapes', shapes: ['linear', 'radial', 'rect'] },
  { name: 'From the photo', shapes: ['brightness'] },
];
