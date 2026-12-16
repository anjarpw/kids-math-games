"use client";

import { useEffect, useRef, useState } from "react";
import { answerOf, goalOf, movesOf, randomSum, signed, step, TOUR_TITLE, towards, walk, WORTH, type Direction } from "@/game/tour";
import { pick } from "@/items/3d/live";
import type { Look } from "@/items/3d/tour";
import { TOKEN_NAMES, TOKENS, type TokenKind } from "@/items/3d/tour-tokens";
import { SolvedSplash } from "./cheer-splash";
import { FillQuestion } from "./fill-question";
import { FinishSplash } from "./finish-splash";
import { GameNav } from "./game-nav";
import { Guide } from "./guide";
import { TokenIcon, TourBoard } from "./tour-board";
import { TurnBadge } from "./turn-badge";
import { useSession } from "./use-session";
import "./game.css";
import { CameraPad, useCamera, useClearArea } from "./camera";

const KEYS: Record<string, Direction> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
const ARROWS: Record<Direction, string> = { up: "↑", down: "↓", left: "←", right: "→" };
/** Which way the token faces after a move: degrees from facing right, 90 being away up the board. */
const FACING: Record<Direction, number> = { right: 0, up: 90, left: 180, down: -90 };
/** Where the chosen token is kept between visits. */
const TOKEN_KEY = "tour-token";

function savedToken(): TokenKind {
  try {
    const saved = localStorage.getItem(TOKEN_KEY);
    return TOKENS.find((k) => k === saved) ?? "van";
  } catch {
    return "van";
  }
}

/** Past this many moves, runs of the same move are counted: +1 ×5. */
const LISTED = 12;

/** The moves, as they are said: each one, or, many, runs of the same one counted. */
function moveList(moves: number[]) {
  if (moves.length <= LISTED) return moves.map((m) => signed(m));
  const runs: string[] = [];
  for (let i = 0; i < moves.length; ) {
    let j = i;
    while (j < moves.length && moves[j] === moves[i]) j++;
    runs.push(j - i > 1 ? `${signed(moves[i])} ×${j - i}` : signed(moves[i]));
    i = j;
  }
  return runs;
}

/**
 * The number tour: a sum, a + b or a − b, on the hundred board. The token
 * starts on a; each move is worth something (→ +1, ← −1, ↓ +10, ↑ −10), and
 * the moves must add up to b, or to b taken away, where the token then stands
 * on the answer. Along a row the board counts on: right from 20 is 21.
 * Random, so browser only.
 */
export function TourGame() {
  const session = useSession();
  const [sum, setSum] = useState(() => randomSum());
  const [trail, setTrail] = useState(() => [sum.a]);
  const [glide, setGlide] = useState(true);
  const [solved, setSolved] = useState(false);
  // The moves add up: now, what is the sum? Typed into the question that pops up.
  const [asking, setAsking] = useState(false);
  const [typed, setTyped] = useState("");
  const [askNote, setAskNote] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // What the guide says about the last move, and the nudge that passes every few seconds.
  const [feedback, setFeedback] = useState<string | null>(null);
  const [nudge, setNudge] = useState<string | null>(null);
  const [points, setPoints] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [kind, setKind] = useState<TokenKind>(savedToken);
  // Turned the short way round: from facing right to facing down is a quarter turn, not three.
  const [facing, setFacing] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);
  const camera = useCamera();
  const area = useClearArea(boardRef);

  const at = trail[trail.length - 1];
  /** No more moves: the question is up, or the sum is done. */
  const locked = solved || asking;
  const goal = goalOf(sum);
  const total = at - sum.a;
  const moves = movesOf(trail);
  const op = sum.op === "+" ? "+" : "−";
  const equation = `${sum.a} ${op} ${sum.b}`;

  function goTo(to: number) {
    if (locked) return;
    // Through the portal at a row's end, the token jumps instead of sliding back across.
    setGlide(Math.abs(((to - 1) % 10) - ((at - 1) % 10)) <= 1);
    const way = towards(at, to);
    if (way) setFacing((f) => f + ((((FACING[way] - f) % 360) + 540) % 360) - 180);
    setTrail((t) => walk(t, to));
    setMessage(null);
    // Nearer what the moves must add up to, or not?
    const before = Math.abs(goal - total);
    const after = Math.abs(goal - (to - sum.a));
    setFeedback(after === 0 ? "Great, you're there! Now press Check to answer the question." : after < before ? "Good, it's closer!" : "A bit too far…");
  }

  function move(direction: Direction) {
    const to = step(at, direction);
    if (to === null) setMessage(direction === "left" || direction === "up" ? "That's the start of the board: 1 is the smallest." : "That's the end of the board: 100 is the biggest.");
    else goTo(to);
  }

  function undo() {
    if (locked || trail.length < 2) return;
    goTo(trail[trail.length - 2]);
  }

  function choose(k: TokenKind) {
    setKind(k);
    try {
      localStorage.setItem(TOKEN_KEY, k);
    } catch {
      // Not kept, then; it is still chosen for now.
    }
  }

  function startOver() {
    if (locked) return;
    setGlide(false);
    setTrail([sum.a]);
    setMessage(null);
    setFeedback(null);
  }

  function check() {
    if (locked) return;
    if (total === goal) {
      setTyped("");
      setAskNote(null);
      setAsking(true);
      return;
    }
    session.miss();
    setMessage(
      trail.length < 2
        ? `Move first! Your moves must add up to ${signed(goal)}.`
        : `Your moves add up to ${signed(total)}, but ${equation} needs ${signed(goal)}. ${
            Math.sign(total) === -Math.sign(goal)
              ? `That's the wrong way: ${sum.op === "+" ? "adding goes right and down" : "taking away goes left and up"}.`
              : Math.sign(goal) * (goal - total) > 0
                ? "Keep going!"
                : "That's too far: go back a little."
          }`,
    );
  }

  function press(digit: string) {
    setAskNote(null);
    // No leading zeros, and at most 100.
    setTyped((t) => (t.length >= 3 ? t : t === "0" ? digit : t + digit));
  }

  function erase() {
    setAskNote(null);
    setTyped((t) => t.slice(0, -1));
  }

  /** The answer to the question: right, and the sum is done. */
  function answer() {
    if (!asking) return;
    if (typed === "") return setAskNote("Type the number first!");
    if (Number(typed) === answerOf(sum)) {
      setAsking(false);
      setSolved(true);
      setPoints(session.solve());
      return;
    }
    session.miss();
    setTyped("");
    setAskNote(`Not ${typed}. Look where your ${TOKEN_NAMES[kind].toLowerCase()} is standing!`);
  }

  function newRound() {
    const next = randomSum(sum);
    setSum(next);
    setGlide(false);
    setTrail([next.a]);
    setSolved(false);
    setAsking(false);
    setMessage(null);
    setFeedback(null);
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

  /** The tile under the pointer, if the token can move there: next to it, or the trail's tile before. */
  function reachable(e: { clientX: number; clientY: number }) {
    const el = boardRef.current && pick(e.clientX, e.clientY, boardRef.current)?.closest("[data-tile]");
    const n = el ? Number(el.getAttribute("data-tile")) : null;
    return n !== null && n !== at && towards(at, n) ? n : null;
  }

  // Every 5 seconds, till the moves add up, a nudge for 2: how much more to go.
  const left = goal - total;
  useEffect(() => {
    if (locked || session.finished || left === 0) return;
    let hide: ReturnType<typeof setTimeout> | undefined;
    const every = setInterval(() => {
      setNudge(`Come on, you only need to ${left > 0 ? "add" : "take away"} ${Math.abs(left)} more!`);
      hide = setTimeout(() => setNudge(null), 2000);
    }, 5000);
    return () => {
      clearInterval(every);
      clearTimeout(hide);
      setNudge(null);
    };
  }, [left, locked, session.finished]);

  // The keyboard works too: arrows move, Backspace takes a move back, Enter checks or goes on.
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
      } else if (e.key === "Backspace") undo();
      else if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) (solved ? next : check)();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const look = (n: number): Look =>
    solved && n === at ? "right" : n === sum.a ? "start" : trail.includes(n) ? "path" : n === hover ? "hover" : "plain";
  const listed = moveList(moves);

  return (
    <main className="game play tour">
      <header>
        <GameNav game="tour" levels={false} />
        <h1 className="title">{TOUR_TITLE}</h1>
        <TurnBadge turn={session.turn} score={session.score} />
      </header>

      <div
        ref={boardRef}
        className={`board board-tour${hover !== null ? " board-reach" : ""}`}
        onPointerMove={(e) => setHover(locked ? null : reachable(e))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => {
          const n = reachable(e);
          if (n !== null) goTo(n);
          setHover(null);
        }}
      >
        <TourBoard
          className="tour-scene"
          look={look}
          token={at}
          kind={kind}
          facing={facing}
          glide={glide}
          still
          // The camera on where the token started and where it is now, both in the clear part of the screen.
          frame={[sum.a, at]}
          area={area}
          camera={camera.camera}
          label={`A hundred board, 1 to 100, ten to a row. The token started on ${sum.a} and is on ${at}.`}
        />
      </div>
      <CameraPad control={camera} className="tour-camera" />

      {/* The guide: how to play at the start, then how each move went; quiet while the question is up and once it is solved. */}
      <Guide
        lines={
          solved || asking
            ? []
            : message
              ? [message]
              : feedback
                ? [feedback]
                : [
                    `Move your ${TOKEN_NAMES[kind].toLowerCase()} from ${sum.a} to ${sum.op === "+" ? "add" : "take away"} ${sum.b}!`,
                    "→ adds 1, and ← takes away 1.",
                    "↓ adds 10, and ↑ takes away 10.",
                  ]
        }
        aside={solved || asking ? null : nudge}
      />

      <div className="controls">
        <div className="tour-pick" role="radiogroup" aria-label="Your token">
          {TOKENS.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={k === kind} aria-label={TOKEN_NAMES[k]} className={`tour-pick-one${k === kind ? " tour-picked" : ""}`} onClick={() => choose(k)}>
              <TokenIcon kind={k} className="tour-pick-art" />
            </button>
          ))}
        </div>

        <output className={`answer tour-sum${solved ? " answer-solved" : ""}`} aria-label="The sum">
          {equation} = <span className="tour-blank">{solved ? answerOf(sum) : "?"}</span>
        </output>

        <div className="tour-moves" aria-label={`Your moves: ${moves.length ? listed.join(" ") : "none yet"}. They add up to ${signed(total)}.`}>
          <span className="tour-chips">
            {moves.length === 0 ? (
              <span className="tour-none">No moves yet</span>
            ) : (
              listed.map((m, i) => (
                <span key={i} className={`tour-chip${m.startsWith("−") ? " tour-chip-back" : ""}`}>
                  {m}
                </span>
              ))
            )}
          </span>
          <span className="tour-total">
            = <strong>{signed(total)}</strong>
          </span>
        </div>

        <div className="tour-pad">
          {(["up", "left", "down", "right"] as const).map((d) => (
            <button
              key={d}
              type="button"
              className={`key tour-${d}`}
              onClick={() => move(d)}
              disabled={locked || step(at, d) === null}
              aria-label={`Move ${d}, ${signed(WORTH[d])}`}
            >
              <span aria-hidden="true">{ARROWS[d]}</span>
              <small aria-hidden="true">{signed(WORTH[d])}</small>
            </button>
          ))}
        </div>

        <div className="actions">
          <button type="button" className="secondary" onClick={startOver} disabled={locked || trail.length < 2}>
            Start over
          </button>
          <button type="button" className="primary" onClick={check} disabled={locked}>
            Check
          </button>
        </div>
      </div>

      {asking && (
        <FillQuestion
          lead={`Yes! Your moves make ${signed(goal)}. So…`}
          equation={equation}
          typed={typed}
          note={askNote ?? "Type the number your token landed on."}
          onPress={press}
          onErase={erase}
          onAnswer={answer}
        />
      )}

      {solved && !session.finished && (
        <SolvedSplash message={`From ${sum.a}, your moves made ${signed(goal)}: you landed on ${answerOf(sum)}!`} points={points} next={session.lastTurn ? "Finish" : "Next tour"} onNext={next}>
          <p className="definition">
            {equation} = {answerOf(sum)}
          </p>
        </SolvedSplash>
      )}

      {session.finished && <FinishSplash score={session.score} onAgain={playAgain} menuHref="/" />}
    </main>
  );
}
