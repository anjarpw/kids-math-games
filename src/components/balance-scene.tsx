import { useMemo, useRef, type CSSProperties } from "react";
import { CameraPad, framedView, useCamera, useClearArea, useGlidingView, viewOf } from "./camera";
import { Euler, Vector3 } from "three";
import { LiveSvg, PieceImage } from "@/items/3d/piece-image";
import { COS, SIN } from "@/items/3d/core";
import { modelRect } from "@/items/3d/registry";
import { arrangedPieces } from "@/items/arrangement";
import { BALANCE_GAP, balanceArrangementFor } from "@/items/balance-arrangement";
import type { ItemSet } from "@/items";
import type { Place } from "@/items/types";
import type { Puzzle } from "@/game/balance";
import { split } from "@/game/stocking";
import { HoverParts, partOf } from "./breakdown";

/*
 * Model units: the scale is laid out in 3D, X across it, Z towards the
 * viewer, Y up, and each part is shown where the camera sees it.
 */

/** Degrees the scale and its pieces are turned from the ground's own axes; at 45 they would face the screen square on. */
const FRAME = 35;
const F = (FRAME * Math.PI) / 180;
/** The scale's parts are built square to the screen, so they turn the rest of the way. */
const PART_TURN = FRAME - 45;

const PAD = 22; // inside a tray, round its pieces
const GAUGE_GAP = 210; // between the trays, where the gauge stands
const SIDE = 36; // the body past the trays, at the sides
const BACK = 30; // and behind them
const FRONT = 64; // and in front of them, where the displays are
const BODY = 80; // how tall the body is
const STEM = 40; // how much of a tray's stem shows over the body
const TRAY_Y = BODY + STEM + 6; // the top of a tray's floor
const DIP = 16; // how far a tray goes down at most
const NEEDLE_MAX = 55; // degrees the needle leans at most
const GAUGE = { width: 186, depth: 60, height: 270, dialY: 182, radius: 74 };
const SCREEN_H = 56;
const DIGIT = 40;
const PITCH = 30;
/** The key is drawn bigger than the pieces in the trays, so its labels can be read. */

/** Where a point of the scale shows on screen, in drawing units. */
function onScreen(X: number, Z: number, Y: number) {
  const u = X * Math.cos(F) + Z * Math.sin(F);
  const v = -X * Math.sin(F) + Z * Math.cos(F);
  return { x: (u - v) * COS, y: (u + v) * SIN - Y };
}

/**
 * A piece in a tray: where its model's origin is, from the back-left corner
 * of the tray's room (X across, Z towards the viewer), how high it stands
 * (rise), and how it is turned about the upright (yaw) and tipped about its
 * own across line (tilt), in degrees.
 */
type Spot = { key: string; place: Place; X: number; Z: number; rise: number; yaw: number; tilt: number };

/**
 * A tray's room and where pieces go in it, set out as balance-arrangement.ts
 * says, at the pieces' own size. The room is as big as the
 * most of each place it can hold, set out that way; fewer pieces stand in
 * its middle.
 */
function arrangedRoom(items: ItemSet, most: Record<Place, number>) {
  const arrangement = balanceArrangementFor(items);
  const full = arrangedPieces(items, most, arrangement, BALANCE_GAP).box;
  // A square room, as wide as it is deep, so the trays are square: the pieces in its middle.
  const side = Math.max(full?.size.x ?? 0, full?.size.z ?? 0);
  const width = side;
  const depth = side;
  const height = full?.size.y ?? 0;

  /** Where the pieces go: for a number, or for so many of each place, which may be more than nine. */
  function lay(value: number | Record<Place, number>, name: string): Spot[] {
    const { pieces, box } = arrangedPieces(items, typeof value === "number" ? split(value) : value, arrangement, BALANCE_GAP);
    if (!box) return [];
    // In the middle of the room.
    const dx = (width - box.size.x) / 2 - box.refPosition.x;
    const dz = (depth - box.size.z) / 2 - box.refPosition.z;
    return pieces.map(({ place, n, matrix }) => {
      const at = new Vector3().setFromMatrixPosition(matrix);
      const turn = new Euler().setFromRotationMatrix(matrix, "YXZ");
      return {
        key: `${name}-${place}-${n}`,
        place,
        X: at.x + dx,
        Z: at.z + dz,
        rise: at.y - box.refPosition.y,
        yaw: (turn.y * 180) / Math.PI,
        tilt: (turn.x * 180) / Math.PI,
      };
    });
  }
  return { width, depth, height, lay };
}

/** How near the camera on the scale starts: zoomed in. */
const START_ZOOM = 1.5;
/** As near as the camera's + goes (see camera.tsx). */
const CAMERA_MAX_ZOOM = 3;

/** How heavy one side is against the other: from -1 (the right is much heavier) to 1, and 0 when they match. */
function lean(left: number, right: number) {
  if (left === right) return 0;
  const share = Math.min(1, Math.abs(left - right) / Math.max(left, right));
  return Math.sign(left - right) * (0.4 + 0.6 * share);
}

/**
 * A part of the scale, its origin at (X, Z, Y). Inside a riding tray it
 * takes the tray's height (--lift) from there, so it says none of its own.
 */
function Part({
  id,
  X,
  Z,
  Y,
  own = true,
  style,
}: {
  id: string;
  X: number;
  Z: number;
  Y: number;
  own?: boolean;
  style?: CSSProperties;
}) {
  const r = modelRect(id);
  const at = onScreen(X, Z, Y);
  return (
    <g
      style={
        {
          transform: `translate(${at.x + r.x}px, ${at.y + r.y}px)`,
          "--turn": PART_TURN,
          ...(own ? { "--lift": Y } : {}),
          ...style,
        } as CSSProperties
      }
    >
      <PieceImage id={id} scale={1} />
    </g>
  );
}

/**
 * The pieces in a tray, turned to line up with it, each at its own size (the
 * arrangement's), standing, turned and tipped where the arrangement puts it.
 * Their parts, on hover, turn with them.
 */
function Pieces({
  items,
  spots,
  x,
  z,
  className,
}: {
  items: ItemSet;
  spots: Spot[];
  x: number;
  z: number;
  className?: string;
}) {
  return (
    <>
      {spots.map(({ key, place, X, Z, rise, yaw, tilt }) => {
        const { id, scale } = items[place].model;
        const r = modelRect(id);
        const at = onScreen(x + X, z + Z, TRAY_Y + rise);
        return (
          <g
            key={key}
            className={`balance-piece ${className ?? ""}`}
            data-pivot={`${-r.x} ${-r.y}`}
            style={
              {
                transform: `translate(${at.x + r.x}px, ${at.y + r.y}px)`,
                "--turn": FRAME + yaw,
                "--tilt": tilt,
                "--rise": rise,
              } as CSSProperties
            }
          >
            {/* The piece's own picture is drawn at `scale`: back to its full size, as the arrangement has it. */}
            <g transform={`scale(${1 / scale})`}>
              <HoverParts item={items[place]} part={partOf(items, place)} />
            </g>
          </g>
        );
      })}
    </>
  );
}

/** A display on the front of the body: a number in glowing digits, right-aligned; an "add" one in yellow, with a plus. */
function Display({
  X,
  Z,
  value,
  kind,
}: {
  X: number;
  Z: number;
  value: number;
  kind: "plain" | "add";
}) {
  const cells = kind === "add" ? 4 : 3;
  const width = cells * PITCH + 26;
  const y = (BODY - SCREEN_H) / 2;
  const text = String(value).padStart(3, "_");
  const chars = kind === "add" ? ["+", ...text] : [...text];
  return (
    <>
      <Part id={`balance/screen/${width}/${SCREEN_H}`} X={X} Z={Z} Y={y} />
      {chars.map((ch, i) => (
        <Part
          key={i}
          id={`balance/digit/${DIGIT}/${kind}/${ch}`}
          X={X + (i - (cells - 1) / 2) * PITCH}
          Z={Z + 5}
          Y={y + SCREEN_H / 2}
        />
      ))}
    </>
  );
}

/**
 * A modern scale in 3D. The left tray holds the bigger number. The right
 * tray is wider: one part holds the smaller number, which stays, and the
 * other, on a yellow mat, holds what the player adds. The heavier side goes
 * down a little, and the needle on the dial in the middle leans to it,
 * standing straight up, on the green, when the sides weigh the same. A
 * display under each part shows how many it holds. The key on the left says
 * what each piece is worth.
 *
 * The scale and its pieces are turned a little from the screen, all the same
 * way, so the pieces stand square in the trays.
 */
export function BalanceScene({
  items,
  puzzle,
  adding,
  counts,
  room: most,
  left,
}: {
  items: ItemSet;
  puzzle: Puzzle;
  /** What the left tray holds, so many of each place: the puzzle's left number, maybe with a ten unpacked into ones. Its weight is the same. */
  left: Record<Place, number>;
  adding: number;
  /** What the player added, so many of each place: a broken-up piece can leave more than nine. */
  counts: Record<Place, number>;
  /** The most of each place a tray has room for. */
  room: Record<Place, number>;
}) {
  const room = useMemo(() => arrangedRoom(items, most), [items, most]);

  const depth = room.depth + 2 * PAD;
  const leftW = room.width + 2 * PAD;
  const rightX = leftW + GAUGE_GAP;
  const rightW = 2 * room.width + 3 * PAD;
  const divide = PAD + room.width + PAD / 2; // where the right tray's mat starts
  const total = rightX + rightW;
  const gaugeX = leftW + GAUGE_GAP / 2;
  const gaugeZ = depth / 2;
  const tallest = room.height;

  // On screen: everything the scale can reach, and the key to its left.
  const corners = [];
  for (const [x0, x1, z0, z1, y0, y1] of [
    [-SIDE, total + SIDE, -BACK, depth + FRONT, 0, BODY],
    [0, total, 0, depth, TRAY_Y - DIP, TRAY_Y + DIP + tallest],
    [
      gaugeX - GAUGE.width / 2,
      gaugeX + GAUGE.width / 2,
      gaugeZ - GAUGE.depth / 2,
      gaugeZ + GAUGE.depth / 2,
      BODY,
      BODY + GAUGE.height,
    ],
  ]) {
    for (const X of [x0, x1])
      for (const Z of [z0, z1])
        for (const Y of [y0, y1]) corners.push(onScreen(X, Z, Y));
  }
  const MARGIN = 40;
  const sx0 = Math.min(...corners.map((c) => c.x)) - MARGIN;
  const sx1 = Math.max(...corners.map((c) => c.x)) + MARGIN;
  const sy0 = Math.min(...corners.map((c) => c.y)) - MARGIN;
  const sy1 = Math.max(...corners.map((c) => c.y)) + MARGIN;
  const camera = useCamera(START_ZOOM);
  const full = { x: sx0, y: sy0, width: sx1 - sx0, height: sy1 - sy0 };
  // The scene fills the screen, behind the title and the controls: the scale is framed in the part nothing stands over.
  const viewRef = useRef<HTMLDivElement>(null);
  const area = useClearArea(viewRef, false);
  // The camera moves smoothly to where the buttons, the wheel or a drag send it.
  const viewBox = useGlidingView(area ? framedView(full, area, camera.camera, full, CAMERA_MAX_ZOOM) : viewOf(full, camera.camera));

  const weight = lean(puzzle.left, puzzle.right + adding);
  // The heavier side goes down; on screen, lower by dy is lower by dy in 3D.
  const drop = weight * DIP;
  const riding = (dy: number) =>
    ({
      transform: `translateY(${dy}px)`,
      "--lift": TRAY_Y - dy,
    }) as CSSProperties;
  const reading = weight > 0 ? "left" : weight < 0 ? "right" : null;

  return (
    // Zoomed in on the scale; drag or the arrows to move about it, the wheel or − and + to zoom.
    <div ref={viewRef} className="balance-view" {...camera.dragHandlers(full)}>
      <LiveSvg
        className="balance-scene"
        // Nearly flat, so the piles in the trays stand straight.
        data-flat
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`A scale. The left tray holds ${puzzle.left}. The right tray holds ${puzzle.right}, and ${adding} you added. ${reading ? `The needle leans to the ${reading}: that side is heavier.` : "The needle points straight up: they weigh the same."}`}
      >
        {/* The scale keeps to its own room, clear of the key. */}
        <g
          data-group="scale"
          data-room={`${sx0} ${sy0} ${sx1 - sx0} ${sy1 - sy0}`}
        >
          <Part
            id={`balance/body/${-SIDE}/${Math.round(total + SIDE)}/${-BACK}/${Math.round(depth + FRONT)}/${BODY}`}
            X={0}
            Z={0}
            Y={0}
          />
          <Part
            id={`balance/gauge/${GAUGE.width}/${GAUGE.depth}/${GAUGE.height}/${GAUGE.dialY}/${GAUGE.radius}`}
            X={gaugeX}
            Z={gaugeZ}
            Y={BODY}
          />
          <Part
            id={`balance/needle/${Math.round(GAUGE.radius * 0.8)}`}
            X={gaugeX}
            Z={gaugeZ + GAUGE.depth / 2 + 2}
            Y={BODY + GAUGE.dialY}
            style={
              {
                "--spin": weight * NEEDLE_MAX,
                transition: "--spin 0.9s cubic-bezier(0.3, 1.3, 0.5, 1)",
              } as CSSProperties
            }
          />
          <Display
            X={PAD + room.width / 2}
            Z={depth + FRONT}
            value={puzzle.left}
            kind="plain"
          />
          <Display
            X={rightX + PAD + room.width / 2}
            Z={depth + FRONT}
            value={puzzle.right}
            kind="plain"
          />
          <Display
            X={rightX + divide + PAD / 2 + room.width / 2}
            Z={depth + FRONT}
            value={adding}
            kind="add"
          />

          <g className="balance-box" style={riding(drop)}>
            <Part
              id={`balance/tray/${Math.round(leftW)}/${Math.round(depth)}/0/${STEM + 20}`}
              X={0}
              Z={0}
              Y={TRAY_Y}
              own={false}
            />
            <Pieces
              items={items}
              spots={room.lay(left, "left")}
              x={PAD}
              z={PAD}
            />
          </g>
          <g className="balance-box" style={riding(-drop)}>
            <Part
              id={`balance/tray/${Math.round(rightW)}/${Math.round(depth)}/${Math.round(divide)}/${STEM + 20}`}
              X={rightX}
              Z={0}
              Y={TRAY_Y}
              own={false}
            />
            <Pieces
              items={items}
              spots={room.lay(puzzle.right, "fixed")}
              x={rightX + PAD}
              z={PAD}
            />
            <Pieces
              items={items}
              spots={room.lay(counts, "added")}
              x={rightX + divide + PAD / 2}
              z={PAD}
              className="balance-piece-added"
            />
          </g>
        </g>
      </LiveSvg>
      <CameraPad control={camera} className="balance-camera" />
    </div>
  );
}
