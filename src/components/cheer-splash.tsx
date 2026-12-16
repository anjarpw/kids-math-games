"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CharacterPortrait, useCharacter } from "./character";
import {
  ConfettiShower,
  makeConfetti,
  type Confetti,
} from "./celebration";

/**
 * A big cheer over the page: the page shaded behind it, the chosen character
 * big, and what they say in a big speech balloon, with buttons at the bottom of the
 * balloon. The main button gets the focus, so Enter presses it.
 */
export function CheerSplash({
  title,
  children,
  actions,
  confetti,
}: {
  title: string;
  children: ReactNode;
  actions: ReactNode;
  confetti: number;
}) {
  const id = useId();
  // Made once, when the splash opens: confetti is random.
  const [pieces] = useState<Confetti>(() => makeConfetti(confetti));
  const box = useRef<HTMLDivElement>(null);
  useEffect(
    () => box.current?.querySelector<HTMLElement>(".actions .primary")?.focus(),
    [],
  );

  return (
    <div
      className="cheer-splash"
      role="dialog"
      aria-modal="true"
      aria-labelledby={id}
    >
      <ConfettiShower pieces={pieces} />
      <div className="cheer-splash-card">
        <CharacterPortrait />
        <div ref={box} className="balloon">
          <h2 id={id} className="title">
            {title}
          </h2>
          {children}
          <div className="actions">{actions}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * The cheer for a number got right: what the cat says, the stars it earned,
 * anything more to show (`children`), and the button on to the next one.
 */
export function SolvedSplash({
  message,
  points,
  next,
  onNext,
  children,
}: {
  message: string;
  points: number;
  next: string;
  onNext: () => void;
  children?: ReactNode;
}) {
  const { cheer } = useCharacter();
  return (
    <CheerSplash
      title={cheer}
      confetti={70}
      actions={
        <button type="button" className="primary" onClick={onNext}>
          {next}
        </button>
      }
    >
      <p className="balloon-text">{message}</p>
      {children}
      <p
        className="balloon-points"
        aria-label={`${points} ${points === 1 ? "star" : "stars"}`}
      >
        +{points} ★
      </p>
    </CheerSplash>
  );
}
