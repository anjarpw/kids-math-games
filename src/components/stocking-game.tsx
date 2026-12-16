"use client";

import { GameNav } from "./game-nav";
import { Guide } from "./guide";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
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
import { findRange, mostOf, type RangeId } from "@/game/ranges";
import type { ItemSet } from "@/items";
import { PLACES, type Place } from "@/items/types";
import { ArtView } from "./art";
import { SolvedSplash } from "./cheer-splash";
import { ArrivalFlight, type Arrival } from "./arrival";
import { FinishSplash } from "./finish-splash";
import { TurnBadge } from "./turn-badge";
import { useSession } from "./use-session";
import { AssemblyLayer, type Assembly } from "./assembly";
import { spread, TrayArea } from "./tray-area";
import { LiveWorld } from "@/items/3d/piece-image";
import { Legend } from "./table-scene";
import { NumberParts } from "./number-parts";
import "./game.css";

type Source = "shelf" | "tray";
type Drag = {
  place: Place;
  from: Source;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  moved: boolean;
  button: Element;
};

/** The narrowest a column gets, so the counts under the columns do not run into each other (px). */
const MIN_COLUMN = 110;

/** The stocking game in one number range. It picks a number at random, so it only runs in the browser. */
export function StockingGame({ rangeId, items: chosen }: { rangeId: RangeId; items?: ItemSet }) {
  const range = findRange(rangeId)!;
  // The most of each kind a number in the level needs: the tray is drawn to fit that many.
  const most = Object.fromEntries(PLACES.map((p) => [p, mostOf(range, p)])) as Record<Place, number>;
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

  // Ten pieces turning into one of the next place. The new piece already has
  // its spot on the tray, hidden until the animation has built it there.
  const [assembly, setAssembly] = useState<(Assembly & { up: Place }) | null>(null);
  const [hidden, setHidden] = useState<{ place: Place; n: number } | null>(null);
  const pause = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Pieces flying from a button to their spots, which stay hidden until they land.
  const [arrivals, setArrivals] = useState<Arrival[]>([]);
  const arrivalsNow = useRef<Arrival[]>([]);
  const nextArrival = useRef(0);
  function setArrivalList(next: Arrival[]) {
    arrivalsNow.current = next;
    setArrivals(next);
  }
  const hiddenIn = (place: Place) => [
    ...arrivals.filter((a) => a.place === place).map((a) => a.n),
    ...(hidden?.place === place ? [hidden.n] : []),
  ];
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  // The room the tray has for the pieces: the board's width, and the height inside a column.
  const [fit, setFit] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const board = boardRef.current!;
    const tray = trayRef.current!;
    const measure = () => {
      const b = getComputedStyle(board);
      const gaps = 4 * (parseFloat(b.columnGap) || 0);
      const column = tray.querySelector(".column");
      const c = column && getComputedStyle(column);
      const pad = c ? parseFloat(c.paddingTop) + parseFloat(c.paddingBottom) : 0;
      setFit({ width: board.clientWidth - parseFloat(b.paddingLeft) - parseFloat(b.paddingRight) - gaps, height: tray.clientHeight - pad });
    };
    const watch = new ResizeObserver(measure);
    watch.observe(board);
    watch.observe(tray);
    return () => watch.disconnect();
  }, []);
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

  /** Adds or takes away one piece. An added piece flies in from `from`, if given. */
  function change(place: Place, by: 1 | -1, from?: DOMRect | null) {
    if (assembly || hidden || pause.current) return;
    const flying = arrivalsNow.current.filter((a) => a.place === place);
    // A piece cannot be taken away while one is still on its way in.
    if (by === -1 && flying.length > 0) return;
    const t = trayNow.current;
    const count = Math.min(MAX_ON_TRAY[place], Math.max(0, t[place] + by));
    if (count === t[place]) return;
    setTray({ ...t, [place]: count });
    setVerdict(null);
    if (by === 1 && from) {
      nextArrival.current += 1;
      setArrivalList([...arrivalsNow.current, { id: nextArrival.current, place, n: t[place], from }]);
    } else if (by === 1) {
      regroupSoon(place);
    }
  }

  function landArrival(id: number) {
    const arrived = arrivalsNow.current.find((a) => a.id === id);
    const rest = arrivalsNow.current.filter((a) => a.id !== id);
    setArrivalList(rest);
    // Group ten only once every piece on its way to that place has landed.
    if (arrived && !rest.some((a) => a.place === arrived.place)) regroupSoon(arrived.place);
  }

  function stopRegrouping() {
    if (pause.current) clearTimeout(pause.current);
    pause.current = null;
    setArrivalList([]);
    setAssembly(null);
    setHidden(null);
  }

  /** If there are ten of a piece, turn them into one of the next, after a short look. */
  function regroupSoon(place: Place) {
    const up = place === "ones" ? "tens" : place === "tens" ? "hundreds" : null;
    const t = trayNow.current;
    if (!up || !(range.places as readonly Place[]).includes(up) || t[place] < 10 || t[up] >= MAX_ON_TRAY[up]) return;
    pause.current = setTimeout(() => {
      pause.current = null;
      // Where the ten smaller pieces are, before they leave the tray.
      const pieces = [...document.querySelectorAll(`.column-${place} [data-n]`)]
        .sort((a, b) => Number(a.getAttribute("data-n")) - Number(b.getAttribute("data-n")))
        .slice(-10)
        .map((el) => el.querySelector("[data-box]")!.getBoundingClientRect());
      const now = trayNow.current;
      const n = now[up];
      setTray({ ...now, [place]: now[place] - 10, [up]: n + 1 });
      setHidden({ place: up, n });
      // After that render, the new piece has its spot: start the animation there.
      requestAnimationFrame(() => {
        const spot = document.querySelector(`.column-${up} [data-n="${n}"] [data-box]`);
        if (!spot) return land();
        setAssembly({ smaller: items[place], bigger: items[up], pieces, whole: spot.getBoundingClientRect(), isReversed: true, up });
      });
    }, 350);
  }

  function land() {
    const up = assembly?.up;
    setAssembly(null);
    setHidden(null);
    if (up) regroupSoon(up);
  }

  function updateDrag(next: Drag | null) {
    dragRef.current = next;
    setDrag(next);
  }

  /** Pointer handlers shared by the shelf pieces and the pieces on the tray. */
  function draggable(place: Place, from: Source) {
    // Where the piece's picture is on a button, for it to fly from.
    const pictureOf = (el: Element | null) => el?.querySelector(".art")?.getBoundingClientRect() ?? null;
    const tap = (button: Element | null) => (from === "shelf" ? change(place, 1, pictureOf(button)) : change(place, -1));
    return {
      onPointerDown(e: PointerEvent<HTMLButtonElement>) {
        if (solved || dragRef.current || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const { clientX: x, clientY: y, pointerId } = e;
        updateDrag({ place, from, pointerId, startX: x, startY: y, x, y, moved: false, button: e.currentTarget });
      },
      onPointerMove(e: PointerEvent) {
        const d = dragRef.current;
        if (!d || d.pointerId !== e.pointerId) return;
        const moved = d.moved || Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 8;
        updateDrag({ ...d, x: e.clientX, y: e.clientY, moved });
      },
      onPointerUp(e: PointerEvent) {
        const d = dragRef.current;
        if (!d || d.pointerId !== e.pointerId) return;
        // A dropped piece flies on from where it was let go.
        const dropped = pictureOf(document.querySelector(".ghost"));
        updateDrag(null);
        if (!d.moved) return tap(d.button);
        const box = trayRef.current!.getBoundingClientRect();
        const onTray =
          e.clientX >= box.left && e.clientX <= box.right &&
          e.clientY >= box.top && e.clientY <= box.bottom;
        if (d.from === "shelf" && onTray) change(d.place, 1, dropped);
        if (d.from === "tray" && !onTray) change(d.place, -1);
      },
      onPointerCancel: () => updateDrag(null),
      // Keyboard activation arrives as a click with no pointer (detail 0).
      onClick(e: { detail: number; currentTarget: Element }) {
        if (e.detail === 0 && !solved) tap(e.currentTarget);
      },
    };
  }

  const digits = split(target);
  // The room each kind needs for the most of it the level ever asks for: a level of small numbers is drawn bigger.
  const room = (p: Place) => (most[p] >= 9 ? items[p].area : items[p].extent(most[p]));
  // Each kind's column is as wide as its pieces, at one scale for all, and the three stand together in the middle.
  const scale = fit && Math.min(fit.height / Math.max(...range.places.map((p) => room(p).height)), fit.width / range.places.reduce((sum, p) => sum + room(p).width, 0));
  const columns = scale
    ? `minmax(0, 1fr) ${range.places.map((p) => `${Math.round(Math.max(MIN_COLUMN, spread(items[p], tray[p]) * scale))}px`).join(" ")} minmax(0, 1fr)`
    : `0 ${range.places.map((p) => `minmax(0, ${room(p).width}fr)`).join(" ")} 0`;

  return (
    <main className="game play">
      <header>
        <GameNav game="stocking" />
        <h1 className="title">Stock the {items.subject}</h1>
        <TurnBadge turn={session.turn} score={session.score} level={`${range.min} to ${range.max}`} />
      </header>

      {/* What the number means: its parts on top, and under each column how many pieces make that part. */}
      <div ref={boardRef} className="board board-stock" style={{ gridTemplateColumns: columns }}>
        <p className="sr-only" aria-live="polite">
          Make {target}
        </p>
        <NumberParts target={target} places={range.places} />
        <LiveWorld
          ref={trayRef}
          className={`tray${drag?.from === "shelf" && drag.moved ? " tray-ready" : ""}${solved ? " tray-solved" : ""}`}
          style={{ gridTemplateColumns: "subgrid" }}
        >
          {range.places.map((place, i) => (
              <div key={place} data-count={tray[place]} className={`column column-${place}`} style={{ gridColumn: i + 2 }} role="group" aria-label={`${countLabel(names, place, tray[place])} on the tray`}>
                {tray[place] > 0 && (
                  <button type="button" className="placed" disabled={solved} aria-label={`Take away 1 ${names[place].one}`} {...draggable(place, "tray")}>
                    <TrayArea
                      item={items[place]}
                      count={tray[place]}
                      hidden={hiddenIn(place)}
                      // Toward the middle: the first kind keeps right, the last keeps left.
                      align={i === 0 ? "xMax" : i === range.places.length - 1 ? "xMin" : "xMid"}
                      most={most[place]}
                    />
                  </button>
                )}
              </div>
          ))}
        </LiveWorld>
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
                  // The new piece flies in from the picture above.
                  onClick={(e) => change(place, 1, e.currentTarget.closest(".stepper")?.querySelector(".art")?.getBoundingClientRect())}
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
              <button type="button" className="primary" onClick={checkAnswer} disabled={!!assembly || !!hidden || arrivals.length > 0}>
                Check
              </button>
            </>
          )}
        </div>
      </div>

      {arrivals.map((a) => (
        <ArrivalFlight key={a.id} arrival={a} item={items[a.place]} onLanded={landArrival} />
      ))}

      {assembly && <AssemblyLayer assembly={assembly} onDone={land} />}

      {solved && !session.finished && (
        <SolvedSplash message={verdict?.message ?? ""} points={points} next={session.lastTurn ? "Finish" : "Next number"} onNext={next} />
      )}

      {session.finished && <FinishSplash score={session.score} onAgain={playAgain} menuHref="/stocking/" />}

      {drag?.moved && (
        <div className="ghost" style={{ left: drag.x, top: drag.y }}>
          <ArtView item={items[drag.place]} className={`art-${drag.place}`} still />
        </div>
      )}
    </main>
  );
}
