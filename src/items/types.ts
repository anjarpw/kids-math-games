import type { ComponentType } from "react";

/** Place values, smallest first. */
export const PLACES = ["ones", "tens", "hundreds"] as const;
export type Place = (typeof PLACES)[number];

/** Where a piece is drawn; `lift` is how high it stands on the ones under it, in a pile. */
export type Position = { x: number; y: number; lift?: number };
export type Size = { width: number; height: number };

/** Where one smaller piece sits inside a bigger piece's art. */
export type PiecePosition = {
  /** Top-left corner of the smaller piece's art, in the bigger piece's art units. */
  x: number;
  y: number;
  /** How big the smaller piece's art is drawn inside the bigger one: 1 is its own size. */
  scale: number;
  /** How high it stands above the bigger piece's floor, as in a stack, in the bigger piece's art units. */
  lift?: number;
};

/** One of the ten smaller pieces in an animation, drawn on its own over the page. */
export type PieceSprite = {
  /** Its element, placed at `rect`, ready to animate with element.animate(). */
  element: HTMLElement;
  /**
   * Where it is on screen: where it starts when pieces come together, and
   * where it ends when a piece breaks apart.
   */
  rect: DOMRect;
  /** The size of its art, in its own units. */
  size: Size;
};

/** The bigger piece in an animation, drawn on its own at its place on the tray. */
export type WholePiece = {
  /** Its element, placed at `rect`. Its wrapper parts have the class "wrapper". */
  element: HTMLElement;
  rect: DOMRect;
  /** Screen pixels per unit of its art. */
  scale: number;
};

/**
 * Animates ten smaller pieces and one bigger piece. With isReversed true, the
 * smaller pieces come together into the bigger one (ten chunks become a bar);
 * with false, the bigger piece breaks into them. Resolves when it has finished.
 */
export type AnimateToPieces = (smallerComponents: PieceSprite[], isReversed: boolean, whole: WholePiece) => Promise<void>;

/** One kind of piece: a chunk, a bar or a box. */
export type ArtConfig = {
  /**
   * Draws one piece with SVG elements, in the box from (0, 0) to `size`.
   * It is placed inside an <svg>, so it returns shapes, not an <svg>.
   * Shapes with the class "wrapper" disappear on mouse hover and in the
   * large view, to show what is inside.
   */
  componentRef: ComponentType;
  /** One piece: "chunk". */
  name: string;
  /** More than one: "chunks". */
  plural: string;
  description: string;
  /**
   * Where the n-th piece (n from 0) goes in this place's area on the tray:
   * the top-left corner of its art. Pieces are drawn from the top of the
   * area down, so a lower piece covers a higher one.
   */
  positionFn: (n: number) => Position;
  /** The size of one piece's art. */
  size: Size;
  /** The box `count` pieces laid by positionFn take: fewer than nine need less room, so a level that never has more can be drawn bigger. */
  extent: (count: number) => { x: number; y: number; width: number; height: number };
  /**
   * The size of this place's area on the tray, in the same units as the art.
   * Make it fit nine pieces; more than that shrinks the drawing to fit. The
   * tray columns are as wide as their areas, relative to each other.
   */
  area: Size;
  /** The 3D model it is drawn from, and at what scale: for laying pieces out in 3D, as the balance does. */
  model: { id: string; scale: number };
  /** Grow the piece on mouse hover, to make what is inside countable. */
  zoom?: boolean;
  /**
   * Tens and hundreds only: where each of the ten pieces of the place below
   * sits inside this piece, in the order they arrive, which must also be
   * drawing order (farthest back first).
   */
  piecePositions?: PiecePosition[];
  /**
   * Tens and hundreds only: animates ten pieces of the place below becoming
   * this piece, or the reverse. `assemble(piecePositions)` in
   * src/items/assemble.ts makes one that flies the pieces into place and then
   * wraps them; an item set can write its own instead.
   */
  animateToPieces?: AnimateToPieces;
};

/** Everything the games need to know about one kind of thing to count. */
export type ItemSet = Record<Place, ArtConfig> & {
  /** Short name used in the address, as in ?items=egg. */
  id: string;
  /** What the player counts, lower case: "Count the eggs". */
  subject: string;
  /** A joke for the first screen, ending with an asterisk note. */
  footnote?: string;
};
