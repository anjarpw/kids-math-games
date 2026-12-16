import Link from "next/link";
import { CharacterPicker } from "./character";
import { ScaleButtons } from "./scale-buttons";

/**
 * The top left of a game, said plainly: back to the main menu, and back to
 * this game's levels, if it has any; and who cheers the player on.
 */
export function GameNav({ game, levels = true }: { game: string; levels?: boolean }) {
  return (
    <nav className="game-nav" aria-label="Menus">
      <CharacterPicker />
      <ScaleButtons />
      <Link href="/" className="back home">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M3 11 12 3l9 8v10h-6v-6H9v6H3Z" fill="currentColor" />
        </svg>
        Menu
      </Link>
      {levels && (
        <Link href={`/${game}/`} className="back" aria-label="Back to the levels">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M14.5 5 7.5 12l7 7" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back
        </Link>
      )}
    </nav>
  );
}
