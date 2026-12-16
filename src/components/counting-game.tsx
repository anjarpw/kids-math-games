"use client";

import { GameNav } from "./game-nav";
import { Guide } from "./guide";
import { useEffect, useMemo, useState } from "react";
import { checkGuess, MAX_DIGITS } from "@/game/counting";
import { randomTarget, split, type Names, type Verdict } from "@/game/stocking";
import { findRange, type RangeId } from "@/game/ranges";
import type { ItemSet } from "@/items";
import { PLACES } from "@/items/types";
import { SolvedSplash } from "./cheer-splash";
import { FinishSplash } from "./finish-splash";
import { TurnBadge } from "./turn-badge";
import { useSession } from "./use-session";
import { Legend } from "./table-scene";
import { StockScene } from "./stock-scene";
import { NumberParts, PieceCounts } from "./number-parts";
import "./game.css";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] as const;

/** The counting game in one number range: look at the table, then type how many. Random, so browser only. */
export function CountingGame({ rangeId, items: chosen }: { rangeId: RangeId; items?: ItemSet }) {
  const range = findRange(rangeId)!;
  const session = useSession(chosen);
  const { items } = session;
  const names = useMemo(
    () => Object.fromEntries(PLACES.map((p) => [p, { one: items[p].name, many: items[p].plural }])) as Names,
    [items],
  );

  const [target, setTarget] = useState(() => randomTarget(range));
  // The pieces for it: kept the same until the number changes, so the scene is not built again on every key.
  const counts = useMemo(() => split(target), [target]);
  const [typed, setTyped] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [points, setPoints] = useState(0);

  const solved = verdict?.solved ?? false;

  function press(digit: string) {
    if (solved) return;
    setVerdict(null);
    // No leading zeros: "0" then "5" is just 5.
    setTyped((t) => (t.length >= MAX_DIGITS ? t : t === "0" ? digit : t + digit));
  }

  function erase() {
    if (solved) return;
    setVerdict(null);
    setTyped((t) => t.slice(0, -1));
  }

  function submit() {
    if (solved) return;
    const result = checkGuess(target, typed === "" ? null : Number(typed), names);
    setVerdict(result);
    if (result.solved) {
      setPoints(session.solve());
    } else {
      session.miss();
    }
  }

  function newRound() {
    setTarget(randomTarget(range, target));
    setTyped("");
    setVerdict(null);
  }

  function next() {
    if (session.lastTurn) return session.advance();
    session.advance();
    newRound();
  }

  function playAgain() {
    session.restart();
    newRound();
  }

  // The keyboard works too: digits, Backspace, and Enter to check or go on.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (session.finished || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") erase();
      else if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) (solved ? next : submit)();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    // data-still: the 3D camera stays at rest, not swinging with the mouse.
    <main className="game play" data-still>
      <header>
        <GameNav game="counting" />
        <h1 className="title">Count the {items.subject}</h1>
        <TurnBadge turn={session.turn} score={session.score} level={`${range.min} to ${range.max}`} />
      </header>

      {/* The pieces for the number in 3D, set out as on the stocking tray (see arrangement.ts), the camera fitted round them. */}
      <div className="board board-table">
        <div className="table-3d" role="img" aria-label={`The ${items.subject}, lying on a table. Count them.`}>
          <StockScene items={items} counts={counts} />
        </div>
      </div>

      {/* What to do, said by the chosen character; the cheer for a right answer is the splash. */}
      <Guide lines={solved ? [] : [verdict?.message ?? `How many? Count the ${items.subject}!`]} />

      <div className="controls">
        {/* The legend: what each piece is worth, here in the column with the answer. */}
        <Legend items={items} places={range.places} />
        <output className={`answer${solved ? " answer-solved" : ""}`} aria-label="Your number">
          {typed || "?"}
        </output>

        {solved ? (
          // Right: what the number is made of, in place of the keys.
          <div className="solved-parts">
            <NumberParts target={target} places={range.places} />
            <PieceCounts items={items} target={target} places={range.places} />
          </div>
        ) : (
          <div className="keypad">
            {KEYS.map((k) => (
              <button key={k} type="button" className="key" onClick={() => press(k)}>
                {k}
              </button>
            ))}
          </div>
        )}

        <div className="actions">
          {solved ? (
            <button type="button" className="primary" onClick={next}>
              {session.lastTurn ? "Finish" : "Next number"}
            </button>
          ) : (
            <>
              <button type="button" className="secondary" onClick={erase} disabled={typed === ""} aria-label="Erase the last digit">
                Erase
              </button>
              <button type="button" className="primary" onClick={submit}>
                Check
              </button>
            </>
          )}
        </div>
      </div>

      {solved && !session.finished && (
        <SolvedSplash message={verdict?.message ?? ""} points={points} next={session.lastTurn ? "Finish" : "Next number"} onNext={next}>
          <NumberParts target={target} places={range.places} />
          <PieceCounts items={items} target={target} places={range.places} />
        </SolvedSplash>
      )}

      {session.finished && <FinishSplash score={session.score} onAgain={playAgain} menuHref="/counting/" />}
    </main>
  );
}
