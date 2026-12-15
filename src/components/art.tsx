import { LiveSvg } from "@/items/3d/piece-image";
import type { ArtConfig } from "@/items/types";
import { Breakdown } from "./breakdown";

/**
 * One piece on its own, drawn live in 3D, unless `still`: pieces flying about
 * in animations, or under a finger, are still pictures. With `part`, the
 * smaller kind of piece it is made of, it changes back and forth into ten of
 * them, as a legend.
 */
export function ArtView({ item, className, still = false, part }: { item: ArtConfig; className?: string; still?: boolean; part?: ArtConfig }) {
  const { componentRef: Piece, size } = item;
  const viewBox = `0 0 ${size.width} ${size.height}`;
  if (still)
    return (
      <svg viewBox={viewBox} className={`art ${className ?? ""}`} aria-hidden="true" focusable="false">
        <Piece />
      </svg>
    );
  return (
    <LiveSvg viewBox={viewBox} className={`art ${className ?? ""}`} style={{ aspectRatio: `${size.width} / ${size.height}` }} aria-hidden="true" focusable="false">
      {part ? <Breakdown whole={item} part={part} /> : <Piece />}
    </LiveSvg>
  );
}
