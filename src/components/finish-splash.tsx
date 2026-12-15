"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Cat, ConfettiShower, makeConfetti, type Confetti } from "./celebration";
import { MAX_SCORE } from "./use-session";

function praise(score: number) {
  const share = score / MAX_SCORE;
  if (share === 1) return "Purr-fect! Every number right first time!";
  if (share >= 0.8) return "Meow! You are a super counter!";
  if (share >= 0.5) return "Meow! Great counting!";
  return "Meow! You did all ten. Well done!";
}

/** The whole screen at the end of a game: the cat cheers and shows the score. */
export function FinishSplash({ score, onAgain, menuHref }: { score: number; onAgain: () => void; menuHref: string }) {
  // Made once, when the splash opens: confetti is random.
  const [confetti] = useState<Confetti>(() => makeConfetti(120));
  const again = useRef<HTMLButtonElement>(null);
  useEffect(() => again.current?.focus(), []);

  return (
    <div className="splash" role="dialog" aria-modal="true" aria-labelledby="splash-title">
      <ConfettiShower pieces={confetti} />
      <div className="splash-card">
        <Cat />
        <h2 id="splash-title" className="title">
          Well done!
        </h2>
        <p className="splash-praise">{praise(score)}</p>
        <p className="splash-score">
          <span>Stars</span>
          <strong>
            ★ {score}
            <small> / {MAX_SCORE}</small>
          </strong>
        </p>
        <div className="actions">
          <Link href={menuHref} className="secondary">
            Menu
          </Link>
          <button ref={again} type="button" className="primary" onClick={onAgain}>
            Play again
          </button>
        </div>
      </div>
    </div>
  );
}
