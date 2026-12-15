"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { checkGuess, COUNTING_TITLE, MAX_DIGITS } from "@/game/counting";
import { randomTarget, type Names, type Verdict } from "@/game/stocking";
import { findRange, type RangeId } from "@/game/ranges";
import { DEFAULT_ITEM_SET, type ItemSet } from "@/items";
import { PLACES } from "@/items/types";
import { Cat, ConfettiShower, makeConfetti, type Confetti } from "./celebration";
import { TableScene } from "./table-scene";
import "./game.css";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] as const;

/** The counting game in one number range: look at the table, then type how many. Random, so browser only. */
export function CountingGame({ rangeId, items = DEFAULT_ITEM_SET }: { rangeId: RangeId; items?: ItemSet }) {
  const range = findRange(rangeId)!;
  const names = useMemo(
    () => Object.fromEntries(PLACES.map((p) => [p, { one: items[p].name, many: items[p].plural }])) as Names,
    [items],
  );

  const [target, setTarget] = useState(() => randomTarget(range));
  const [typed, setTyped] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [confetti, setConfetti] = useState<Confetti | null>(null);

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
    if (result.solved) setConfetti(makeConfetti());
  }

  function newRound() {
    setConfetti(null);
    setTarget(randomTarget(range, target));
    setTyped("");
    setVerdict(null);
  }

  // The keyboard works too: digits, Backspace, and Enter to check or go on.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") erase();
      else if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) (solved ? newRound : submit)();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <main className="game play">
      <header>
        <Link href="/counting/" className="back">
          {range.min} to {range.max}
        </Link>
        <h1 className="title">{COUNTING_TITLE}</h1>
      </header>

      <div className="board board-table">
        <TableScene items={items} target={target} />
      </div>

      <div className="cheer">
        {solved && <Cat />}
        <p className={`message${solved ? " message-solved" : ""}`} role="status">
          {solved ? `Meow! ${verdict?.message}` : (verdict?.message ?? "How many? Count the chocolate!")}
        </p>
      </div>

      <div className="controls">
        <output className={`answer${solved ? " answer-solved" : ""}`} aria-label="Your number">
          {typed || "?"}
        </output>

        <div className="keypad">
          {KEYS.map((k) => (
            <button key={k} type="button" className="key" disabled={solved} onClick={() => press(k)}>
              {k}
            </button>
          ))}
        </div>

        <div className="actions">
          {solved ? (
            <button type="button" className="primary" onClick={newRound}>
              Next number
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

      {solved && confetti && <ConfettiShower pieces={confetti} />}
    </main>
  );
}
