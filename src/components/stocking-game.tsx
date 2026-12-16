"use client";

import { GameNav } from "./game-nav";
import { Guide } from "./guide";
import { useMemo, useRef, useState, type CSSProperties } from "react";
import {
  check,
  countLabel,
  emptyTray,
  MAX_ON_TRAY,
  randomTarget,
  split,
  type Counts,
  type Names,
  type Verdict,
} from "@/game/stocking";
import { findRange, type RangeId } from "@/game/ranges";
import type { ItemSet } from "@/items";
import { PLACES, type Place } from "@/items/types";
import { ArtView } from "./art";
import { SolvedSplash } from "./cheer-splash";
import { FinishSplash } from "./finish-splash";
import { TurnBadge } from "./turn-badge";
import { useSession } from "./use-session";
import { StockScene } from "./stock-scene";
import { Legend } from "./table-scene";
import { NumberParts } from "./number-parts";
import "./game.css";

/** The stocking game in one number range. It picks a number at random, so it only runs in the browser. */
export function StockingGame({ rangeId, items: chosen }: { rangeId: RangeId; items?: ItemSet }) {
  const range = findRange(rangeId)!;
  const session = useSession(chosen);
  const { items } = session;
  const names = useMemo(
    () => Object.fromEntries(PLACES.map((p) => [p, { one: items[p].name, many: items[p].plural }])) as Names,
    [items],
  );

  const [target, setTarget] = useState(() => randomTarget(range));
  const [tray, setTrayState] = useState(emptyTray);
  // The latest tray, for timers and animations that finish after a render.
  const trayNow = useRef(tray);
  function setTray(next: Counts) {
    trayNow.current = next;
    setTrayState(next);
  }

  // Ten pieces turning into one of the next place, after a short look: the timer, and whether one is waiting.
  const pause = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [regrouping, setRegrouping] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [points, setPoints] = useState(0);

  const solved = verdict?.solved ?? false;

  function checkAnswer() {
    const result = check(target, tray, names);
    setVerdict(result);
    if (result.solved) {
      setPoints(session.solve());
    } else {
      session.miss();
    }
  }

  function newRound() {
    stopRegrouping();
    setTarget(randomTarget(range, target));
    setTray(emptyTray());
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

  /** Adds or takes away one piece. */
  function change(place: Place, by: 1 | -1) {
    if (pause.current) return;
    const t = trayNow.current;
    const count = Math.min(MAX_ON_TRAY[place], Math.max(0, t[place] + by));
    if (count === t[place]) return;
    setTray({ ...t, [place]: count });
    setVerdict(null);
    if (by === 1) regroupSoon(place);
  }

  function stopRegrouping() {
    if (pause.current) clearTimeout(pause.current);
    pause.current = null;
    setRegrouping(false);
  }

  /** If there are ten of a piece, turn them into one of the next after a short look; and on up, if that makes ten too. */
  function regroupSoon(place: Place) {
    const up = place === "ones" ? "tens" : place === "tens" ? "hundreds" : null;
    const t = trayNow.current;
    if (!up || !(range.places as readonly Place[]).includes(up) || t[place] < 10 || t[up] >= MAX_ON_TRAY[up]) return;
    setRegrouping(true);
    pause.current = setTimeout(() => {
      pause.current = null;
      setRegrouping(false);
      const now = trayNow.current;
      setTray({ ...now, [place]: now[place] - 10, [up]: now[up] + 1 });
      regroupSoon(up);
    }, 350);
  }

  const digits = split(target);
  // The tray spans the middle columns; each kind's count stands under a column of its own.
  const columns = `0 ${range.places.map(() => "minmax(0, 1fr)").join(" ")} 0`;

  return (
    <main className="game play">
      <header>
        <GameNav game="stocking" />
        <h1 className="title">Stock the {items.subject}</h1>
        <TurnBadge turn={session.turn} score={session.score} level={`${range.min} to ${range.max}`} />
      </header>

      {/* What the number means: its parts on top, and under each column how many pieces make that part. */}
      <div className="board board-stock" style={{ gridTemplateColumns: columns }}>
        <p className="sr-only" aria-live="polite">
          Make {target}
        </p>
        <NumberParts target={target} places={range.places} />
        {/* The tray in 3D: the pieces set out by rearrangeGroupItems, the camera fitted to the box round them. */}
        <div className={`tray tray-3d${solved ? " tray-solved" : ""}`} style={{ gridColumn: `2 / span ${range.places.length}` }} aria-label={`On the tray: ${range.places.map((p) => countLabel(names, p, tray[p])).join(", ")}`} role="img">
          <StockScene items={items} counts={tray} animate />
        </div>
        {range.places.map((place, i) => (
          <span key={place} className={`place-count${digits[place] === 0 ? " place-count-none" : ""}`} style={{ gridColumn: i + 2 }} aria-hidden="true">
            {i > 0 && <span className="definition-sign">+ </span>}
            {countLabel(names, place, digits[place])}
          </span>
        ))}
      </div>

      {/* What to do, said by the chosen character; the cheer for a right answer is the splash. */}
      <Guide lines={solved ? [] : [verdict?.message ?? "Make this number! Use + and −."]} />

      <div className="controls">
        {/* The legend: what each piece is worth, here in the column with the answer. */}
        <Legend items={items} places={range.places} />
        {/* As in the balance: each kind's picture, and − and + to take one away or add one. */}
        <div className="steppers" style={{ "--places": range.places.length } as CSSProperties}>
          {range.places.map((place) => (
            <div key={place} className="stepper" role="group" aria-label={`${names[place].many} on the tray`} title={items[place].description}>
              <span className="stepper-icon">
                <ArtView item={items[place]} className={`art-${place}`} still />
              </span>
              <span className="stepper-row">
                <button type="button" className="step" disabled={solved || tray[place] === 0} onClick={() => change(place, -1)} aria-label={`Take away 1 ${names[place].one}`}>
                  −
                </button>
                <span className="stepper-count" aria-live="polite">
                  {tray[place]}
                </span>
                <button
                  type="button"
                  className="step"
                  disabled={solved || tray[place] >= MAX_ON_TRAY[place]}
                  onClick={() => change(place, 1)}
                  aria-label={`Add 1 ${names[place].one}`}
                >
                  +
                </button>
              </span>
            </div>
          ))}
        </div>

        <div className="actions">
          {solved ? (
            <button type="button" className="primary" onClick={next}>
              {session.lastTurn ? "Finish" : "Next number"}
            </button>
          ) : (
            <>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  stopRegrouping();
                  setTray(emptyTray());
                  setVerdict(null);
                }}
              >
                Empty tray
              </button>
              <button type="button" className="primary" onClick={checkAnswer} disabled={regrouping}>
                Check
              </button>
            </>
          )}
        </div>
      </div>

      {solved && !session.finished && (
        <SolvedSplash message={verdict?.message ?? ""} points={points} next={session.lastTurn ? "Finish" : "Next number"} onNext={next} />
      )}

      {session.finished && <FinishSplash score={session.score} onAgain={playAgain} menuHref="/stocking/" />}
    </main>
  );
}
