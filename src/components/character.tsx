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

/** The rainbow's bands, outside in. */
const BANDS = ["#ff5b6e", "#ffa94d", "#ffd84d", "#6fd58a", "#5bb4ff", "#a98bff"];

/** A puffy cloud, 120 by 60. */
function Cloud({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 120 60" className={className} aria-hidden="true">
      <path d="M14 58a14 14 0 0 1 2-28 20 20 0 0 1 34-14 24 24 0 0 1 42 6 18 18 0 0 1 18 36Z" fill="#fff" stroke="#e3d6ef" strokeWidth="2" />
    </svg>
  );
}

/**
 * The chosen character, big, for the cheer splash, in a frame of their
 * theme's: the cat and Haskell look out of a car window; Kinara and Queen sit
 * in the clouds under a rainbow.
 */
export function CharacterPortrait() {
  const character = useCharacter();
  // eslint-disable-next-line @next/next/no-img-element -- a static export: no image optimizer
  const photo = <img src={character.picture.src} alt="" className="portrait-photo" />;
  if (themeOf(character.id) === "pink")
    return (
      <div className="cat portrait portrait-cloud">
        <svg viewBox="0 0 200 104" className="portrait-rainbow" aria-hidden="true">
          {BANDS.map((colour, i) => (
            <path key={colour} d={`M${8 + i * 9} 100a${92 - i * 9} ${92 - i * 9} 0 0 1 ${184 - i * 18} 0`} fill="none" stroke={colour} strokeWidth="9.5" />
          ))}
        </svg>
        {photo}
        <Cloud className="portrait-puff portrait-puff-left" />
        <Cloud className="portrait-puff portrait-puff-right" />
      </div>
    );
  return (
    <div className="cat portrait portrait-car">
      <span className="portrait-mirror" aria-hidden="true" />
      <div className="portrait-window">{photo}</div>
      <div className="portrait-door" aria-hidden="true">
        <span className="portrait-handle" />
      </div>
    </div>
  );
}

/** All four to pick from, side by side, the chosen one marked: for the main menu. */
export function CharacterRow() {
  const character = useCharacter();
  return (
    <div className="character-row" role="radiogroup" aria-label="Pick a character">
      {CHARACTERS.map((c) => (
        <button key={c.id} type="button" role="radio" aria-checked={c.id === character.id} className="character-choice" onClick={() => choose(c.id)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={c.face.src} alt="" />
          <span>{c.name}</span>
        </button>
      ))}
    </div>
  );
}

/** The button at the top left of a game: the character's face; pressed, the four to pick from. */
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
