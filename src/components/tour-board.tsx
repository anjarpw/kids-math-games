import type { CSSProperties } from "react";
import { COS, SIN } from "@/items/3d/core";
import { LiveSvg, PieceImage } from "@/items/3d/piece-image";
import { modelRect } from "@/items/3d/registry";
import { PITCH, type Look } from "@/items/3d/tour";
import { TOKENS, type TokenKind } from "@/items/3d/tour-tokens";

const NUMBERS = Array.from({ length: 100 }, (_, i) => i + 1);
const tileId = (n: number, look: Look) => `tour/tile/${n}/${look}`;
const tokenId = (kind: TokenKind) => `tour/token/${kind}`;
/** How big a token is on the board: small, so the number in the corner of its cell shows. */
const TOKEN_SCALE = 0.55;

/** Where a cell's middle is drawn: ten to a row, 1 to 10 at the back, rows going forward. */
function spot(n: number) {
  const row = Math.floor((n - 1) / 10);
  const col = (n - 1) % 10;
  return { x: col * PITCH * Math.SQRT2 * COS, y: row * PITCH * Math.SQRT2 * SIN };
}

/**
 * The hundred board, drawn live in 3D: a flat grid of ten rows of ten
 * numbered cells, 1 to 10 at the back, 91 to 100 at the front. Cells may
 * light up (`look`), and a token may stand in one, turned `facing` degrees
 * from facing right (90 is away, up the board). With a `label`, it is a
 * picture the page describes; without, only decoration.
 */
export function TourBoard({
  className,
  label,
  look = () => "plain",
  token = null,
  kind = "pawn",
  facing = 0,
  glide = true,
  still = false,
}: {
  className?: string;
  label?: string;
  look?: (n: number) => Look;
  token?: number | null;
  kind?: TokenKind;
  facing?: number;
  /** Whether the token slides to its cell; not through the portal at a row's end. */
  glide?: boolean;
  /** A camera that stays put, whatever the pointer does. */
  still?: boolean;
}) {
  const r = modelRect(tileId(1, "plain"));
  const t = modelRect(tokenId(kind));
  const last = spot(100);
  // Room above the back row for the tallest token, whichever is chosen, so the board does not move when it changes.
  const top = Math.min(r.y, ...TOKENS.map((k) => modelRect(tokenId(k)).y * TOKEN_SCALE));
  const viewBox = `${r.x} ${top} ${last.x + r.width} ${last.y + r.y + r.height - top}`;
  const at = token === null ? null : spot(token);
  return (
    <LiveSvg
      viewBox={viewBox}
      className={className}
      preserveAspectRatio="xMidYMid meet"
      data-still={still || undefined}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true, focusable: false })}
    >
      {NUMBERS.map((n) => {
        const s = spot(n);
        return (
          <g key={n} data-tile={n} transform={`translate(${s.x + r.x} ${s.y + r.y})`}>
            <PieceImage id={tileId(n, look(n))} scale={1} />
          </g>
        );
      })}
      {at && (
        <g
          data-tile={token}
          className="tour-token"
          style={{ transform: `translate(${at.x + t.x * TOKEN_SCALE}px, ${at.y + t.y * TOKEN_SCALE}px)`, transition: glide ? undefined : "transform 0s, --turn 0.25s", "--turn": facing } as CSSProperties}
        >
          <PieceImage id={tokenId(kind)} scale={TOKEN_SCALE} />
        </g>
      )}
    </LiveSvg>
  );
}

/** A token on its own, drawn live: for choosing one. */
export function TokenIcon({ kind, className }: { kind: TokenKind; className?: string }) {
  const r = modelRect(tokenId(kind));
  return (
    <LiveSvg viewBox={`${r.x} ${r.y} ${r.width} ${r.height}`} className={className} style={{ aspectRatio: `${r.width} / ${r.height}` }} aria-hidden="true" focusable="false">
      <g transform={`translate(${r.x} ${r.y})`}>
        <PieceImage id={tokenId(kind)} scale={1} />
      </g>
    </LiveSvg>
  );
}
