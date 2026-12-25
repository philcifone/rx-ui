// The icon of each kind of mask part, and the order they are offered in.
import Blinds from '@lucide/svelte/icons/blinds';
import Circle from '@lucide/svelte/icons/circle';
import CircleDot from '@lucide/svelte/icons/circle-dot';
import MountainSnow from '@lucide/svelte/icons/mountain-snow';
import Paintbrush from '@lucide/svelte/icons/paintbrush';
import PenTool from '@lucide/svelte/icons/pen-tool';
import Puzzle from '@lucide/svelte/icons/puzzle';
import RectangleHorizontal from '@lucide/svelte/icons/rectangle-horizontal';
import SunMedium from '@lucide/svelte/icons/sun-medium';
import VenetianMask from '@lucide/svelte/icons/venetian-mask';
import type { MaskShape, NewShape } from './mask';

export const SHAPE_ICON: Record<MaskShape, typeof Paintbrush> = {
  brush: Paintbrush,
  linear: Blinds,
  radial: CircleDot,
  rect: RectangleHorizontal,
  path: PenTool,
  brightness: SunMedium,
  ellipse: Circle,
  color: MountainSnow,
  mask: VenetianMask,
  // A piece comes from a Collage step, whose icon this is in the apps.
  piece: Puzzle,
};

/** The add menu's groups: each says how its kinds work. */
export const SHAPE_GROUPS: { name: string; shapes: NewShape[] }[] = [
  { name: 'Draw', shapes: ['brush', 'path'] },
  { name: 'Shapes', shapes: ['linear', 'radial', 'rect'] },
  { name: 'From the photo', shapes: ['brightness'] },
];
