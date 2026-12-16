"use client";

import { useEffect, useRef, useState } from "react";
import { fits, plural, randomProduct, stretch, TIMES_TITLE, type Direction } from "@/game/times";
import { pick } from "@/items/3d/live";
import { STYLE_NAMES, STYLES, type CellStyle } from "@/items/3d/times";
import { SolvedSplash } from "./cheer-splash";
import { FillQuestion } from "./fill-question";
import { FinishSplash } from "./finish-splash";
import { GameNav } from "./game-nav";
import { Guide } from "./guide";
import { CellIcon, TimesBoard } from "./times-board";
import { TurnBadge } from "./turn-badge";
import { useSession } from "./use-session";
import "./game.css";
import { CameraPad, useCamera, useClearArea } from "./camera";

const KEYS: Record<string, Direction> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
const PAD: { direction: Direction; arrow: string; says: string; label: string }[] = [
  { direction: "up", arrow: "↑", says: "−1 row", label: "One row fewer" },
  { direction: "left", arrow: "←", says: "−1 column", label: "One column fewer" },
  { direction: "down", arrow: "↓", says: "+1 row", label: "One more row" },
  { direction: "right", arrow: "→", says: "+1 column", label: "One more column" },
];

/** Where the chosen look is kept between visits. */
const STYLE_KEY = "times-style";

function keep(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not kept, then; it still holds for now.
  }
}


function savedStyle(): CellStyle {
  try {
    const saved = localStorage.getItem(STYLE_KEY);
    return STYLES.find((k) => k === saved) ?? "number";
  } catch {
    return "number";
  }
}

/**
 * The times grid: a times sum, m × n, and a 10 by 10 grid. From its corner,
 * the arrows stretch an area, a row or a column at a time, each box in it
 * framed in clusters of ten or five; when it is m rows of n (or n of m), the
 * boxes are counted, and the answer typed in. Random, so browser only.
 */
export function TimesGame() {
  const session = useSession();
  const [product, setProduct] = useState(() => randomProduct());
  const [area, setArea] = useState({ rows: 1, cols: 1 });
  const [message, setMessage] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [typed, setTyped] = useState("");
  const [askNote, setAskNote] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [points, setPoints] = useState(0);
  const [look, setLook] = useState<CellStyle>(savedStyle);
  const boardRef = useRef<HTMLDivElement>(null);
  const camera = useCamera();
  const clearArea = useClearArea(boardRef);

  function choose(k: CellStyle) {
    setLook(k);
    keep(STYLE_KEY, k);
  }


  const { m, n } = product;
  const { rows, cols } = area;
  const equation = `${m} × ${n}`;
  const locked = solved || asking;

  function resize(next: { rows: number; cols: number }) {
    if (locked) return;
    setArea(next);
    setMessage(null);
  }

  function move(direction: Direction) {
    const next = stretch(rows, cols, direction);
    if (next) resize(next);
    else setMessage(direction === "up" || direction === "left" ? "It can't be smaller than one box." : "That's as big as the grid goes: 10 by 10.");
  }

  function check() {
    if (locked) return;
    if (fits(product, rows, cols)) {
      setTyped("");
      setAskNote(null);
      setAsking(true);
      return;
    }
    session.miss();
    setMessage(`That's ${plural(rows, "row", "rows")} of ${cols}. ${equation} is ${plural(m, "row", "rows")} of ${n}.`);
  }

  function press(digit: string) {
    setAskNote(null);
    setTyped((t) => (t.length >= 3 ? t : t === "0" ? digit : t + digit));
  }

  function erase() {
    setAskNote(null);
    setTyped((t) => t.slice(0, -1));
  }

  function answer() {
    if (!asking) return;
    if (typed === "") return setAskNote("Type the number first!");
    if (Number(typed) === m * n) {
      setAsking(false);
      setSolved(true);
      setPoints(session.solve());
      return;
    }
    session.miss();
    setTyped("");
    setAskNote(look === "number" ? `Not ${typed}. Look at the number in the last box!` : `Not ${typed}. Count again: each cluster of 2 rows of 5 holds ten.`);
  }

  function newRound() {
    setProduct(randomProduct(product));
    setArea({ rows: 1, cols: 1 });
    setMessage(null);
    setAsking(false);
    setSolved(false);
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

  /** A tap on a cell stretches the area to reach it. */
  function tap(e: { clientX: number; clientY: number }) {
    // Only the cells take a tap: roads and lines lying over them let it through.
    const el = boardRef.current && pick(e.clientX, e.clientY, boardRef.current, (p) => !!p.closest("[data-cell]"))?.closest("[data-cell]");
    if (!el) return;
    const [row, col] = el.getAttribute("data-cell")!.split(" ").map(Number);
    resize({ rows: row + 1, cols: col + 1 });
  }

  // The keyboard works too: arrows stretch, Enter checks or goes on; in the question, digits, Backspace and Enter.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (session.finished || e.ctrlKey || e.metaKey || e.altKey) return;
      if (asking) {
        if (/^[0-9]$/.test(e.key)) press(e.key);
        else if (e.key === "Backspace") erase();
        else if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) answer();
        return;
      }
      if (KEYS[e.key]) {
        e.preventDefault();
        if (!locked) move(KEYS[e.key]);
      } else if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) (solved ? next : check)();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <main className="game play tour times">
      <header>
        <GameNav game="times" levels={false} />
        <h1 className="title">{TIMES_TITLE}</h1>
        <TurnBadge turn={session.turn} score={session.score} />
      </header>

      <div ref={boardRef} className={`board board-tour${locked ? "" : " board-reach"}`} onClick={tap}>
        <TimesBoard
          className="tour-scene"
          rows={rows}
          cols={cols}
          look={look}
          // Plain blocks show their counts; cars, houses and nutcrackers are to be counted.
          numbered={look === "number"}
          // Framed in the clear part of the screen, nudged by the camera's buttons.
          area={clearArea}
          camera={camera.camera}
          label={`A grid of 10 by 10 boxes. From the corner, ${plural(rows, "row", "rows")} of ${plural(cols, "box", "boxes")} are filled, ${rows * cols} in all.`}
        />
      </div>
      <CameraPad control={camera} className="tour-camera" />

      {/* What to do, said by the chosen character; the cheer for a right answer is the splash. */}
      <Guide lines={solved ? [] : [message ?? `Stretch the boxes from the corner: make ${plural(m, "row", "rows")} of ${n}!`]} />

      <div className="controls">
        <div className="tour-pick" role="radiogroup" aria-label="Fill the boxes with">
          {STYLES.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={k === look} aria-label={STYLE_NAMES[k]} className={`tour-pick-one${k === look ? " tour-picked" : ""}`} onClick={() => choose(k)}>
              <CellIcon look={k} className="tour-pick-art" />
            </button>
          ))}
        </div>

        <output className={`answer tour-sum${solved ? " answer-solved" : ""}`} aria-label="The sum">
          {equation} = <span className="tour-blank">{solved ? m * n : "?"}</span>
        </output>

        <div className="tour-moves times-area" aria-label={`You have ${plural(rows, "row", "rows")} of ${cols}.`}>
          <span className="tour-chips">
            <span className="tour-chip">{plural(rows, "row", "rows")}</span>
            <span className="times-of">of</span>
            <span className="tour-chip times-chip-cols">{cols}</span>
          </span>
        </div>

        <div className="tour-pad">
          {PAD.map(({ direction, arrow, says, label }) => (
            <button
              key={direction}
              type="button"
              className={`key tour-${direction}`}
              onClick={() => move(direction)}
              disabled={locked || !stretch(rows, cols, direction)}
              aria-label={label}
            >
              <span aria-hidden="true">{arrow}</span>
              <small aria-hidden="true">{says}</small>
            </button>
          ))}
        </div>

        <div className="actions">
          <button type="button" className="secondary" onClick={() => resize({ rows: 1, cols: 1 })} disabled={locked || (rows === 1 && cols === 1)}>
            Start over
          </button>
          <button type="button" className="primary" onClick={check} disabled={locked}>
            Check
          </button>
        </div>
      </div>

      {asking && (
        <FillQuestion
          lead={`Yes! ${plural(rows, "row", "rows")} of ${cols}. So…`}
          equation={equation}
          typed={typed}
          note={askNote ?? (look === "number" ? "Type the number in the last box." : "Count them: each cluster holds ten, or five.")}
          onPress={press}
          onErase={erase}
          onAnswer={answer}
        />
      )}

      {solved && !session.finished && (
        <SolvedSplash message={`${plural(m, "row", "rows")} of ${n} ${m === 1 ? "is" : "make"} ${m * n}!`} points={points} next={session.lastTurn ? "Finish" : "Next sum"} onNext={next}>
          <p className="definition">
            {equation} = {m * n}
          </p>
        </SolvedSplash>
      )}

      {session.finished && <FinishSplash score={session.score} onAgain={playAgain} menuHref="/" />}
    </main>
  );
}
