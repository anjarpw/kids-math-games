"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import cat from "@/characters/cat.webp";
import catFace from "@/characters/cat-face.webp";
import haskell from "@/characters/haskell.webp";
import haskellFace from "@/characters/haskell-face.webp";
import kinara from "@/characters/kinara.webp";
import kinaraFace from "@/characters/kinara-face.webp";
import queen from "@/characters/queen.webp";
import queenFace from "@/characters/queen-face.webp";
import { CHARACTER_KEY as KEY, themeOf } from "./character-theme";

/*
 * Who cheers the player on: the cat, or Haskell, Kinara or Queen. Picked with
 * the button at the top left of every game, and kept for next time.
 */

type Picture = { src: string };
/** The app's colours follow the chosen character: see character-theme.ts and globals.css. */
export type Character = { id: string; name: string; cheer: string; picture: Picture; face: Picture };

export const CHARACTERS: readonly Character[] = [
  { id: "cat", name: "Cat", cheer: "Meow!", picture: cat, face: catFace },
  { id: "haskell", name: "Haskell", cheer: "Yay!", picture: haskell, face: haskellFace },
  { id: "kinara", name: "Kinara", cheer: "Hooray!", picture: kinara, face: kinaraFace },
  { id: "queen", name: "Queen", cheer: "Woohoo!", picture: queen, face: queenFace },
];

const CHANGED = "character-changed";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const read = () => localStorage.getItem(KEY) ?? CHARACTERS[0].id;

/** The character chosen, the cat until one is picked. */
export function useCharacter(): Character {
  const id = useSyncExternalStore(subscribe, read, () => CHARACTERS[0].id);
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

function choose(id: string) {
  localStorage.setItem(KEY, id);
  document.documentElement.dataset.theme = themeOf(id);
  window.dispatchEvent(new Event(CHANGED));
}

/** The chosen character, big, for the cheer splash. */
export function CharacterPortrait() {
  const character = useCharacter();
  // eslint-disable-next-line @next/next/no-img-element -- a static export: no image optimizer
  return <img src={character.picture.src} alt="" className="cat character" />;
}

/** The button at the top left: the character's face; pressed, the four to pick from. */
export function CharacterPicker() {
  const character = useCharacter();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Closes on a press anywhere else, or Escape.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <div ref={box} className="character-pick">
      <button type="button" className="character-button" aria-haspopup="true" aria-expanded={open} aria-label={`Character: ${character.name}. Change`} onClick={() => setOpen(!open)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={character.face.src} alt="" />
      </button>
      {open && (
        <div className="character-menu" role="group" aria-label="Pick a character">
          {CHARACTERS.map((c) => (
            <button
              key={c.id}
              type="button"
              className="character-choice"
              aria-pressed={c.id === character.id}
              onClick={() => {
                choose(c.id);
                setOpen(false);
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.face.src} alt="" />
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
