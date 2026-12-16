import { useCallback } from "react";
import { Color, Mesh, MeshStandardMaterial, type Material, type Object3D } from "three";
import type { ItemSet } from "@/items";
import { arrangementFor } from "@/items/arrangement";
import { lineUpGroupsAlongZ, rearrangeGroupItems } from "@/items/units";
import type { Sum } from "@/game/addition";
import { split, type Counts } from "@/game/stocking";
import type { Place } from "@/items/types";
import { FittedScene, templatesFor, type Made, type SceneRoot } from "./stock-scene";

/* The column of numbers, in its own drawing units: a plus sign and three digits wide. */
const NUMBERS = 400;
const FONT = 120;
const ROW = FONT * 1.25; // from one number's baseline to the next
const LINE_GAP = 40; // from the second number's baseline down to the line
/** How long the pieces take to come together, or apart: slow enough to follow each one, and see ten become one. */
const MERGE_MS = 2600;

/** Smallest first, as the carrying goes: ones into a ten, tens into a hundred. */
const UPWARD: readonly Place[] = ["ones", "tens", "hundreds"];
const NEXT_UP: Partial<Record<Place, Place>> = { ones: "tens", tens: "hundreds" };

/**
 * A carried piece's tint, at its strongest: its colours a little way towards
 * this blue, and a little darker. It pulses, from none to that and back, to
 * tell the piece from the ones it was made of.
 */
const BLUE_TINT = new Color("#4d8cff");
const TINT = 0.3;
const DIM = 0.85;
/** One pulse, there and back. */
const PULSE_MS = 2000;

/** Each material's tinted copy, made once, with the colours it starts from: the pieces share their materials, so the tint goes on a copy. */
const tinted = new Map<Material, { copy: MeshStandardMaterial; color: Color; emissive: Color }>();
function tint(material: Material): Material {
  if (!(material instanceof MeshStandardMaterial)) return material;
  let t = tinted.get(material);
  if (!t) {
    const copy = material.clone();
    tinted.set(material, (t = { copy, color: copy.color.clone(), emissive: copy.emissive.clone() }));
  }
  return t.copy;
}

/** Every tinted copy, `k` of the way (0 to 1) to the strongest tint. A printed face's glow too, or it would wash the tint out. */
function setTint(k: number) {
  for (const { copy, color, emissive } of tinted.values()) {
    copy.color.copy(color).lerp(BLUE_TINT, TINT * k).multiplyScalar(1 - (1 - DIM) * k);
    copy.emissive.copy(emissive).lerp(BLUE_TINT, TINT * k).multiplyScalar(1 - (1 - DIM) * k);
  }
}

/** Tints a piece, pulsing: every mesh in it with tinted copies of its materials, set each frame. All carried pieces pulse together. */
function tintPiece(piece: Object3D) {
  piece.traverse((o) => {
    if (o instanceof Mesh) o.material = Array.isArray(o.material) ? o.material.map(tint) : tint(o.material);
  });
  piece.userData.everyFrame = (now: number) => setTint((1 - Math.cos((2 * Math.PI * now) / PULSE_MS)) / 2);
}

/** Renames each piece in a built group, from its place and number ("tens-3") to `rename` of them. */
function renamePieces(root: Object3D, rename: (place: Place, n: number) => string) {
  root.traverse((o) => {
    const m = o.userData.model && /^(hundreds|tens|ones)-(\d+)$/.exec(o.name);
    if (m) o.name = rename(m[1] as Place, Number(m[2]));
  });
}

/**
 * The pieces of the total, by place: each the piece of the first or second
 * number it was ("a-ones-3", "b-tens-0"), or a piece made of ten of them when
 * they are carried ("carry-tens", "carry-hundreds"). The first ten pieces of
 * a place, if there are ten, go into the carried piece, which joins the next
 * place up, last. Also the carried pieces, and what each is made of.
 */
function totalPieces(a: Counts, b: Counts, setId: string) {
  const keys = {} as Record<Place, string[]>;
  const made: Made[] = [];
  let carried: string | null = null;
  for (const place of UPWARD) {
    const list = [
      ...Array.from({ length: a[place] }, (_, n) => `a-${place}-${n}`),
      ...Array.from({ length: b[place] }, (_, n) => `b-${place}-${n}`),
      ...(carried ? [carried] : []),
    ];
    carried = null;
    const up = NEXT_UP[place];
    if (up && list.length >= 10) {
      carried = `carry-${up}`;
      made.push({ key: carried, model: `${setId}/${up}`, from: list.splice(0, 10) });
    }
    keys[place] = list;
  }
  return { keys, made };
}

/**
 * A sum written the old way, one number above the other with a line under
 * them and the answer below, and beside it the pieces in 3D. Apart, each
 * number's pieces are a group set out as on the stocking tray (see
 * arrangement.ts), the second group after the first along z, a gap between
 * them. Together, they are one group for the total: the pieces move into it,
 * and where ten make a bigger piece they fly into their places inside it and
 * become it; and back again, apart.
 */
export function AdditionScene({ items, sum, typed, together }: { items: ItemSet; sum: Sum; typed: string; together: boolean }) {
  const build = useCallback((): SceneRoot => {
    const templates = templatesFor(items);
    const config = arrangementFor(items);
    const a = split(sum.a);
    const b = split(sum.b);
    if (together) {
      const root: SceneRoot = rearrangeGroupItems(templates, split(sum.a + sum.b), config);
      const { keys, made } = totalPieces(a, b, items.id);
      renamePieces(root, (place, n) => keys[place][n]);
      // The carried pieces, pulsing blue and dim: new, made of ten of the others.
      const carried = new Set(made.map((m) => m.key));
      root.traverse((o) => {
        if (carried.has(o.name)) tintPiece(o);
      });
      root.userData.made = made;
      return root;
    }
    const groupA = rearrangeGroupItems(templates, a, config);
    const groupB = rearrangeGroupItems(templates, b, config);
    renamePieces(groupA, (place, n) => `a-${place}-${n}`);
    renamePieces(groupB, (place, n) => `b-${place}-${n}`);
    // A tens piece's width between the two groups, so they read as two numbers.
    return lineUpGroupsAlongZ([groupA, groupB], config.tens.size.x);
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
        {/* A new sum starts afresh; together and apart again, the pieces move. */}
        <FittedScene key={`${items.id}:${sum.a}+${sum.b}`} build={build} animate changeMs={MERGE_MS} />
      </div>
    </div>
  );
}
