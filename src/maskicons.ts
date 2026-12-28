// The icon of each kind of mask part, and the order they are offered in.
import Blinds from '@lucide/svelte/icons/blinds';
import CircleDot from '@lucide/svelte/icons/circle-dot';
import Lasso from '@lucide/svelte/icons/lasso';
import MountainSnow from '@lucide/svelte/icons/mountain-snow';
import Paintbrush from '@lucide/svelte/icons/paintbrush';
import PenTool from '@lucide/svelte/icons/pen-tool';
import Puzzle from '@lucide/svelte/icons/puzzle';
import RectangleHorizontal from '@lucide/svelte/icons/rectangle-horizontal';
import SunMedium from '@lucide/svelte/icons/sun-medium';
import Type from '@lucide/svelte/icons/type';
import VenetianMask from '@lucide/svelte/icons/venetian-mask';
import { SHAPE_LABEL, type MaskOp, type MaskShape, type NewShape } from './mask';

export const SHAPE_ICON: Record<MaskShape, typeof Paintbrush> = {
  brush: Paintbrush,
  linear: Blinds,
  radial: CircleDot,
  rect: RectangleHorizontal,
  path: PenTool,
  brightness: SunMedium,
  ellipse: CircleDot,
  color: MountainSnow,
  text: Type,
  mask: VenetianMask,
  // A piece comes from a Collage step, whose icon this is in the apps.
  piece: Puzzle,
};

/** A part's icon: a loop keeps its own once it is a path. */
export const partIcon = (op: MaskOp) => (op.shape === 'path' && op.loop ? Lasso : SHAPE_ICON[op.shape]);

const key = (shape: Exclude<NewShape, 'loop'>, name = SHAPE_LABEL[shape]) => ({ shape: shape as NewShape, name, Icon: SHAPE_ICON[shape] });

/** What the add menu offers, in two rows: drawn, then from the photo. */
export const DRAWN = [key('brush'), { shape: 'loop' as NewShape, name: 'Loop', Icon: Lasso }, key('path'), key('linear'), key('ellipse'), key('rect'), key('text')];
export const FOUND = [key('color', 'Color range'), key('brightness')];
