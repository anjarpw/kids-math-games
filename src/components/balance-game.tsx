"use client";

import { GameNav } from "./game-nav";
import { Guide } from "./guide";
import { useCharacter } from "./character";
import { useMemo, useState, type CSSProperties } from "react";
import { added, BALANCE_TITLE, checkBalance, randomPuzzle } from "@/game/balance";
import { emptyTray, type Counts, type Names, type Verdict } from "@/game/stocking";
import { findRange, type RangeId } from "@/game/ranges";
import { WEIGHABLE_SETS, type ItemSet } from "@/items";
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
  const { cheer } = useCharacter();
  const { items } = session;
  const names = useMemo(
    () => Object.fromEntries(PLACES.map((p) => [p, { one: items[p].name, many: items[p].plural }])) as Names,
    [items],
  );

  const [puzzle, setPuzzle] = useState(() => randomPuzzle(range));
  const [counts, setCounts] = useState<Counts>(emptyTray);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [points, setPoints] = useState(0);

  const solved = verdict?.solved ?? false;
  const adding = added(counts);

  function step(place: Place, by: number) {
    if (solved) return;
    setVerdict(null);
    setCounts((c) => ({ ...c, [place]: Math.max(0, Math.min(9, c[place] + by)) }));
  }

  function submit() {
    if (solved) return;
    const result = checkBalance(puzzle, counts, names);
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
    <main className="game play">
      <header>
        <GameNav game="balance" />
        <h1 className="title">{BALANCE_TITLE}</h1>
        <TurnBadge turn={session.turn} score={session.score} level={`${range.min} to ${range.max}`} />
      </header>

      <div className="board board-balance">
        <BalanceScene items={items} puzzle={puzzle} adding={adding} places={range.places} />
      </div>

      {/* What to do, said by the chosen character; the cheer for a right answer is the splash. */}
      <Guide lines={solved ? [] : [verdict?.message ?? "Add to the right tray until it balances!"]} />

      <div className="controls">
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
                <button type="button" className="step" disabled={solved || counts[place] === 9} onClick={() => step(place, 1)} aria-label={`Add 1 ${items[place].name}`}>
                  +
                </button>
              </span>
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
