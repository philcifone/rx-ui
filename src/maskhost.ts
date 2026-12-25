// What the mask tools (MaskPainter, MaskScreen, MaskSection) need of an
// app: its store has these members, and is passed as it is. The tools show
// what is here and ask for changes; the app keeps the setlist, its history,
// and what a mask belongs to (a step, or a group).

import type { Lists } from './lists';
import type { Mask, MaskKind, MaskOp, Start, Stroke, ToolState } from './mask';
import type { Picture } from './maskcolor';
import type { Box, Light } from './maskdraw';

export interface MaskHost {
  /** What is being edited: a step's or a group's id, or null. */
  readonly masking: string | null;
  /**
   * Its mask, and what the screen calls it ("Exposure"). It may be a named mask
   * in the setlist's list (lists.ts), as a Collage piece's is: the app gives
   * that an id of its own, says its number there, and removing a piece's last
   * part removes the piece.
   */
  readonly maskTarget: { mask?: Mask; name: string; number?: number } | null;
  /** The setlist's named masks and its pieces, which parts may use. */
  readonly maskLists: Lists;
  /** The part being edited, and every part selected (that one included). */
  readonly activeOp: number | null;
  readonly selected: number[];
  selectComponent(id: string, index: number): void;
  toggleSelected(id: string, index: number): void;
  addComponent(id: string, start: Start): void;
  stopMasking(): void;

  /** Changes; `commit` false while a finger is still down. */
  updateMaskOp(id: string, index: number, patch: Partial<MaskOp>, commit?: boolean): void;
  setOpsBlend(id: string, patch: { opacity?: number; grow?: number; feather?: number; refine?: number }, commit?: boolean): void;
  setMaskOpKind(id: string, index: number, kind: MaskKind): void;
  toggleMaskOff(id: string, index?: number): void;
  removeMaskOps(id: string, indices: number[]): void;
  addStroke(id: string, index: number, stroke: Stroke): void;
  commit(): void;

  readonly maskClipboard: MaskOp[];
  copyMaskOps(id: string): void;
  cutMaskOps(id: string): void;
  pasteMaskOps(id: string): void;

  /** The color in hand of a color range, by its place there: the first, when
   *  such a part is picked. */
  colorPin: number | null;

  /** The pen: whether taps still add points (never a loop's, which is drawn
   *  whole), and the point picked. */
  readonly penPlacing: boolean;
  penPoint: number | null;
  finishPen(): void;
  setPenPoints(points: number[][], commit?: boolean): void;
  removePenPoint(): void;
  togglePenSmooth(): void;

  /** The brush and the view, remembered on the device. */
  readonly tool: ToolState;
  setTool(patch: Partial<ToolState>): void;

  /** The stage's zoom: 1 is the whole picture. */
  readonly view: { z: number };
  /** Counts changes, and the change the shown picture was made with. */
  readonly revision: number;
  readonly imageRevision: number;
  /**
   * The pictures that parts read, as the steps have them (so without a crop
   * made after the steps), a thousand pixels or so on the longer side: the
   * original, before any step, and the one that reaches this step. Null until
   * it is there. A color or brightness part needs one of them, and says which
   * (`original`); in a named mask it is always the original (`partsIn` in
   * lists.ts finds those, however deep).
   */
  readonly maskPictures: { readonly original: Picture | null; readonly step: Picture | null };
  /** Where these lie on the photo, in shares of it, if a crop is made before
   *  the steps; all of it by default. */
  readonly maskCanvas?: Box;
  /**
   * Each refined part as the engine draws it alone, edges and all, by its
   * `shapeKey`, lying over what is shown of the picture. The app asks for them
   * when a change is done (a finger lifts), and whenever refine or feather
   * move, grow too. One made with other settings of the edge will do until its own comes.
   * An app without it has no Refine slider.
   */
  readonly maskEdges?: ReadonlyMap<string, Light>;
}
