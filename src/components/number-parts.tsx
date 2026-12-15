import { split } from "@/game/stocking";
import type { ItemSet } from "@/items";
import type { Place } from "@/items/types";
import type { CSSProperties } from "react";
import { ArtView } from "./art";

/** The places a number has any of, biggest first: 504 is 500 + 4. */
const partsOf = (target: number, places: readonly Place[]) => places.filter((p) => split(target)[p] > 0);

/**
 * What a number is made of: 700 + 60 + 4 = 764. The zeros are small, a hint
 * at what each digit is worth. A number of one part is just itself.
 */
export function NumberParts({ target, places, className }: { target: number; places: readonly Place[]; className?: string }) {
  const digits = split(target);
  const parts = partsOf(target, places);
  return (
    <p className={`definition ${className ?? ""}`} aria-label={parts.length > 1 ? `${parts.map((p) => digits[p] * (p === "hundreds" ? 100 : p === "tens" ? 10 : 1)).join(" plus ")} is ${target}` : String(target)}>
      {parts.length > 1 && (
        <>
          {parts.map((place, i) => (
            <span key={place}>
              {i > 0 && <span className="definition-sign"> + </span>}
              {digits[place]}
              {place !== "ones" && <span className="digit-zeros">{place === "tens" ? "0" : "00"}</span>}
            </span>
          ))}
          <span className="definition-sign"> = </span>
        </>
      )}
      <span className="definition-total">{target}</span>
    </p>
  );
}

/** The same number in pieces: 7 × a box + 6 × a bar + 4 × a chunk. */
export function PieceCounts({ items, target, places }: { items: ItemSet; target: number; places: readonly Place[] }) {
  const digits = split(target);
  const parts = partsOf(target, places);
  // Each picture as big as it is next to the biggest (by its longest side), but never too small to see.
  const longest = (p: Place) => Math.max(items[p].size.width, items[p].size.height);
  const biggest = Math.max(...parts.map(longest));
  const box = (p: Place) => {
    const k = Math.max(0.45, longest(p) / biggest) / longest(p);
    return { "--w": items[p].size.width * k, "--h": items[p].size.height * k } as CSSProperties;
  };
  return (
    <p className="piece-counts" aria-label={parts.map((p) => `${digits[p]} ${digits[p] === 1 ? items[p].name : items[p].plural}`).join(" and ")}>
      {parts.map((place, i) => (
        <span key={place} className="piece-count" style={box(place)}>
          {i > 0 && <span className="definition-sign">+</span>}
          <span className="piece-count-number">{digits[place]} ×</span>
          <ArtView item={items[place]} className={`art-${place}`} still />
        </span>
      ))}
    </p>
  );
}
