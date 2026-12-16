import type { ItemSet, Place } from "./types";
import {
    multiply,
    OriginalMatrix,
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
 * How each set's pieces are arranged in the balance's trays: a copy of
 * arrangement.ts, standing on its own, so either can change without the
 * other. The sizes are the same. What is different: everything is stacked
 * up, two piles of five for ten, the ones as well as the tens
 * (Positioning5StackedOn2X), a pile filled before the next starts beside it.
 * Nothing leans, as the candy and sausage packs do on the stocking tray: a
 * leaning pack cannot be piled. The balance goes up to 99, so the hundreds
 * are only here to be complete.
 */

/** A positioning function: where the i-th item goes, for items whose bounding boxes are `size`. */
export type Positioning = (i: number, size: Size3D) => Transform3D

/** Piled up, five high, a pile filled before the next starts beside it (along x). */
const PILED: Positioning = Positioning5StackedOn2X

/** How each place's items stand in the balance, unless a set says otherwise: hundreds 3 by 3, tens and ones piled 5 high. */
const BALANCE_LAYOUT: Places<Positioning> = {
    hundreds: Positioning3XBy3ZBase,
    tens: PILED,
    ones: PILED,
}

/** How a place's group is moved as a whole, from the groups before it: see ItemArrangementConfig's shift. */
type Shift = NonNullable<ItemArrangementConfig[Place]["shift"]>

/**
 * How the groups move, unless a set says otherwise: the tens back (-z) by half
 * the width of the hundreds' group, the ones back from where the tens' group
 * starts by half its width.
 */
const BALANCE_SHIFT: Partial<Places<Shift>> = {
    tens: (before) => ({ z: -(before.hundreds?.size.x ?? 0) / 2 }),
    ones: (before) => ({ z: (before.tens?.refPosition.z ?? 0) - (before.tens?.size.x ?? 0) / 2 }),
}

/**
 * Builds a config from each place's bounding box, and where a set does not do
 * as usual, its own positioning functions and shifts (a shift of null: the
 * group does not move).
 */
function config(box: Places<Size3D>, layout: Partial<Places<Positioning>> = {}, shift: Partial<Places<Shift | null>> = {}): ItemArrangementConfig {
    const place = (p: Place) => {
        const position = layout[p] ?? BALANCE_LAYOUT[p]
        const moved = shift[p] === null ? undefined : (shift[p] ?? BALANCE_SHIFT[p])
        return { size: box[p], rearrangeFn: (i: number) => position(i, box[p]), shift: moved }
    }
    return { hundreds: place("hundreds"), tens: place("tens"), ones: place("ones") }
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

/* Chocolate: chunks and bars each in two piles of five. */
export const CHOCOLATE_BALANCE = config(
    {
        ones: { x: 34, y: 14.6, z: 34 }, // chunk 32 × 14.6 × 32, 2 to spare
        tens: { x: 72, y: 27, z: 168 }, // bar 64 × 17 × 160, 8 to spare round it, 10 above: each bar of a pile stands clear of the next
        hundreds: { x: 78, y: 179, z: 174 }, // box 64 × 179 × 160, 14 to spare
    },
    { ones: PILED, tens: PILED },
)

/* Sausages: each lying along z (turned a quarter round), piled; the packs piled flat. */
export const SAUSAGE_BALANCE = config(
    {
        ones: { x: 15, y: 11, z: 50 }, // sausage 9 × 9 × 33 (as it lies, before the turn), 1 to spare across, 3 along
        tens: { x: 118, y: 12.3, z: 49 }, // pack 112 × 12.3 × 43, 6 to spare
        hundreds: { x: 130, y: 75, z: 104 }, // box 118.25 × 70 × 92.25, 10 to spare
    },
    { ones: turnedQuarter(PILED), tens: PILED },
)

/* Milk: cartons and crates each in two piles of five. */
export const MILK_BALANCE = config(
    {
        ones: { x: 45, y: 52.5, z: 45 }, // carton 20 × 52.5 × 20, 25 to spare round it
        tens: { x: 73, y: 75.5, z: 145 }, // crate 48 × 60.5 × 120, 25 to spare round it, 15 above
        hundreds: { x: 116.5, y: 306.9, z: 140.25 }, // stack 102.5 × 306.9 × 126.25, 14 to spare
    },
    { ones: PILED, tens: PILED },
)

/* Eggs: eggs and trays each in two piles of five. */
export const EGG_BALANCE = config(
    {
        ones: { x: 23.66, y: 26, z: 24 }, // egg 21.66 × 26 × 22, 2 to spare
        tens: { x: 62, y: 42, z: 143 }, // tray 54 × 32 × 135, 8 to spare round it, 10 above
        hundreds: { x: 134, y: 175, z: 161 }, // stack 120 × 175 × 147, 14 to spare
    },
    { ones: PILED, tens: PILED },
)

/* Donuts: donuts piled; the boxes each turned a quarter round (the lid's hinge at the back), piled. */
export const DONUT_BALANCE = config(
    {
        ones: { x: 34.2, y: 11.08, z: 34.2 }, // donut 32.2 × 11.08 × 32.2, 2 to spare
        tens: { x: 76, y: 85.9, z: 178 }, // box 68 × 75.9 × 170, 8 to spare round it, 10 above
        hundreds: { x: 82.8, y: 168.33, z: 184.8 }, // stack 68.8 × 168.33 × 170.8, 14 to spare
    },
    { ones: PILED, tens: turnedQuarter(PILED, -90) },
)

/* Candy: candies piled; the sachets turned a quarter round and piled flat. */
export const CANDY_BALANCE = config(
    {
        ones: { x: 26, y: 10, z: 11.6 }, // candy 24 × 10 × 9.6, 2 to spare
        tens: { x: 58, y: 20.2, z: 97 }, // sachet 50 × 10.2 × 89, 8 to spare round it, 10 above
        hundreds: { x: 86.8, y: 149.5, z: 131.25 }, // box 72.8 × 149.5 × 117.25, 14 to spare
    },
    { ones: PILED, tens: turnedQuarter(PILED) },
)

/* Sushi: slices piled; the rolls each turned a quarter round (along x), piled. */
export const SUSHI_BALANCE = config(
    {
        ones: { x: 18, y: 12.7, z: 18 }, // slice 16 × 12.7 × 16, 2 to spare
        tens: { x: 30.61, y: 32.61, z: 153 }, // roll 22.61 × 22.61 × 145, 8 to spare round it, 10 above
        hundreds: { x: 212.3, y: 26.5, z: 167.3 }, // bento 198.3 × 26.5 × 153.3, 14 to spare
    },
    { ones: PILED, tens: turnedQuarter(PILED, -90) },
)

/* Money: coins and $10 bills each in two piles of five. */
export const MONEY_BALANCE = config(
    {
        ones: { x: 16, y: 1.8, z: 16 }, // coin 14 × 1.8 × 14, 2 to spare
        tens: { x: 96, y: 10.5, z: 48 }, // $10 bill 88 × 0.5 × 40, 8 to spare round it, 10 above
        hundreds: { x: 92, y: 0.5, z: 44 }, // $100 bill 88 × 0.5 × 40, 4 to spare
    },
    { ones: PILED, tens: PILED },
)

/** Each set's arrangement in the balance, by its id. */
const BALANCE_ARRANGEMENTS: Record<string, ItemArrangementConfig> = {
    chocolate: CHOCOLATE_BALANCE,
    egg: EGG_BALANCE,
    donut: DONUT_BALANCE,
    milk: MILK_BALANCE,
    candy: CANDY_BALANCE,
    sushi: SUSHI_BALANCE,
    sausage: SAUSAGE_BALANCE,
    money: MONEY_BALANCE,
}

/** The arrangement in the balance for a set; a set without one yet, chocolate's. */
export function balanceArrangementFor(items: ItemSet): ItemArrangementConfig {
    return BALANCE_ARRANGEMENTS[items.id] ?? CHOCOLATE_BALANCE
}
