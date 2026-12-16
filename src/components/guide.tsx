"use client";

import { useCharacter } from "./character";

/**
 * The chosen character at the bottom left, saying what to do in comic speech
 * bubbles: one or more `lines`, side by side, read left to right; and a
 * passing `aside` (a nudge) after them. A bubble pops in when its words
 * change. With no lines the character just waits, quiet.
 */
export function Guide({ lines, aside = null }: { lines: readonly string[]; aside?: string | null }) {
  const character = useCharacter();
  return (
    <aside className="guide" aria-label={`${character.name} says`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={character.face.src} alt="" className="guide-face" />
      <div className="guide-bubbles" role="status" aria-live="polite">
        {lines.map((line, i) => (
          // Keyed by the words: new words pop in again; the same words stay put.
          <p key={`${i} ${line}`} className="guide-bubble" style={{ animationDelay: `${i * 0.35}s` }}>
            {line}
          </p>
        ))}
        {aside && (
          <p key={aside} className="guide-bubble guide-aside">
            {aside}
          </p>
        )}
      </div>
    </aside>
  );
}

/** The chosen character saying hello, on the main menu: they pop up again, with their name, when another is picked. */
export function BuddyHello() {
  const character = useCharacter();
  return <Guide lines={[`Hi, I am ${character.name}, your buddy in this game!`, "Pick a game!"]} />;
}
