import { useCallback } from "react";
import type { ItemSet } from "@/items";
import { arrangementFor } from "@/items/arrangement";
import { lineUpGroupsAlongZ, rearrangeGroupItems } from "@/items/units";
import type { Sum } from "@/game/addition";
import { split } from "@/game/stocking";
import { FittedScene, templatesFor } from "./stock-scene";

/* The column of numbers, in its own drawing units: a plus sign and three digits wide. */
const NUMBERS = 400;
const FONT = 120;
const ROW = FONT * 1.25; // from one number's baseline to the next
const LINE_GAP = 40; // from the second number's baseline down to the line

/**
 * A sum written the old way, one number above the other with a line under
 * them and the answer below, and beside it the pieces in 3D. Apart, each
 * number's pieces are a group set out as on the stocking tray (see
 * arrangement.ts), the second group next to the first, after it along z.
 * Together, the pieces are one group for the total. No animations yet: the
 * pieces simply change.
 */
export function AdditionScene({ items, sum, typed, together }: { items: ItemSet; sum: Sum; typed: string; together: boolean }) {
  const build = useCallback(() => {
    const templates = templatesFor(items);
    const config = arrangementFor(items);
    const group = (n: number) => rearrangeGroupItems(templates, split(n), config);
    return together ? group(sum.a + sum.b) : lineUpGroupsAlongZ([group(sum.a), group(sum.b)]);
  }, [items, sum, together]);

  const lineY = 2 * ROW + LINE_GAP;
  const height = lineY + ROW;
  const numberX = NUMBERS - 40;

  return (
    <div className="sum-scene" role="img" aria-label={`${sum.a} plus ${sum.b}${together ? ", the two piles put together" : ""}. Your answer: ${typed || "none yet"}.`}>
      <svg className="sum-numbers" viewBox={`0 0 ${NUMBERS} ${height}`} aria-hidden="true">
        <text className="sum-number" x={numberX} y={ROW} textAnchor="end" fontSize={FONT}>
          {sum.a}
        </text>
        <text className="sum-number" x={20} y={2 * ROW} fontSize={FONT}>
          +
        </text>
        <text className="sum-number" x={numberX} y={2 * ROW} textAnchor="end" fontSize={FONT}>
          {sum.b}
        </text>
        <line className="sum-line" x1={20} x2={NUMBERS - 20} y1={lineY} y2={lineY} strokeWidth={10} strokeLinecap="round" />
        <text className={`sum-number sum-answer${typed ? "" : " sum-blank"}`} x={numberX} y={lineY + FONT * 1.05} textAnchor="end" fontSize={FONT}>
          {typed || "?"}
        </text>
      </svg>
      <div className="sum-pieces">
        <FittedScene build={build} />
      </div>
    </div>
  );
}
