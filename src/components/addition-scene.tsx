import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { LiveSvg, PieceImage } from "@/items/3d/piece-image";
import { COS } from "@/items/3d/core";
import { modelRect } from "@/items/3d/registry";
import type { ItemSet } from "@/items";
import { carries, type Sum } from "@/game/addition";
import { split } from "@/game/stocking";
import type { PiecePosition, Place } from "@/items/types";
import { keyLabel, lay, layKey, TableKey } from "./table-scene";
import { HoverParts, partOf } from "./breakdown";

/* Drawing units, as for the counting table. */
const NUMBERS = 400; // the column of numbers on the left: a plus sign and three digits
const BASKET = 820; // the width of a basket
const FONT = 120;
const ROW_GAP = 28;
const MIN_ROW = FONT * 1.4;
const LINE_GAP = 30;
/** Screen units per model unit across the screen. */
const K = Math.SQRT2 * COS;

/** How long the pieces take to come together; then the groups of ten start changing. */
const MERGE_MS = 900;
/** How long the groups of ten stay one way before changing back. */
const STEP_MS = 1000;

/** Where a piece is drawn: its top-left corner, its size, and how high it stands on others. */
type Spot = { x: number; y: number; scale: number; lift: number };

/**
 * What part a piece plays when the baskets come together. Ten ones that make
 * a ten take turns with that ten (the "whole"); ten tens with a hundred.
 */
type Role = "plain" | "ones-group" | "ten-whole" | "tens-group" | "hundred-whole";

type Shown = { key: string; place: Place; apart: Spot; together: Spot; role: Role; nested: boolean };

const inside = (parent: Spot, p: PiecePosition): Spot => ({
  x: parent.x + p.x * parent.scale,
  y: parent.y + p.y * parent.scale,
  scale: parent.scale * p.scale,
  lift: parent.lift + (p.lift ?? 0) * parent.scale,
});

/**
 * Lays out the two baskets and where every piece goes when they come
 * together. Together, the pieces make the answer as the counting table lays
 * it out, except that ten pieces that make a bigger one sit where they would
 * be inside it.
 */
function plan(items: ItemSet, sum: Sum) {
  const total = sum.a + sum.b;
  const layA = lay(items, sum.a, BASKET);
  const layB = lay(items, sum.b, BASKET);
  const layT = lay(items, total, BASKET);

  const rowA = Math.max(layA.height, MIN_ROW);
  let rowB = Math.max(layB.height, MIN_ROW);
  // Together, the pile may need more room than the two baskets apart.
  rowB = Math.max(rowB, layT.height - rowA - ROW_GAP);
  const area = rowA + ROW_GAP + rowB;
  const topB = rowA + ROW_GAP;

  const spotIn = (laid: ReturnType<typeof lay>, top: number, height: number) => {
    const shift = (height - laid.height) / 2;
    const map = new Map(laid.laid.map((l) => [l.key, { x: NUMBERS + l.x, y: top + shift + l.y, scale: 1, lift: 0 }]));
    return (key: string) => map.get(key)!;
  };
  const atA = spotIn(layA, 0, rowA);
  const atB = spotIn(layB, topB, rowB);
  const atT = spotIn(layT, 0, area);

  const x = split(sum.a);
  const y = split(sum.b);
  const t = split(total);
  const carry = carries(sum);
  const shown: Shown[] = [];
  // Each piece of both numbers: which number, its place, and its spot apart.
  const real = (place: Place) => [
    ...Array.from({ length: x[place] }, (_, n) => ({ key: `a-${place}-${n}`, apart: atA(`${place}-${n}`) })),
    ...Array.from({ length: y[place] }, (_, n) => ({ key: `b-${place}-${n}`, apart: atB(`${place}-${n}`) })),
  ];

  // Hundreds: side by side; ten tens may make one more, in the last spot.
  real("hundreds").forEach((p, n) => shown.push({ ...p, place: "hundreds", together: atT(`hundreds-${n}`), role: "plain", nested: false }));
  const tensInHundred = items.hundreds.piecePositions ?? [];
  const onesInTen = items.tens.piecePositions ?? [];
  const hundredSpot = carry.tens ? atT(`hundreds-${t.hundreds - 1}`) : null;

  // Tens: ten of them may make a hundred. When only nine are there, the ten made of ones is the tenth: on top.
  const tens = real("tens");
  const nested = carry.tens && carry.ones && tens.length === 9;
  const topSlot = tensInHundred.reduce((best, p, i) => ((p.lift ?? 0) >= (tensInHundred[best].lift ?? 0) ? i : best), 0);
  let rest = tens;
  if (hundredSpot) {
    const slots = tensInHundred.map((_, i) => i).filter((i) => !(nested && i === topSlot));
    slots.forEach((slot, n) => shown.push({ ...tens[n], place: "tens", together: inside(hundredSpot, tensInHundred[slot]), role: "tens-group", nested: false }));
    rest = tens.slice(slots.length);
    shown.push({ key: "whole-hundred", place: "hundreds", apart: hundredSpot, together: hundredSpot, role: "hundred-whole", nested: false });
  }
  rest.forEach((p, n) => shown.push({ ...p, place: "tens", together: atT(`tens-${n}`), role: "plain", nested: false }));

  // Ones: ten of them may make a ten, in the last spot for tens, or on top in the hundred.
  const ones = real("ones");
  let looseOnes = ones;
  if (carry.ones) {
    const tenSpot = nested ? inside(hundredSpot!, tensInHundred[topSlot]) : atT(`tens-${t.tens - 1}`);
    onesInTen.forEach((p, n) => shown.push({ ...ones[n], place: "ones", together: inside(tenSpot, p), role: "ones-group", nested }));
    looseOnes = ones.slice(onesInTen.length);
    shown.push({ key: "whole-ten", place: "tens", apart: tenSpot, together: tenSpot, role: "ten-whole", nested });
  }
  looseOnes.forEach((p, n) => shown.push({ ...p, place: "ones", together: atT(`ones-${n}`), role: "plain", nested: false }));

  // The steps the groups of ten go through, and back: ones become a ten first, then tens a hundred.
  const onesStep = carry.ones ? 1 : Infinity;
  const tensStep = carry.tens ? (carry.ones ? 2 : 1) : Infinity;
  const steps = 1 + Number(carry.ones) + Number(carry.tens);

  // A mat under each group of ten that becomes one bigger piece; a ten on top of a hundred shares the hundred's.
  // It lies on the ground under the middle of the piece's footing, which shows about 0.58 times as tall as the
  // piece is wide, at the bottom of its picture.
  const glows = shown
    .filter((s) => s.role === "hundred-whole" || (s.role === "ten-whole" && !s.nested))
    .map((s) => {
      const { width, height } = items[s.place].size;
      const w = width * s.together.scale;
      return { key: s.key, x: s.together.x + w / 2, y: s.together.y + height * s.together.scale - 0.29 * w, radius: Math.round((0.7 * w) / K) };
    });

  return { shown, glows, rowA, rowB, topB, area, onesStep, tensStep, steps };
}

/** Is a piece showing, at this step of the groups of ten changing back and forth? */
function showing(s: Shown, together: boolean, step: number, onesStep: number, tensStep: number) {
  if (!together) return s.role !== "ten-whole" && s.role !== "hundred-whole";
  // A ten on top of a hundred goes when the hundred comes.
  const inHundred = !s.nested || step < tensStep;
  switch (s.role) {
    case "plain":
      return true;
    case "ones-group":
      return step < onesStep && inHundred;
    case "ten-whole":
      return step >= onesStep && inHundred;
    case "tens-group":
      return step < tensStep;
    case "hundred-whole":
      return step >= tensStep;
  }
}

/** 0, 1, 2, 1, 0, 1, ...: forward through the steps and back. */
const bounce = (tick: number, steps: number) => {
  if (steps < 2) return 0;
  const period = 2 * (steps - 1);
  const i = tick % period;
  return i < steps ? i : period - i;
};

/**
 * A sum written the old way, one number above the other with a line under
 * them, and beside each number a basket with its pieces. Together, the
 * pieces of both baskets come into one; where ten of them make a bigger
 * piece, they change into it and back, every second, to show the carry.
 */
export function AdditionScene({ items, sum, typed, together, places }: { items: ItemSet; sum: Sum; typed: string; together: boolean; places: readonly Place[] }) {
  const p = useMemo(() => plan(items, sum), [items, sum]);
  const key = useMemo(() => layKey(items, places), [items, places]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!together || p.steps < 2) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      setTick(1);
      timer = setInterval(() => setTick((t) => t + 1), STEP_MS);
    }, MERGE_MS + 300);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
      setTick(0);
    };
  }, [together, p.steps]);

  const step = together ? bounce(tick, p.steps) : 0;
  const lineY = p.area + LINE_GAP;
  const height = Math.max(lineY + FONT * 1.3, key.height);
  const numberX = NUMBERS - 40;
  const middle = (top: number, h: number) => top + h / 2 + FONT * 0.36;

  return (
    <LiveSvg
      className="sum-scene"
      viewBox={`0 0 ${NUMBERS + BASKET + key.width} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`${sum.a} plus ${sum.b}${together ? ", the two piles put together" : ""}. Key: ${key.entries.map((e) => `one ${keyLabel(items, e.place)}`).join(", ")}. Your answer: ${typed || "none yet"}.`}
    >
      {/* On the ground under what is carried: a yellow mat, its rings spreading out like ripples. */}
      {p.glows.map((g) => {
        const id = `mat/carry/${g.radius}`;
        const r = modelRect(id);
        return (
          <g key={g.key} className={`carry-glow${together ? " carry-glow-on" : ""}`} style={{ transform: `translate(${g.x + r.x}px, ${g.y + r.y}px)` }}>
            <PieceImage id={id} scale={1} />
          </g>
        );
      })}

      <g transform={`translate(${NUMBERS + BASKET} ${(height - key.height) / 2})`}>
        <TableKey items={items} keyLayout={key} />
      </g>

      <text className="sum-number" x={numberX} y={middle(0, p.rowA)} textAnchor="end" fontSize={FONT}>
        {sum.a}
      </text>
      <text className="sum-number" x={20} y={middle(p.topB, p.rowB)} fontSize={FONT}>
        +
      </text>
      <text className="sum-number" x={numberX} y={middle(p.topB, p.rowB)} textAnchor="end" fontSize={FONT}>
        {sum.b}
      </text>
      <line className="sum-line" x1={20} x2={NUMBERS - 20} y1={lineY} y2={lineY} strokeWidth={10} strokeLinecap="round" />
      <text className={`sum-number sum-answer${typed ? "" : " sum-blank"}`} x={numberX} y={lineY + FONT * 1.05} textAnchor="end" fontSize={FONT}>
        {typed || "?"}
      </text>

      {p.shown.map((s) => {
        const at = together ? s.together : s.apart;
        const shows = showing(s, together, step, p.onesStep, p.tensStep);
        const style = {
          transform: `translate(${at.x}px, ${at.y}px) scale(${at.scale})`,
          opacity: shows ? 1 : 0,
          // A piece faded out is not there to point at.
          pointerEvents: shows ? undefined : "none",
          "--lift": at.lift,
        } as CSSProperties;
        return (
          <g key={s.key} className="sum-piece" style={style}>
            <HoverParts item={items[s.place]} part={partOf(items, s.place)} />
          </g>
        );
      })}
    </LiveSvg>
  );
}
