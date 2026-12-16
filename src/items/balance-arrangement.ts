import { modelBox } from "./3d/registry";
import type { ItemSet, Place } from "./types";
import { PLACES } from "./types";
import {
    multiply,
    OriginalMatrix,
    Positioning2ZBy5XBase,
    Positioning3XBy3ZBase,
    Positioning5StackedOn2X,
    rotate,
    translate,
    type ItemArrangementConfig,
    type Size3D,
    type ThreeLevelSize as Places,
    type Transform3D,
} from "./units";

/*
 * How each set's pieces are arranged in the balance's trays, on their own,
 * apart from arrangement.ts. As compact as can be: each piece takes exactly
 * the room of its model, with nothing spare, so the pieces touch (but for
 * those BALANCE_SPARE gives a gap); the groups
 * stand side by side with no gap (BALANCE_GAP), and none is moved back or
 * forward: no offset. By default the ones and tens are stacked up, two
 * piles of five for ten, a pile filled before the next starts beside it;
 * BALANCE_LAYOUTS lays some flat instead: rows of ten, or five by two. The
 * balance goes up to 99, so the hundreds are only here to be complete.
 */

/** Between the groups (hundreds, tens, ones), side by side: none. */
export const BALANCE_GAP = 0

/** A positioning function: where the i-th item goes, for items whose bounding boxes are `size`. */
type Positioning = (i: number, size: Size3D) => Transform3D

/** How much each piece up a pile is turned about the upright, in degrees, one way then the other: so each shows apart from the one under it. */
const PILE_TWIST = 2

/**
 * A layout that piles, with each piece up a pile turned a little about the
 * upright, about the middle of its box: -PILE_TWIST, then +PILE_TWIST, and so
 * on, bottom up. Where `position` puts it stays where it is.
 */
function twistedPile(position: Positioning, perPile = 5): Positioning {
    return (i, size) => {
        const degrees = (i % perPile) % 2 === 0 ? -PILE_TWIST : PILE_TWIST
        // Moved so the box's middle is on the origin, turned, moved back, then put where `position` puts it.
        const middle = { x: size.x / 2, y: 0, z: size.z / 2 }
        const turned = translate(rotate(translate(OriginalMatrix, { x: -middle.x, y: 0, z: -middle.z }), "y", degrees), middle)
        return multiply(position(i, size), turned)
    }
}

/** Piled up, five high, a pile filled before the next starts beside it (along x), each piece turned a little one way or the other (twistedPile). */
const PILED: Positioning = twistedPile(Positioning5StackedOn2X)

/** How each place's items stand, unless a set says otherwise: hundreds 3 by 3, tens and ones piled 5 high. */
const BALANCE_LAYOUT: Places<Positioning> = {
    hundreds: Positioning3XBy3ZBase,
    tens: PILED,
    ones: PILED,
}

/**
 * A layout for items turned a quarter round about y, set out by `position` as
 * if their box were turned too: its x and z swap. `way` 90 turns +z towards
 * +x; the turn takes the box to z from -size.x, so it moves size.x along z,
 * back onto the origin. `way` -90 turns +x towards +z; the box goes to x from
 * -size.z, so it moves size.z along x.
 */
function turnedQuarter(position: Positioning, way: 90 | -90 = 90): Positioning {
    return (i, size) => {
        const back = way === 90 ? { x: 0, y: 0, z: size.x } : { x: size.z, y: 0, z: 0 }
        const turn = translate(rotate(OriginalMatrix, "y", way), back)
        return multiply(position(i, { x: size.z, y: size.y, z: size.x }), turn)
    }
}

/** Flat on the ground, side by side in one row of ten, left to right (along x). */
const ROW_OF_10: Positioning = (i, size) => translate(OriginalMatrix, { x: (i + Math.floor(i/5)/2) * size.x , y: 0, z: 0 })

/** Flat on the ground, five across (along x) and two rows deep (along z). */
const FLAT_5_BY_2: Positioning = Positioning2ZBy5XBase

/** Where a set does not stand the usual way: its own layouts, by place. */
const BALANCE_LAYOUTS: Record<string, Partial<Places<Positioning>>> = {
    // Single sausages lie along z, side by side in a row of ten; the packs turned a quarter round, piled.
    sausage: { ones: ROW_OF_10, tens: turnedQuarter(PILED) },
    // Sushi rolls lie along z, side by side in a row of ten; the slices five by two.
    sushi: { tens: ROW_OF_10, ones: FLAT_5_BY_2 },
    // Donut boxes (shut: see balance-items.tsx) piled, as the model stands (no longer turned); the donuts five by two.
    donut: { tens: PILED, ones: FLAT_5_BY_2 },
    // Candy sachets piled flat, as the model stands (no longer turned); the candies turned a quarter round, five by two.
    candy: { tens: PILED, ones: turnedQuarter(FLAT_5_BY_2) },
    // Milk cartons and chocolate chunks five by two.
    milk: { ones: FLAT_5_BY_2 },
    chocolate: { ones: FLAT_5_BY_2 },
}

/**
 * Room to spare round some pieces, by set and place, on top of their models'
 * boxes: a gap between one and the next, along x (between piles), y (between
 * one in a pile and the next up) and z, so each shows as one.
 */
const BALANCE_SPARE: Record<string, Partial<Places<Size3D>>> = {
    milk: { tens: { x: 8, y: 6, z: 8 }, ones: { x: 6, y: 0, z: 6 } },
    donut: { tens: { x: 8, y: 6, z: 8 } },
    candy: { ones: { x: 4, y: 0, z: 4 } },
}

/** The room a piece takes: its model's box, and whatever BALANCE_SPARE adds. */
function roomOf(items: ItemSet, place: Place): Size3D {
    // The model the set draws the piece from: in the balance, maybe another (see balance-items.tsx).
    const b = modelBox(items[place].model.id)
    const spare = BALANCE_SPARE[items.id]?.[place] ?? { x: 0, y: 0, z: 0 }
    return { x: b.max.x - b.min.x + spare.x, y: b.max.y - b.min.y + spare.y, z: b.max.z - b.min.z + spare.z }
}

const made = new Map<string, ItemArrangementConfig>()

/** The arrangement in the balance for a set: its models' own sizes, set out by its layouts, no group moved. */
export function balanceArrangementFor(items: ItemSet): ItemArrangementConfig {
    let c = made.get(items.id)
    if (!c) {
        const layout = BALANCE_LAYOUTS[items.id] ?? {}
        const place = (p: Place) => {
            const size = roomOf(items, p)
            const position = layout[p] ?? BALANCE_LAYOUT[p]
            return { size, rearrangeFn: (i: number) => position(i, size) }
        }
        c = Object.fromEntries(PLACES.map((p) => [p, place(p)])) as ItemArrangementConfig
        made.set(items.id, c)
    }
    return c
}
