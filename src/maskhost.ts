// What the mask tools (MaskPainter, MaskScreen, MaskSection) need of an
// app: its store has these members, and is passed as it is. The tools show
// what is here and ask for changes; the app keeps the setlist, its history,
// and what a mask belongs to (a step, or a group).

import type { Mask, MaskKind, MaskOp, NewShape, Stroke, ToolState } from './mask';
import type { Light } from './maskdraw';

export interface MaskHost {
  /** What is being edited: a step's or a group's id, or null. */
  readonly masking: string | null;
  /**
   * Its mask, and what the screen calls it ("Exposure"). It may be a named mask
   * in the setlist's list (lists.ts), as a Collage piece's is: the app gives
   * that an id of its own, and removing its last part removes the piece.
   */
  readonly maskTarget: { mask?: Mask; name: string } | null;
  /** The part being edited, and every part selected (that one included). */
  readonly activeOp: number | null;
  readonly selected: number[];
  selectComponent(id: string, index: number): void;
  toggleSelected(id: string, index: number): void;
  addComponent(id: string, shape: NewShape): void;
  stopMasking(): void;

  /** Changes; `commit` false while a finger is still down. */
  updateMaskOp(id: string, index: number, patch: Partial<MaskOp>, commit?: boolean): void;
  setOpsBlend(id: string, patch: { opacity?: number; feather?: number; refine?: number }, commit?: boolean): void;
  setMaskOpKind(id: string, index: number, kind: MaskKind): void;
  toggleMaskOff(id: string, index?: number): void;
  removeMaskOps(id: string, indices: number[]): void;
  addStroke(id: string, index: number, stroke: Stroke): void;
  commit(): void;

  readonly maskClipboard: MaskOp[];
  copyMaskOps(id: string): void;
  cutMaskOps(id: string): void;
  pasteMaskOps(id: string): void;

  /** The pen: whether taps still add points, and the point picked. */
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
  /** The picture's brightness as it reaches the step, lying over what is
   *  shown of it; null until it is there. Only a brightness part needs it. A
   *  named mask reads the original photo instead, before any
   *  step: the engine does. */
  readonly maskLight: Light | null;
  /**
   * Each refined part as the engine draws it alone, edges and all, by its
   * `shapeKey`, lying over what is shown of the picture. The app asks for them
   * when a change is done (a finger lifts), and whenever refine or feather
   * move. One made with another refine or feather will do until its own comes.
   * An app without it has no Refine slider.
   */
  readonly maskEdges?: ReadonlyMap<string, Light>;
}
