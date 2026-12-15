import type { ComponentType } from "react";
import { assemble } from "./assemble";
import { COS, SIN, Block, Prism, floorGrid, isoBounds, point, pos } from "./iso";
import type { ItemSet, PiecePosition, Place } from "./types";

/*
 * A set built the same way for eggs, donuts, milk and candy: a thing, a tray
 * holding ten of them, and ten trays piled into a stack. Flat shapes, no outlines.
 */

type Rect = { x: number; y: number; width: number; height: number };
type Faces = { top: string; left: string; right: string };

export type CrateKit = {
  id: string;
  subject: string;
  title: string;
  footnote?: string;
  names: Record<Place, { name: string; plural: string; description: string }>;
  thing: {
    /** Drawn around (0, 0), the middle of where it touches the ground. */
    Art: ComponentType<{ rot?: number }>;
    /** The box around that drawing, from (0, 0). */
    box: Rect;
    /** How tall it stands. */
    height: number;
    /** The floor it takes up, a square. */
    cell: number;
  };
  tray: {
    /** Length (u) and width (v). */
    u: number;
    v: number;
    /** How thick the tray looks. */
    rim: number;
    /** Where the ten things stand, from the tray's back corner. */
    slots: { u: number; v: number; rot?: number }[];
    faces: Faces;
    /** The colour of the hollow inside a rim. */
    inner?: string;
    /** The colour of the sealed ends, on a pouch. */
    crimp?: string;
    /** A lid over the things. It vanishes on hover. */
    lid?: Faces & { band: string };
    /** A cart: wheels and a handle. */
    cart?: { wheel: string; hub: string; handle: string };
  };
  stack: {
    cols: number;
    layers: number;
    /** How much taller each layer is. */
    layer: number;
    /** Wooden posts at the corners. */
    posts?: Faces;
    /** A case around everything. It vanishes on hover. */
    box?: Faces & { band: string };
  };
};

const S = 0.7; // trays and stacks are drawn smaller than the things
const BASE = 8; // a cart's wheels lift it
const PAD = 8;

function union(rects: Rect[]): Rect {
  const x0 = Math.min(...rects.map((r) => r.x));
  const y0 = Math.min(...rects.map((r) => r.y));
  const x1 = Math.max(...rects.map((r) => r.x + r.width));
  const y1 = Math.max(...rects.map((r) => r.y + r.height));
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}
const pad = (r: Rect): Rect => ({ x: r.x - PAD, y: r.y - PAD, width: r.width + 2 * PAD, height: r.height + 2 * PAD });
/** In the order the animation hands the pieces over: top-left first. */
const byScreen = (a: PiecePosition, b: PiecePosition) => Math.round(a.y / 8) - Math.round(b.y / 8) || a.x - b.x;

/** A strip across a box, over the top and down the long face. */
function Band({ u0, u1, v0, v1, z0, z1, color }: { u0: number; u1: number; v0: number; v1: number; z0: number; z1: number; color: string }) {
  const m = (u0 + u1) / 2;
  const h = Math.min(6, (u1 - u0) / 4);
  return (
    <>
      <polygon points={`${point(m - h, v0, z1)} ${point(m + h, v0, z1)} ${point(m + h, v1, z1)} ${point(m - h, v1, z1)}`} fill={color} />
      <polygon points={`${point(m - h, v1, z1)} ${point(m + h, v1, z1)} ${point(m + h, v1, z0)} ${point(m - h, v1, z0)}`} fill={color} />
    </>
  );
}

/** Ten standing places in 5 by 2, one cell each. */
export const gridSlots = (cell: number) => Array.from({ length: 10 }, (_, n) => ({ u: (Math.floor(n / 2) + 0.5) * cell, v: ((n % 2) + 0.5) * cell }));

export function crateSet(kit: CrateKit): ItemSet {
  const { thing, tray, stack } = kit;
  const { u: U, v: V, rim: TH } = tray;
  const { box, cell } = thing;
  const lift = tray.cart ? BASE : 0;
  const lidH = tray.lid ? thing.height + 2 : 0;
  const colV = stack.cols * V;

  // One thing at a time, back to front.
  const drawOrder = [...tray.slots].sort((a, b) => a.u + a.v - (b.u + b.v));
  const thingRect = (s: { u: number; v: number }, z: number, dx = 0, dy = 0): Rect => {
    const p = pos(s.u, s.v, z);
    return { x: p.x + box.x + dx, y: p.y + box.y + dy, width: box.width, height: box.height };
  };

  /* The tray, with its wheels if it is a cart, and the box around it. */
  const handle: Rect = { x: pos(-18, V, 0).x, y: -(lift + TH + 22), width: 20, height: 22 };
  const T = pad(union([isoBounds(U, V, lift + TH + lidH), ...tray.slots.map((s) => thingRect(s, TH + lift)), ...(tray.cart ? [handle] : [])]));

  function Tray({ wheels }: { wheels: boolean }) {
    const cart = tray.cart;
    const r = 6;
    const wheel = (x: number, y: number, flip: number) => (
      <g key={`${x},${y}`} transform={`translate(${x} ${y}) matrix(${flip * COS} ${SIN} 0 1 0 0)`}>
        <circle r={r} fill={cart?.wheel} />
        <circle r={2.4} fill={cart?.hub} />
      </g>
    );
    return (
      <>
        {wheels && cart && (
          <polyline
            className="wrapper"
            points={[point(0, V * 0.15, lift + TH + 2), point(-18, V * 0.15, lift + TH + 20), point(-18, V * 0.85, lift + TH + 20), point(0, V * 0.85, lift + TH + 2)].join(" ")}
            fill="none"
            stroke={cart.handle}
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
        <g transform={`translate(0 ${-(wheels ? lift : 0)})`}>
          <Block u={U} v={V} z0={0} z1={TH} {...tray.faces} />
          {tray.inner && <polygon points={`${point(3, 3, TH)} ${point(U - 3, 3, TH)} ${point(U - 3, V - 3, TH)} ${point(3, V - 3, TH)}`} fill={tray.inner} />}
          {tray.crimp &&
            [0, U - 7].map((u) => <polygon key={u} points={`${point(u, 0, TH)} ${point(u + 7, 0, TH)} ${point(u + 7, V, TH)} ${point(u, V, TH)}`} fill={tray.crimp} />)}
          {drawOrder.map((s, i) => {
            const p = pos(s.u, s.v, TH);
            return (
              <g key={i} transform={`translate(${p.x} ${p.y})`}>
                <thing.Art rot={s.rot} />
              </g>
            );
          })}
          {tray.lid && (
            <g className="wrapper">
              <Prism u0={-1} u1={U + 1} v0={-1} v1={V + 1} z0={TH - 3} z1={TH + lidH} top={tray.lid.top} left={tray.lid.left} right={tray.lid.right} />
              <Band u0={-1} u1={U + 1} v0={-1} v1={V + 1} z0={TH - 3} z1={TH + lidH} color={tray.lid.band} />
            </g>
          )}
        </g>
        {wheels && cart && (
          <g className="wrapper">
            {[22, U - 22].map((u) => wheel(pos(u, V, r).x, pos(u, V, r).y, 1))}
            {[14, V - 14].map((v) => wheel(pos(U, v, r).x, pos(U, v, r).y, -1))}
          </g>
        )}
      </>
    );
  }
  const Tens = () => (
    <g transform={`scale(${S}) translate(${-T.x} ${-T.y})`}>
      <Tray wheels />
    </g>
  );

  /* The stack: trays in columns and layers, in the order they are drawn. */
  const topZ = (stack.layers - 1) * stack.layer + TH + Math.max(thing.height, lidH);
  const K = pad(
    union([
      isoBounds(U, colV, topZ),
      ...[0, stack.cols - 1].flatMap((c) => tray.slots.map((s) => thingRect(s, TH, -c * V * COS, c * V * SIN - (stack.layers - 1) * stack.layer))),
    ]),
  );
  const cells = Array.from({ length: stack.cols }, (_, c) => Array.from({ length: stack.layers }, (_, l) => ({ c, l }))).flat();
  const corners: [number, number][] = [
    [-4, -4],
    [U + 1, -4],
    [-4, colV + 1],
    [U + 1, colV + 1],
  ];
  const post = ([u, v]: [number, number], i: number) =>
    stack.posts && <Prism key={i} u0={u} u1={u + 3} v0={v} v1={v + 3} z0={0} z1={stack.layers * stack.layer + TH} top={stack.posts.top} left={stack.posts.left} right={stack.posts.right} />;
  const Stack = () => (
    <g transform={`scale(${S}) translate(${-K.x} ${-K.y})`}>
      {post(corners[0], 0)}
      {cells.map(({ c, l }) => (
        <g key={`${c},${l}`} transform={`translate(${-c * V * COS} ${c * V * SIN - l * stack.layer})`}>
          <Tray wheels={false} />
        </g>
      ))}
      {corners.slice(1).map((p, i) => post(p, i + 1))}
      {stack.box && (
        <g className="wrapper">
          <Prism u0={-3} u1={U + 3} v0={-3} v1={colV + 3} z0={-3} z1={topZ + 3} top={stack.box.top} left={stack.box.left} right={stack.box.right} />
          <Band u0={-3} u1={U + 3} v0={-3} v1={colV + 3} z0={-3} z1={topZ + 3} color={stack.box.band} />
        </g>
      )}
    </g>
  );

  const One = () => (
    <g transform={`translate(${-box.x} ${-box.y})`}>
      <thing.Art />
    </g>
  );

  /* Where the smaller pieces sit inside the bigger one, for the animation. */
  const THINGS_IN_TRAY: PiecePosition[] = tray.slots
    .map((s) => {
      const r = thingRect(s, TH + lift);
      return { x: (r.x - T.x) * S, y: (r.y - T.y) * S, scale: S };
    })
    .sort(byScreen);
  const TRAYS_IN_STACK: PiecePosition[] = cells
    .map(({ c, l }) => ({
      x: (T.x - c * V * COS - K.x) * S,
      y: (T.y + lift + c * V * SIN - l * stack.layer - K.y) * S,
      scale: 1,
    }))
    .sort(byScreen);

  const onesBox = { width: box.width, height: box.height };
  const trayBox = { width: T.width * S, height: T.height * S };
  const stackBox = { width: K.width * S, height: K.height * S };
  const ONES = floorGrid(5, { size: onesBox, offset: { x: box.x, y: box.y + cell / 2 }, foot: { u: cell, v: cell }, height: thing.height }, 10, false);
  const TRAYS = floorGrid(5, { size: trayBox, offset: { x: T.x * S, y: T.y * S }, foot: { u: U * S, v: V * S }, height: thing.height * S }, 8, false);
  const STACKS = floorGrid(3, { size: stackBox, offset: { x: K.x * S, y: K.y * S }, foot: { u: U * S, v: colV * S }, height: topZ * S }, 36, false);

  return {
    id: kit.id,
    subject: kit.subject,
    title: kit.title,
    footnote: kit.footnote,
    ones: {
      componentRef: One,
      ...kit.names.ones,
      positionFn: ONES.position,
      size: onesBox,
      area: ONES.area,
      floor: ONES.floor,
    },
    tens: {
      componentRef: Tens,
      ...kit.names.tens,
      positionFn: TRAYS.position,
      size: trayBox,
      area: TRAYS.area,
      floor: TRAYS.floor,
      zoom: true,
      piecePositions: THINGS_IN_TRAY,
      animateToPieces: assemble(THINGS_IN_TRAY),
    },
    hundreds: {
      componentRef: Stack,
      ...kit.names.hundreds,
      positionFn: STACKS.position,
      size: stackBox,
      area: STACKS.area,
      floor: STACKS.floor,
      zoom: true,
      piecePositions: TRAYS_IN_STACK,
      animateToPieces: assemble(TRAYS_IN_STACK),
    },
  };
}
