import { LiveSvg } from "@/items/3d/piece-image";
import { Breakdown, SMALLER } from "./breakdown";
import type { ItemSet } from "@/items";
import { VALUE } from "@/game/stocking";
import type { Place } from "@/items/types";

/** Back to front: the tall boxes stand at the back, the small chunks lie at the front. */
const BACK_TO_FRONT: readonly Place[] = ["hundreds", "tens", "ones"];

export const keyLabel = (items: ItemSet, place: Place) => `${items[place].name} = ${VALUE[place]}`;

/**
 * The legend: a simple grid, a cell for each kind of piece, biggest first.
 * Each cell has the piece on its own 3D canvas (a bar or a box turning into
 * the ten it is made of and back) and, under it, its name and what it is
 * worth. For the top of a game's controls.
 */
export function Legend({ items, places }: { items: ItemSet; places: readonly Place[] }) {
  const shown = BACK_TO_FRONT.filter((p) => places.includes(p));
  return (
    <div
      className="legend"
      // Its cameras are fixed: they do not swing with the mouse, on any page.
      data-still=""
      role="img"
      aria-label={`Key: ${shown.map((p) => `one ${keyLabel(items, p)}`).join(", ")}.`}
      style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }}
    >
      {shown.map((place) => {
        const { componentRef: Piece, size } = items[place];
        const smaller = SMALLER[place];
        return (
          <div key={place} className="legend-cell">
            <LiveSvg viewBox={`0 0 ${size.width} ${size.height}`} aria-hidden="true">
              <g data-group={`key-${place}`} data-room={`0 0 ${size.width} ${size.height}`}>
                {smaller ? <Breakdown whole={items[place]} part={items[smaller]} /> : <Piece />}
              </g>
            </LiveSvg>
            <div className="legend-label">
              <div>{items[place].name}</div>
              <div>{VALUE[place]}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
