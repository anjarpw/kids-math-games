"use client";

import { GameNav } from "./game-nav";
import { Guide } from "./guide";
import { Legend } from "./table-scene";
import { useState, type CSSProperties } from "react";
import { added, BALANCE_TITLE, checkBalance, randomPuzzle } from "@/game/balance";
import { emptyTray, type Counts, type Verdict } from "@/game/stocking";
import { findRange, mostOf, type RangeId } from "@/game/ranges";
import { WEIGHABLE_SETS, type ItemSet } from "@/items";
import { balanceItems } from "@/items/balance-items";
import { split } from "@/game/stocking";
import { PLACES, type Place } from "@/items/types";
import { ArtView } from "./art";
import { BalanceScene } from "./balance-scene";
import { SolvedSplash } from "./cheer-splash";
import { FinishSplash } from "./finish-splash";
import { TurnBadge } from "./turn-badge";
import { useSession } from "./use-session";
import "./game.css";

/**
 * The balance game in one number range: the left tray is heavier; add pieces
 * to the right tray, with a − and + for each kind, until they balance.
 * Random, so browser only.
 */
export function BalanceGame({ rangeId, items: chosen }: { rangeId: RangeId; items?: ItemSet }) {
  const range = findRange(rangeId)!;
  // Only sets a balance can honestly weigh: no money, no eggs.
  const session = useSession(chosen, WEIGHABLE_SETS);
  // The balance's own versions of some pieces: a donut box with its lid shut, to pile.
  const items = balanceItems(session.items);

  const [puzzle, setPuzzle] = useState(() => randomPuzzle(range));
  const [counts, setCounts] = useState<Counts>(emptyTray);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [points, setPoints] = useState(0);
  /** Whether a ten on the left has been unpacked into ten ones, as when taking 29 from 41: 4 tens and 1 is 3 tens and 11. */
  const [unpacked, setUnpacked] = useState(false);

  const solved = verdict?.solved ?? false;
  const adding = added(counts);

  const places: readonly Place[] = range.places;
  /** The next smaller place in the level, which a piece of `place` breaks into. */
  const smaller = (place: Place): Place | undefined => places[places.indexOf(place) + 1];
  // Room on each side of the scale for the most a number in the level needs, and for ten more where a bigger piece can break into them.
  const room = Object.fromEntries(
    PLACES.map((p) => {
      const bigger = places[places.indexOf(p) - 1];
      return [p, mostOf(range, p) + (places.includes(p) && bigger ? 10 : 0)];
    }),
  ) as Record<Place, number>;
  /** The + stops at nine, or at fewer when the level never needs more. */
  const most = (place: Place) => mostOf(range, place);

  function step(place: Place, by: number) {
    if (solved) return;
    setVerdict(null);
    setCounts((c) => ({ ...c, [place]: Math.max(0, Math.min(Math.max(c[place], most(place)), c[place] + by)) }));
  }

  /** One piece of `place` broken into ten of the next smaller: the weight stays the same. */
  const canBreak = (place: Place) => {
    const into = smaller(place);
    return !solved && !!into && counts[place] > 0 && counts[into] + 10 <= room[into];
  };
  function breakDown(place: Place) {
    const into = smaller(place);
    if (!into || !canBreak(place)) return;
    setVerdict(null);
    setCounts((c) => ({ ...c, [place]: c[place] - 1, [into]: c[into] + 10 }));
  }

  // The left tray: the puzzle's number, or with one ten unpacked into ten ones; it weighs the same.
  const leftSplit = split(puzzle.left);
  const left = unpacked ? { ...leftSplit, tens: leftSplit.tens - 1, ones: leftSplit.ones + 10 } : leftSplit;
  // A ten on the left can be unpacked, once, when its ones are fewer than the right tray's: 41 = 29 + ?, so 1 one against 9.
  const rightSplit = split(puzzle.right);
  const canUnpack = !solved && !unpacked && places.includes("tens") && leftSplit.tens > 0 && leftSplit.ones < rightSplit.ones;

  const count = (n: number, place: Place) => `${n} ${n === 1 ? items[place].name : items[place].plural}`;
  // What the hint shows: 41 is 4 tens and 1, the same as 3 tens and 11.
  const unpackedLine = `${count(leftSplit.tens, "tens")} and ${count(leftSplit.ones, "ones")} is the same as ${count(left.tens, "tens")} and ${count(left.ones, "ones")}. Now add to the right tray!`;

  function submit() {
    if (solved) return;
    const result = checkBalance(puzzle, counts);
    setVerdict(result);
    if (result.solved) {
      setPoints(session.solve());
    } else {
      session.miss();
    }
  }

  function newRound() {
    setPuzzle(randomPuzzle(range, puzzle));
    setCounts(emptyTray());
    setVerdict(null);
    setUnpacked(false);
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

  return (
    // data-still: the 3D camera stays at rest, not swinging with the mouse.
    <main className="game play" data-still>
      <header>
        <GameNav game="balance" />
        <h1 className="title">{BALANCE_TITLE}</h1>
        <TurnBadge turn={session.turn} score={session.score} level={`${range.min} to ${range.max}`} />
      </header>

      <div className="board board-balance">
        <BalanceScene items={items} puzzle={puzzle} left={left} adding={adding} counts={counts} room={room} />
      </div>

      {/* What to do, said by the chosen character; the cheer for a right answer is the splash. */}
      <Guide lines={solved ? [] : [verdict?.message ?? (unpacked ? unpackedLine : "Add to the right tray until it balances!")]} />

      <div className="controls">
        {/* The legend: what each piece is worth, here in the column with the answer. */}
        <Legend items={items} places={range.places} />
        {/* A hint, when the left tray has too few ones to take the right's from: unpack one of its tens into ten ones. */}
        {canUnpack && (
          <button type="button" className="hint" onClick={() => setUnpacked(true)}>
            💡 Hint: unpack 1 {items.tens.name} on the left
          </button>
        )}
        <div className="steppers" style={{ "--places": range.places.length } as CSSProperties}>
          {range.places.map((place) => (
            <div key={place} className="stepper" role="group" aria-label={`${items[place].plural} to add`}>
              <span className="stepper-icon">
                <ArtView item={items[place]} className={`art-${place}`} still />
              </span>
              <span className="stepper-row">
                <button type="button" className="step" disabled={solved || counts[place] === 0} onClick={() => step(place, -1)} aria-label={`Take away 1 ${items[place].name}`}>
                  −
                </button>
                <span className="stepper-count" aria-live="polite">
                  {counts[place]}
                </span>
                <button type="button" className="step" disabled={solved || counts[place] >= most(place)} onClick={() => step(place, 1)} aria-label={`Add 1 ${items[place].name}`}>
                  +
                </button>
              </span>
              {/* A bundled piece breaks into the ten it is made of, so some of them can be taken away. */}
              {smaller(place) && (
                <button type="button" className="break" disabled={!canBreak(place)} onClick={() => breakDown(place)} aria-label={`Break 1 ${items[place].name} into 10 ${items[smaller(place)!].plural}`}>
                  Break into 10
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="actions">
          {solved ? (
            <button type="button" className="primary" onClick={next}>
              {session.lastTurn ? "Finish" : "Next balance"}
            </button>
          ) : (
            <>
              <button type="button" className="secondary" onClick={() => setCounts(emptyTray())} disabled={adding === 0}>
                Empty
              </button>
              <button type="button" className="primary" onClick={submit}>
                Check
              </button>
            </>
          )}
        </div>
      </div>

      {solved && !session.finished && (
        <SolvedSplash message={verdict?.message ?? ""} points={points} next={session.lastTurn ? "Finish" : "Next balance"} onNext={next} />
      )}

      {session.finished && <FinishSplash score={session.score} onAgain={playAgain} menuHref="/balance/" />}
    </main>
  );
}
