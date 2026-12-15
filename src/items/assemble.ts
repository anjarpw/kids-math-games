import type { AnimateToPieces, PiecePosition } from "./types";

// Timings, in milliseconds.
const UNWRAP = 150; // smaller pieces lose their wrappers before they move
const FLY = 600; // one piece flying to or from its place
const STAGGER = 45; // between one piece setting off and the next
const SWAP = 200; // the gathered pieces turning into the whole piece
const WRAP = 300; // one wrapper part going on or coming off
const WRAP_STAGGER = 80;
const LIFT = "translateY(-14px)"; // a wrapper part arrives from just above

/**
 * Makes an `animateToPieces` for a piece made of ten smaller ones.
 *
 * Coming together (isReversed: true): the smaller pieces lose their wrappers,
 * fly one by one, starting with the top-left one on screen, from where they are
 * to their places inside the whole piece (in the order of piecePositions),
 * turn into the whole piece, and its wrappers go on.
 *
 * Breaking apart (isReversed: false): the same, backwards.
 */
export function assemble(piecePositions: PiecePosition[]): AnimateToPieces {
  return (given, isReversed, whole) => {
    // The top-left piece on screen goes first, into the first place.
    const smaller = [...given].sort((a, b) => Math.round(a.rect.top / 8) - Math.round(b.rect.top / 8) || a.rect.left - b.rect.left);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ms = (n: number) => (still ? 0 : n);
    const animations: Animation[] = [];
    const play = (el: Element, frames: Keyframe[], duration: number, delay: number, easing = "ease-in-out") =>
      animations.push(el.animate(frames, { duration: ms(duration), delay: ms(delay), easing, fill: "both" }));

    // Each smaller piece's place inside the whole piece, on screen.
    const places = smaller.map((piece, i) => {
      const at = piecePositions[i];
      const width = piece.size.width * at.scale * whole.scale;
      const x = whole.rect.left + at.x * whole.scale - piece.rect.left;
      const y = whole.rect.top + at.y * whole.scale - piece.rect.top;
      return `translate(${x}px, ${y}px) scale(${width / piece.rect.width})`;
    });
    const home = "translate(0px, 0px) scale(1)";
    // Listed back to front, so later pieces are drawn over earlier ones.
    smaller.forEach((piece, i) => (piece.element.style.zIndex = String(i + 1)));

    const ownWrappers = [...whole.element.querySelectorAll(".wrapper")];
    const theirWrappers = smaller.flatMap((piece) => [...piece.element.querySelectorAll(".wrapper")]);
    const flying = FLY + STAGGER * (smaller.length - 1);
    const fly = "cubic-bezier(0.5, 0, 0.3, 1)";

    if (isReversed) {
      theirWrappers.forEach((w) => play(w, [{ opacity: 1 }, { opacity: 0 }], UNWRAP, 0));
      smaller.forEach((piece, i) => play(piece.element, [{ transform: home }, { transform: places[i] }], FLY, UNWRAP + i * STAGGER, fly));
      const gathered = UNWRAP + flying;
      smaller.forEach((piece) => play(piece.element, [{ opacity: 1 }, { opacity: 0 }], SWAP, gathered));
      play(whole.element, [{ opacity: 0 }, { opacity: 1 }], SWAP, gathered);
      ownWrappers.forEach((w, i) =>
        play(w, [{ opacity: 0, transform: LIFT }, { opacity: 1, transform: "none" }], WRAP, gathered + SWAP + i * WRAP_STAGGER),
      );
    } else {
      ownWrappers.forEach((w, i) => play(w, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: LIFT }], WRAP, i * WRAP_STAGGER));
      const bare = WRAP + WRAP_STAGGER * Math.max(0, ownWrappers.length - 1);
      play(whole.element, [{ opacity: 1 }, { opacity: 0 }], SWAP, bare);
      smaller.forEach((piece, i) => {
        play(piece.element, [{ opacity: 0 }, { opacity: 1 }], SWAP, bare);
        // The front pieces leave first.
        const order = smaller.length - 1 - i;
        play(piece.element, [{ transform: places[i] }, { transform: home }], FLY, bare + SWAP + order * STAGGER, fly);
      });
      theirWrappers.forEach((w) => play(w, [{ opacity: 0 }, { opacity: 1 }], UNWRAP, bare + SWAP + flying));
    }

    return Promise.all(animations.map((a) => a.finished)).then(() => undefined);
  };
}
