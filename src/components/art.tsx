import type { ArtConfig } from "@/items/types";

/** One piece on its own, as an <svg>. */
export function ArtView({ item, className }: { item: ArtConfig; className?: string }) {
  const { componentRef: Piece, size } = item;
  return (
    <svg viewBox={`0 0 ${size.width} ${size.height}`} className={`art ${className ?? ""}`} aria-hidden="true" focusable="false">
      <Piece />
    </svg>
  );
}
