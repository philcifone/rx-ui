// What the crop screen (CropScreen.svelte) needs of an app: its store has
// these members, and is passed as it is. The screen shows what is here and
// asks for changes; the app keeps the setlist and its history, and makes the
// pictures. What the screen sets counts from Crop on; Cancel drops it.

import type { Crop } from './crop';
import type { Inside } from './layers';
import type { Paper } from './paper';
import type { Line, Mat, Tilt } from './tilt';
import type { Noun } from './words';

export interface CropHost {
  /** `magnifier`: a finger on the frame's edge, or drawing a line, gets one. */
  readonly tool?: { readonly magnifier: boolean };
  /** The frame, as shares of the photo the right way up; null when closed. `open`:
   *  the screen starts on the Canvas tab with this thing in hand (its key). */
  readonly cropping: { rect: Crop; paper?: Paper; open?: string } | null;
  /** The photo's size the right way up. Null until the app knows it. */
  readonly cropSize: { w: number; h: number } | null;
  /**
   * The picture under the frame, **without straighten and perspective**, which
   * the page draws itself. `spin` is how many quarter turns, clockwise, it is
   * behind: a turn shows at once, and its picture may come later.
   */
  readonly cropPicture: { url: string; spin: number } | null;
  /** A stand-in until then: the stage's picture, in the part of the photo it
   *  covers, over a smaller one (`under`) that shows while it decodes. `spin`
   *  as above; `rect` is of the photo as it lay before those turns. */
  readonly cropCover?: { url: string; under?: string; rect: Crop; spin?: number } | null;
  setCropRect(r: Crop): void;

  /** Straighten and perspective, as the sliders have them. */
  readonly cropTilt: Tilt;
  setCropTilt(t: Partial<Tilt>): void;
  /** Guided upright: set the tilt that stands `lines` up, drawn on the picture
   *  as it is tilted now, in its pixels. Throws when it cannot. */
  uprightFrom(lines: Line[]): Promise<void>;

  /** A quarter turn, clockwise (1) or back (-1). */
  turnPhoto(dir: 1 | -1): void;

  /** Photo | Result, for an app that has both: whether the crop and the tilts
   *  are of the finished picture rather than of the photo. */
  readonly cropResult?: boolean;
  setCropResult?(on: boolean): void;

  /** What the app calls a step. */
  readonly noun?: Noun;

  /**
   * The canvas: a border, a print size, shapes and text round and over the
   * picture. An app without it leaves this out, and there is no Canvas tab.
   * `cropping.paper` holds it, made with `opened`; Crop, Cancel and Reset take
   * it along. A quarter turn leaves it as it is.
   */
  setCropPaper?(p: Paper): void;
  /** The finished picture without its canvas, while the crop and the tilt are as
   *  they were; null when they changed, or until it is there: the picture under
   *  the frame stands in, cut to it. */
  readonly paperPicture?: { url: string } | null;
  /**
   * The steps the picture is made of, in the order they run, so that the Canvas
   * tab lists the shapes and texts among them (layers.ts). An app without them has
   * only what is on the canvas there.
   */
  readonly cropSteps?: Inside[];
  /**
   * The shapes and texts among the steps, as they are now: changed, in another
   * order, taken out, or new (an id never seen). The other steps come back as they
   * were, in their order. An id that comes back after it was gone is the step it
   * was, mask and all. `done` false while a finger is still down. The app makes
   * `paperPicture` again, and drops it all on Cancel.
   */
  setCropSteps?(steps: Inside[], done: boolean): void;
  /**
   * One of them is moved by a finger, by its id, and null once it is let go:
   * `paperPicture` is made without it, and not for every move, as the stage draws
   * it meanwhile (`heldStep`, until a picture has it again).
   */
  holdCropStep?(id: string | null): void;
  readonly heldStep?: { uid: string; opacity: number } | null;
  /** What the tilts do to what the steps have placed on the photo, in its pixels;
   *  `cropTilt` without it. */
  readonly stepTilt?: Mat;
  /** How large that picture is, in its own pixels, with the crop as it is now. */
  readonly paperSize?: { w: number; h: number } | null;
  /** Inches or centimeters, remembered by the app. */
  readonly paperUnit?: 'in' | 'cm';
  setPaperUnit?(u: 'in' | 'cm'): void;

  /** The photo as it came: no crop, turn, tilt or canvas. */
  resetCrop(): void;
  applyCrop(): void;
  cancelCrop(): void;
  /** Something was changed here, which Cancel would lose: it asks first. */
  readonly cropDirty?: boolean;
}
