import { LiveSvg } from "@/items/3d/piece-image";
import type { ArtConfig } from "@/items/types";

/**
 * One piece on its own. It turns to face the pointer, unless `still`: pieces
 * flying about in animations, or under a finger, are still pictures.
 */
export function ArtView({ item, className, still = false }: { item: ArtConfig; className?: string; still?: boolean }) {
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
      <Piece />
    </LiveSvg>
  );
}
