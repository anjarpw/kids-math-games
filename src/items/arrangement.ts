import { BoxGeometry, Mesh, Vector3, type Matrix4 } from "three";
import { modelBox } from "./3d/registry";
import type { ItemSet, Place } from "./types";
import { PLACES } from "./types";
import {
    multiply,
    OriginalMatrix,
    Positioning2ZBy5XBase,
    Positioning3XBy3ZBase,
    Positioning3By3ZY,
    Positioning10AlongZ,
    Positioning5XPerRow,
    Positioning5StackedOn2X,
    rotate,
    translate,
    type ItemArrangementConfig,
    type Size3D,
    type ThreeLevelSize as Places,
    type Transform3D,
    Positioning5ZBy2XBase,
    Positioning5StackedOn2Z,
    boundingBoxOf,
    rearrangeGroupItems,
    type BoundingBox3D,
} from "./units";

/*
 * How each set's pieces are arranged on the stocking tray, in 3D, for
 * rearrangeGroupItems. By default, as chocolate: the hundreds three by three
 * on the ground, the tens piled five high, the ones two across and five
 * along, the tens and ones moved back as below. A size here is a
 * piece's bounding box: the room it takes, from its lowest corner. Where it is
 * larger than the piece, the excess is the gap to the next one.
 */

/** A positioning function: where the i-th item goes, for items whose bounding boxes are `size`. */
export type Positioning = (i: number, size: Size3D) => Transform3D

/** How each place's items stand, unless a set says otherwise: hundreds 3 by 3, tens piled 5 high, ones 2 across and 5 along. */
const USUAL_LAYOUT: Places<Positioning> = {
    hundreds: Positioning3XBy3ZBase,
    tens: Positioning5StackedOn2X,
    ones: Positioning5ZBy2XBase,
}

/** How a place's group is moved as a whole, from the groups before it: see ItemArrangementConfig's shift. */
type Shift = NonNullable<ItemArrangementConfig[Place]["shift"]>

/**
 * How the groups move, unless a set says otherwise: the tens back (-z) by half
 * the width of the hundreds' group, the ones back from where the tens' group
 * starts by half its width.
 */
const USUAL_SHIFT: Partial<Places<Shift>> = {
    tens: (before) => ({ z: -(before.hundreds?.size.x ?? 0) / 2 }),
    ones: (before) => ({ z: (before.tens?.refPosition.z ?? 0) - (before.tens?.size.x ?? 0) / 2 }),
}

/**
 * Builds a config from each place's bounding box, and where a set does not do
 * as usual, its own positioning functions and shifts (a shift of null: the
 * group does not move).
 */
export function config(box: Places<Size3D>, layout: Partial<Places<Positioning>> = {}, shift: Partial<Places<Shift | null>> = {}): ItemArrangementConfig {
    const place = (p: Place) => {
        const position = layout[p] ?? USUAL_LAYOUT[p]
        const moved = shift[p] === null ? undefined : (shift[p] ?? USUAL_SHIFT[p])
        return { size: box[p], rearrangeFn: (i: number) => position(i, box[p]), shift: moved }
    }
    return { hundreds: place("hundreds"), tens: place("tens"), ones: place("ones") }
}

/**
 * Chocolate (x across the bar, y up, z along it): a chunk is one 32 by 32
 * square, a bar two by five of them, and a box ten bars in a pile. It stands
 * the usual way, which was made for it: chunks nearly touch; bars pile five
 * high, a pile filled before the next starts, a gap between one bar and the
 * next up; the tall boxes stand well apart.
 */
export const CHOCOLATE_ARRANGEMENT = config({
    ones: { x: 34, y: 14.6, z: 34 }, // chunk 32 × 14.6 × 32, 2 to spare
    tens: { x: 72, y: 27, z: 168 }, // bar 64 × 17 × 160, 8 to spare round it, 10 above: each bar of a pile stands clear of the next
    hundreds: { x: 78, y: 179, z: 174 }, // box 64 × 179 × 160, 14 to spare
})

/** For a set without its own arrangement yet: its models' sizes, with as much to spare as chocolate's pieces have. */
const USUAL_SPARE: Places<Size3D> = {
    ones: { x: 2, y: 0, z: 2 },
    tens: { x: 8, y: 10, z: 8 },
    hundreds: { x: 14, y: 0, z: 14 },
}

/** How much closer tipped packs stand along z than they would flat. */
const TILTED_SPACING = 0.8

/**
 * A layout for items turned a quarter round about y, set out by `position` as
 * if their box were turned too: its x and z swap. `way` 90 turns +z towards
 * +x; the turn takes the box to z from -size.x, so it moves size.x along z,
 * back onto the origin. `way` -90 turns +x towards +z; the box goes to x from
 * -size.z, so it moves size.z along x.
 */
export function turnedQuarter(position: Positioning, way: 90 | -90 = 90): Positioning {
    return (i, size) => {
        const back = way === 90 ? { x: 0, y: 0, z: size.x } : { x: size.z, y: 0, z: 0 }
        const turn = translate(rotate(OriginalMatrix, "y", way), back)
        return multiply(position(i, { x: size.z, y: size.y, z: size.x }), turn)
    }
}

/** The lowest corner of an item's box (from the origin to `size`) once moved by m: all 8 corners, so a turn counts. */
function lowestCorner(m: Transform3D, size: Size3D): Size3D {
    const low = { x: Infinity, y: Infinity, z: Infinity }
    for (const x of [0, size.x]) for (const y of [0, size.y]) for (const z of [0, size.z]) {
        low.x = Math.min(low.x, m[0][0] * x + m[0][1] * y + m[0][2] * z + m[0][3])
        low.y = Math.min(low.y, m[1][0] * x + m[1][1] * y + m[1][2] * z + m[1][3])
        low.z = Math.min(low.z, m[2][0] * x + m[2][1] * y + m[2][2] * z + m[2][3])
    }
    return low
}

/**
 * A layout whose items are each tipped `degrees` about the x axis (positive:
 * the back edge up, the front edge, towards +z, down), as if leaning in a
 * display. Each tipped item is moved so its box starts where it did untipped:
 * on the ground, in the same spot, but with the layout's spacing along z times
 * `spacing`: tipped, an item takes less room along z, so they can stand closer.
 */
function tilted(position: Positioning, degrees: number, spacing = 1): Positioning {
    return (i, size) => {
        const m = position(i, size)
        const tipped = rotate(m, "x", degrees)
        const was = lowestCorner(m, size)
        const now = lowestCorner(tipped, size)
        return translate(tipped, { x: was.x - now.x, y: was.y - now.y, z: was.z * spacing - now.z })
    }
}

/*
 * Sausages. One lies along z; turned, they lie side by side in rows of five,
 * 1 apart, the rows 3 apart. The packs lie flat, not piled up.
 */
export const SAUSAGE_ARRANGEMENT = config(
    {
        ones: { x: 15, y: 11, z: 50 }, // sausage 9 × 9 × 33 (as it lies, before the turn), 1 to spare across, 3 along
        tens: { x: 118, y: 12.3, z: 49 }, // pack 112 × 12.3 × 43, 6 to spare
        hundreds: { x: 130, y: 75, z: 104 }, // box 118.25 × 70 × 92.25, 10 to spare
    },
    // The packs tipped 45° about x, leaning as in a display.
    {
        ones: turnedQuarter(Positioning5XPerRow),
        hundreds: Positioning3By3ZY,
        tens: tilted(Positioning10AlongZ, 60, TILTED_SPACING)
    },
)

/*
 * Milk. Cartons stand in rows of five, a row filled before the next starts,
 * with room all round each. Crates pile five high, a pile filled before the
 * next starts, space between one crate and the one on it. The big stacks
 * stand as usual.
 */
export const MILK_ARRANGEMENT = config(
    {
        ones: { x: 45, y: 52.5, z: 45 }, // carton 20 × 52.5 × 20, 25 to spare round it
        tens: { x: 73, y: 75.5, z: 145 }, // crate 48 × 60.5 × 120, 25 to spare round it, 15 above
        hundreds: { x: 116.5, y: 306.9, z: 140.25 }, // stack 102.5 × 306.9 × 126.25, 14 to spare
    },
    { ones: Positioning5XPerRow, tens: Positioning5StackedOn2Z },
)

/* Eggs stand as usual: eggs two across and five along, trays piled five high, the boxes three by three. */
export const EGG_ARRANGEMENT = config({
    ones: { x: 23.66, y: 26, z: 24 }, // egg 21.66 × 26 × 22, 2 to spare
    tens: { x: 62, y: 42, z: 143 }, // tray 54 × 32 × 135, 8 to spare round it, 10 above
    hundreds: { x: 134, y: 175, z: 161 }, // stack 120 × 175 × 147, 14 to spare
})

/*
 * Donuts. The boxes each turned a quarter round (long side along x), then
 * ten side by side in a row along z, turned the way that keeps the lid's
 * hinge at the back, so it leans open towards the front.
 */
export const DONUT_ARRANGEMENT = config(
    {
        ones: { x: 34.2, y: 11.08, z: 34.2 }, // donut 32.2 × 11.08 × 32.2, 2 to spare
        tens: { x: 76, y: 85.9, z: 178 }, // box 68 × 75.9 × 170, 8 to spare round it, 10 above
        hundreds: { x: 82.8, y: 168.33, z: 184.8 }, // stack 68.8 × 168.33 × 170.8, 14 to spare
    },
    { tens: turnedQuarter(Positioning10AlongZ, -90) },
)

/*
 * Candy. The sachets as a group turned a quarter round (each sachet turned,
 * ten in a row along z), each tipped about x, leaning as in a display.
 */
export const CANDY_ARRANGEMENT = config(
    {
        ones: { x: 26, y: 10, z: 11.6 }, // candy 24 × 10 × 9.6, 2 to spare
        tens: { x: 58, y: 20.2, z: 97 }, // sachet 50 × 10.2 × 89, 8 to spare round it, 10 above
        hundreds: { x: 86.8, y: 149.5, z: 131.25 }, // box 72.8 × 149.5 × 117.25 (1.3 times a box just round the stack), 14 to spare
    },
    { tens: tilted(turnedQuarter(Positioning10AlongZ), 60, TILTED_SPACING) },
)

/*
 * Sushi. The rolls like the donut boxes: each turned a quarter round (along
 * x), ten side by side in a row along z. The bentos stand 3 along z and 3 high.
 */
export const SUSHI_ARRANGEMENT = config(
    {
        ones: { x: 18, y: 12.7, z: 18 }, // slice 16 × 12.7 × 16, 2 to spare
        tens: { x: 30.61, y: 32.61, z: 153 }, // roll 22.61 × 22.61 × 145, 8 to spare round it, 10 above
        hundreds: { x: 212.3, y: 26.5, z: 167.3 }, // bento 198.3 × 26.5 × 153.3, 14 to spare
    },
    { hundreds: Positioning3By3ZY, tens: turnedQuarter(Positioning10AlongZ, -90) },
)

/* Money lies flat and stands as usual: coins two across and five along, $10 bills piled five high, $100 bills turned a quarter round, three by three and close together. */
export const MONEY_ARRANGEMENT = config({
    ones: { x: 16, y: 1.8, z: 16 }, // coin 14 × 1.8 × 14, 2 to spare
    tens: { x: 96, y: 10.5, z: 48 }, // $10 bill 88 × 0.5 × 40, 8 to spare round it, 10 above
    hundreds: { x: 92, y: 0.5, z: 44 }, // $100 bill 88 × 0.5 × 40, 4 to spare: close together
},
    // The $100 bills each turned a quarter round (long side along z), then three by three.
    { tens: Positioning5StackedOn2Z, hundreds: turnedQuarter(Positioning3XBy3ZBase, 90) },
)

/** Each set's arrangement, by its id. */
const ARRANGEMENTS: Record<string, ItemArrangementConfig> = {
    chocolate: CHOCOLATE_ARRANGEMENT,
    egg: EGG_ARRANGEMENT,
    donut: DONUT_ARRANGEMENT,
    milk: MILK_ARRANGEMENT,
    candy: CANDY_ARRANGEMENT,
    sushi: SUSHI_ARRANGEMENT,
    sausage: SAUSAGE_ARRANGEMENT,
    money: MONEY_ARRANGEMENT,
}

const measured = new Map<string, ItemArrangementConfig>()

/** The arrangement for a set: its own, as set out above; a set without one yet, the usual, from the sizes of its models. */
export function arrangementFor(items: ItemSet): ItemArrangementConfig {
    const own = ARRANGEMENTS[items.id]
    if (own) return own
    let c = measured.get(items.id)
    if (!c) {
        const boxOf = (place: Place): Size3D => {
            const b = modelBox(`${items.id}/${place}`)
            const spare = USUAL_SPARE[place]
            return { x: b.max.x - b.min.x + spare.x, y: b.max.y - b.min.y + spare.y, z: b.max.z - b.min.z + spare.z }
        }
        c = config(Object.fromEntries(PLACES.map((p) => [p, boxOf(p)])) as Places<Size3D>)
        measured.set(items.id, c)
    }
    return c
}

/** One piece set out by the arrangement: its place, its number in the place, and where its model's origin goes (its matrix, in model units). */
export type ArrangedPiece = { place: Place; n: number; matrix: Matrix4 }

/**
 * Where each piece of `counts` goes, set out as on the stocking tray
 * (arrangementFor and rearrangeGroupItems), without building the models: each
 * place stands in for its model with a plain box as big. For pictures that
 * place the pieces themselves, as the balance does, by `arrangement` (the
 * stocking tray's, unless given). Also the box round them all, or null if
 * there are none.
 */
export function arrangedPieces(items: ItemSet, counts: Places<number>, arrangement = arrangementFor(items), gap?: number): { pieces: ArrangedPiece[]; box: BoundingBox3D | null } {
    const stand = (place: Place) => {
        const b = modelBox(items[place].model.id)
        const size = b.getSize(new Vector3())
        const middle = b.getCenter(new Vector3())
        return new Mesh(new BoxGeometry(size.x, size.y, size.z).translate(middle.x, middle.y, middle.z))
    }
    const templates = { hundreds: stand("hundreds"), tens: stand("tens"), ones: stand("ones") }
    const root = rearrangeGroupItems(templates, counts, arrangement, gap)
    root.updateMatrixWorld(true)
    const pieces: ArrangedPiece[] = []
    root.traverse((o) => {
        const m = /^(hundreds|tens|ones)-(\d+)$/.exec(o.name)
        if (m) pieces.push({ place: m[1] as Place, n: Number(m[2]), matrix: o.matrixWorld.clone() })
    })
    const box = boundingBoxOf(root)
    // The copies share their stand-in's geometry; the bounding boxes have their own.
    for (const t of Object.values(templates)) t.geometry.dispose()
    root.traverse((o) => {
        if (o instanceof Mesh && o.name === "bounding-box") o.geometry.dispose()
    })
    return { pieces, box }
}
