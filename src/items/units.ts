import { Box3, BoxGeometry, Group, Matrix4, Mesh, Vector3, type Object3D } from "three";

export type ThreeLevelSize<T> = {
    ones: T
    tens: T
    hundreds: T
}

export type Point3D = {
    x: number
    y: number
    z: number
}
export type Size3D = Point3D

// using affine transform
/**
 * [a b c tx]
 * [d e f ty]
 * [g h i tz]
 * [j k l 1]
 * 
 * the matrix 4x1 will be multiplier of this
 * [x]
 * [y]
 * [z]
 * [1]
 */
export type Transform3D = [
    [number, number, number, number],
    [number, number, number, number],
    [number, number, number, number],
    [number, number, number, number],
]


/*
In many 2D isometric engines (like Tiled, Unity 2D, or CSS/Canvas grids), Y is used for vertical height instead of Z:
• +X: Southeast (down-right)
• +Z: Southwest (down-left)
• +Y: Straight Up (vertical height / elevation)
*/

export type ItemArrangementConfig = ThreeLevelSize<{
    rearrangeFn: (itemCount: number) => Transform3D
    /** The item's bounding box: the room each one takes, its gap included. */
    size: Size3D
    /**
     * Moves the whole group, once its items are set out: worked out from the
     * bounding boxes of the groups before it (the bigger places that have
     * items), so it can follow how big they are. Along x, lineUpGroups still
     * decides where the group starts.
     */
    shift?: (before: Partial<ThreeLevelSize<BoundingBox3D>>) => Partial<Point3D>
}>

/*
Column-vector convention, as the comment on Transform3D says: a point
p = [x, y, z, 1] is moved by M × p, so the translation lives in the last
column, M[0..2][3]. With it, A × B means "B, then A": to place an item
(m) and then move it by its group's offset, write offset × m.
*/

/** a × b, a new matrix: what b does, then what a does. */
export function multiply(a: Readonly<Transform3D>, b: Readonly<Transform3D>): Transform3D {
    const row = (r: number) =>
        [0, 1, 2, 3].map((c) => a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c] + a[r][3] * b[3][c]) as Transform3D[number]
    return [row(0), row(1), row(2), row(3)]
}

/** m, then moved by `translation`: a new matrix, m left as it was. */
export function translate(m: Readonly<Transform3D>, translation: Point3D): Transform3D {
    const t: Transform3D = [
        [1, 0, 0, translation.x],
        [0, 1, 0, translation.y],
        [0, 0, 1, translation.z],
        [0, 0, 0, 1],
    ]
    return multiply(t, m)
}

export const OriginalMatrix: Transform3D = [[1,0,0,0], [0,1,0,0], [0,0,1,0], [0,0,0,1]]

/**
 * m, then turned `degrees` about the axis through the origin: a new matrix, m
 * left as it was. Right-handed, as three.js turns: about y, a positive turn
 * takes +z towards +x (anticlockwise, seen from above).
 */
export function rotate(m: Readonly<Transform3D>, axis: "x" | "y" | "z", degrees: number): Transform3D {
    const a = (degrees * Math.PI) / 180
    // Rounded, so a quarter turn gives exact 0s and 1s, not 6e-17.
    const c = Math.round(Math.cos(a) * 1e12) / 1e12
    const s = Math.round(Math.sin(a) * 1e12) / 1e12
    const r: Transform3D =
        axis === "x" ? [[1, 0, 0, 0], [0, c, -s, 0], [0, s, c, 0], [0, 0, 0, 1]]
        : axis === "y" ? [[c, 0, s, 0], [0, 1, 0, 0], [-s, 0, c, 0], [0, 0, 0, 1]]
        : [[c, -s, 0, 0], [s, c, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]
    return multiply(r, m)
}


/**
 * The room an item takes: from refPosition, `size` along each axis. It may be
 * larger than the item itself: the item stands at its lowest corner, and the
 * excess beyond the item is the gap to the next one.
 */
export type BoundingBox3D = {
    refPosition: Point3D
    size: Size3D
}

// stack item 3x3 at the base
export function Positioning3XBy3ZBase(i: number, size: Size3D): Transform3D{
    
    const x = Math.floor(i/3) * size.x
    const z = (i % 3) * size.z
    return translate(OriginalMatrix, {x, y:0, z})
}


// stack item, 2 at the base, 5 storey heigh
export function Positioning2XBaseBy5Stacked(i: number, size: Size3D): Transform3D{
    
    const x = (i%5) * size.x
    const y = Math.floor(i/5) * size.y
    return translate(OriginalMatrix, {x, y, z:0})
}
// stack item, 2x5 at the base
export function Positioning2ZBy5XBase(i: number, size: Size3D): Transform3D{
    
    const x = (i % 5) * size.x
    const z = Math.floor(i/5) * size.z
    return translate(OriginalMatrix, {x, y:0, z})
}

// stack item, 5x2 at the base: 2 along x, 5 along z (Positioning2By5Base turned a quarter round)
export function Positioning5ZBy2XBase(i: number, size: Size3D): Transform3D{

    const z = (i % 5) * size.z
    const x = Math.floor(i/5) * size.x
    return translate(OriginalMatrix, {x, y:0, z})
}

// stack item in rows of 5 along z, completing the first 5 before the next row starts further along x
export function Positioning5XPerRow(i: number, size: Size3D): Transform3D{
    
    const x = Math.floor(i/5) * size.x
    const z = (i % 5) * size.z
    return translate(OriginalMatrix, {x, y:0, z})
}

// stack item 5 storeys high, completing the first stack before a new one starts further along x
export function Positioning5StackedOn2X(i: number, size: Size3D): Transform3D{

    const x = Math.floor(i/5) * size.x
    const y = (i % 5) * size.y
    return translate(OriginalMatrix, {x, y, z:0})
}

// stack item 5 storeys high, completing the first stack before a new one starts further along x
export function Positioning5StackedOn2Z(i: number, size: Size3D): Transform3D{

    const z = Math.floor(i/5) * size.z
    const y = (i % 5) * size.y
    return translate(OriginalMatrix, {z, y, x:0})
}


/** How the items of a pile are turned about the upright, bottom up, in degrees: the second and third a little either way, so each shows apart from the one under it. */
const PILE_TURNS = [0, 5, -5]

// stack item 3 along z and 3 high (a 3x3 wall), completing the wall before a new one starts further along x;
// up a pile, each item turned a little (PILE_TURNS) about its own middle
export function Positioning3By3ZY(i: number, size: Size3D): Transform3D{

    const x = Math.floor(i/9) * size.x
    const layer = Math.floor(i/3) % 3
    const y = layer * size.y
    const z = (i % 3) * size.z
    // Turned about the middle of its box: moved so the middle is on the origin, turned, and moved back to its place.
    const middle = { x: size.x / 2, y: 0, z: size.z / 2 }
    const turned = rotate(translate(OriginalMatrix, { x: -middle.x, y: 0, z: -middle.z }), "y", PILE_TURNS[layer])
    return translate(turned, { x: x + middle.x, y, z: z + middle.z })
}

// line item up in rows of 10 along z, completing the row before a new one starts further along x
export function Positioning10AlongZ(i: number, size: Size3D): Transform3D{

    const x = Math.floor(i/10) * size.x

    const z = ((i % 10) + Math.floor(i/5)/2) * size.z 
    return translate(OriginalMatrix, {x, y:0, z})
}

/** The name of the invisible mesh that is a group's bounding box. */
const BOUNDING_BOX = "bounding-box"

/** A Transform3D as three.js keeps one. Both are column-vector: Matrix4.set takes the rows as written. */
export function toMatrix4(m: Readonly<Transform3D>): Matrix4 {
    return new Matrix4().set(...(m.flat() as Parameters<Matrix4["set"]>))
}

/**
 * 1. A bounding box as an invisible mesh: a box from `refPosition` to
 * refPosition + size. Never drawn; it stays in the scene graph so anyone
 * holding the group can read how much room it takes (boundingBoxOf).
 */
export function boundingBoxMesh(box: BoundingBox3D): Mesh {
    const { refPosition: at, size } = box
    const geometry = new BoxGeometry(size.x, size.y, size.z)
    geometry.translate(at.x + size.x / 2, at.y + size.y / 2, at.z + size.z / 2)
    const mesh = new Mesh(geometry)
    mesh.name = BOUNDING_BOX
    mesh.visible = false
    return mesh
}

/** The bounding box of a group, from its invisible mesh, as its parent sees it (the group's own move counted): null if it has none. */
export function boundingBoxOf(group: Object3D): BoundingBox3D | null {
    const mesh = group.children.find((c) => c.name === BOUNDING_BOX) as Mesh | undefined
    if (!mesh) return null
    group.updateMatrix()
    mesh.updateMatrix()
    mesh.geometry.computeBoundingBox()
    const b = mesh.geometry.boundingBox!.clone().applyMatrix4(new Matrix4().multiplyMatrices(group.matrix, mesh.matrix))
    return { refPosition: { x: b.min.x, y: b.min.y, z: b.min.z }, size: { x: b.max.x - b.min.x, y: b.max.y - b.min.y, z: b.max.z - b.min.z } }
}

/**
 * 2. `quantity` copies of a 3D model, set out by `arrange` (where the i-th
 * goes), as one group, with an invisible mesh for the box round them all.
 * `dimension` is one copy's bounding box: where its lowest corner is in the
 * model, and the room it takes, gap included. Each copy is moved so that
 * corner is on the origin, then by arrange(i); the group's box is the union of
 * the copies' boxes, so it holds the gap after the last one too. Copies share
 * the template's geometry and materials.
 */
export function stackItems(template: Object3D, dimension: BoundingBox3D, quantity: number, arrange: (i: number) => Transform3D): Group {
    const group = new Group()
    const { refPosition: at, size } = dimension
    const toCorner = new Matrix4().makeTranslation(-at.x, -at.y, -at.z)
    const bounds = new Box3()
    for (let i = 0; i < quantity; i++) {
        const m = toMatrix4(arrange(i))
        const item = template.clone()
        item.matrixAutoUpdate = false
        item.matrix.multiplyMatrices(m, toCorner)
        group.add(item)
        // Its box, from the origin to its size, through m: all 8 corners, so a turn counts too.
        bounds.union(new Box3(new Vector3(0, 0, 0), new Vector3(size.x, size.y, size.z)).applyMatrix4(m))
    }
    if (quantity > 0) group.add(boundingBoxMesh(fromBox3(bounds)))
    return group
}

/**
 * 3. Groups set side by side along x, left to right in the order given: each
 * starts `gap` after the one before's bounding box ends (on top of the gap its
 * items' boxes already hold); the first starts at 0. Returns them as one
 * group, with an invisible mesh for the box round them all. A group with
 * nothing in it (no bounding box) is left out, and leaves no gap.
 */
export function lineUpGroups(groups: Object3D[], gap = 0): Group {
    const all = new Group()
    const bounds = new Box3()
    let x = 0
    for (const group of groups) {
        const box = boundingBoxOf(group)
        if (!box) continue
        group.position.x = x - box.refPosition.x
        all.add(group)
        const moved = boundingBoxOf(group)!
        bounds.union(toBox3(moved))
        x += moved.size.x + gap
    }
    if (!bounds.isEmpty()) all.add(boundingBoxMesh(fromBox3(bounds)))
    return all
}

/**
 * 4. Groups set one after another along z, in the order given: the first
 * stays where it is, and each after it starts `gap` after the one before's
 * bounding box ends along z, its x and y as they are. Returns them as one
 * group, with an invisible mesh for the box round them all. A group with
 * nothing in it (no bounding box) is left out, and leaves no gap.
 */
export function lineUpGroupsAlongZ(groups: Object3D[], gap = 0): Group {
    const all = new Group()
    const bounds = new Box3()
    let z: number | null = null
    for (const group of groups) {
        const box = boundingBoxOf(group)
        if (!box) continue
        if (z !== null) group.position.z += z - box.refPosition.z
        all.add(group)
        const moved = boundingBoxOf(group)!
        bounds.union(toBox3(moved))
        z = moved.refPosition.z + moved.size.z + gap
    }
    if (!bounds.isEmpty()) all.add(boundingBoxMesh(fromBox3(bounds)))
    return all
}

const fromBox3 = (b: Box3): BoundingBox3D => ({ refPosition: { x: b.min.x, y: b.min.y, z: b.min.z }, size: { x: b.max.x - b.min.x, y: b.max.y - b.min.y, z: b.max.z - b.min.z } })
const toBox3 = ({ refPosition: at, size }: BoundingBox3D) => new Box3(new Vector3(at.x, at.y, at.z), new Vector3(at.x + size.x, at.y + size.y, at.z + size.z))

/** Biggest unit first, so they read left to right as the number is written. */
const GROUP_ORDER = ["hundreds", "tens", "ones"] as const

/**
 * Showing items from the biggest to the smallest UoM, left to right: each
 * place's items stacked (stackItems), then the stacks lined up (lineUpGroups),
 * each place starting at least half a tens item's width (its bounding box
 * along x) after the place before it, if that one has items. `templates`
 * are each place's model, its lowest corner where it stands in its own box.
 */
export function rearrangeGroupItems(templates: ThreeLevelSize<Object3D>, quantities: ThreeLevelSize<number>, config: ItemArrangementConfig, gap = config.tens.size.x / 2): Group {
    // Each group's bounding box, once set out (and shifted), for the shifts of the groups after it.
    const before: Partial<ThreeLevelSize<BoundingBox3D>> = {}
    const groups = GROUP_ORDER.map((place) => {
        const c = config[place]
        const low = new Box3().setFromObject(templates[place]).min
        const dimension = { refPosition: { x: low.x, y: low.y, z: low.z }, size: c.size }
        const group = stackItems(templates[place], dimension, quantities[place], c.rearrangeFn)
        // Each item named by its place and number, "tens-3", so it can be told apart from the others.
        group.children.forEach((item, i) => {
            if (item.name !== BOUNDING_BOX) item.name = `${place}-${i}`
        })
        if (c.shift) {
            const by = c.shift({ ...before })
            group.position.set(by.x ?? 0, by.y ?? 0, by.z ?? 0)
        }
        const box = boundingBoxOf(group)
        if (box) before[place] = box
        return group
    })
    // Side by side, `gap` apart: by default half a ten's width.
    return lineUpGroups(groups, gap)
}
