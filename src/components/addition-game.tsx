"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { checkSum, randomSum } from "@/game/addition";
import { MAX_DIGITS } from "@/game/counting";
import type { Names, Verdict } from "@/game/stocking";
import { findRange, type RangeId } from "@/game/ranges";
import type { ItemSet } from "@/items";
import { PLACES } from "@/items/types";
import { Cat, ConfettiShower, makeConfetti, type Confetti } from "./celebration";
import { FinishSplash } from "./finish-splash";
import { TurnBadge } from "./turn-badge";
import { useSession } from "./use-session";
import { AdditionScene } from "./addition-scene";
import "./game.css";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] as const;

/**
 * The addition game in one number range: two numbers, each with a basket of
 * pieces, to add up. The hint puts the two baskets together. Random, so
 * browser only.
 */
export function AdditionGame({ rangeId, items: chosen }: { rangeId: RangeId; items?: ItemSet }) {
  const range = findRange(rangeId)!;
  const session = useSession(chosen);
  const { items } = session;
  const names = useMemo(
    () => Object.fromEntries(PLACES.map((p) => [p, { one: items[p].name, many: items[p].plural }])) as Names,
    [items],
  );

  const [sum, setSum] = useState(() => randomSum(range));
  const [together, setTogether] = useState(false);
  const [typed, setTyped] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [confetti, setConfetti] = useState<Confetti | null>(null);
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
    const result = checkSum(sum, typed === "" ? null : Number(typed), names);
    setVerdict(result);
    if (result.solved) {
      setPoints(session.solve());
      setConfetti(makeConfetti());
      // Show it: the two baskets together are the answer.
      setTogether(true);
    } else {
      session.miss();
    }
  }

  function newRound() {
    setConfetti(null);
    setSum(randomSum(range, sum));
    setTogether(false);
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
    <main className="game play">
      <header>
        <Link href="/addition/" className="back">
          {range.min} to {range.max}
        </Link>
        <h1 className="title">Add the {items.subject}</h1>
        <TurnBadge turn={session.turn} score={session.score} />
      </header>

      <div className="board board-sum">
        <AdditionScene items={items} sum={sum} typed={typed} together={together} places={range.places} />
      </div>

      <div className="cheer">
        {solved && <Cat />}
        <p className={`message${solved ? " message-solved" : ""}`} role="status">
          {solved ? `Meow! ${verdict?.message} +${points} ★` : (verdict?.message ?? "How many in all? Add them up!")}
        </p>
      </div>

      <div className="controls">
        <div className="keypad">
          {KEYS.map((k) => (
            <button key={k} type="button" className="key" disabled={solved} onClick={() => press(k)}>
              {k}
            </button>
          ))}
        </div>

        <div className="actions">
          {solved ? (
            <button type="button" className="primary" onClick={next}>
              {session.lastTurn ? "Finish" : "Next number"}
            </button>
          ) : (
            <>
              <button type="button" className="secondary" onClick={() => setTogether((t) => !t)} aria-pressed={together}>
                {together ? "Apart" : "Hint"}
              </button>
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

      {solved && confetti && !session.finished && <ConfettiShower pieces={confetti} />}

      {session.finished && <FinishSplash score={session.score} onAgain={playAgain} menuHref="/addition/" />}
    </main>
  );
}
