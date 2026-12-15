"use client";

import Link from "next/link";
import { CheerSplash } from "./cheer-splash";
import { MAX_SCORE } from "./use-session";

function praise(score: number) {
  const share = score / MAX_SCORE;
  if (share === 1) return "Purr-fect! Every number right first time!";
  if (share >= 0.8) return "Meow! You are a super counter!";
  if (share >= 0.5) return "Meow! Great counting!";
  return "Meow! You did all ten. Well done!";
}

/** The end of a game, over the page: the cat cheers and shows the score. */
export function FinishSplash({
  score,
  onAgain,
  menuHref,
}: {
  score: number;
  onAgain: () => void;
  menuHref: string;
}) {
  return (
    <CheerSplash
      title="Well done!"
      confetti={120}
      actions={
        <>
          <Link href={menuHref} className="secondary">
            Menu
          </Link>
          <button type="button" className="primary" onClick={onAgain}>
            Play again
          </button>
        </>
      }
    >
      <p className="balloon-text">{praise(score)}</p>
      <p className="splash-score">
        <span>Stars</span>
        <strong>
          ★ {score}
          <small> / {MAX_SCORE}</small>
        </strong>
      </p>
    </CheerSplash>
  );
}
