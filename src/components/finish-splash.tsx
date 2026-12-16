"use client";

import Link from "next/link";
import { useCharacter } from "./character";
import { CheerSplash } from "./cheer-splash";
import { MAX_SCORE } from "./use-session";

function praise(score: number, cheer: string) {
  const share = score / MAX_SCORE;
  if (share === 1) return `${cheer === "Meow!" ? "Purr-fect!" : "Perfect!"} Every number right first time!`;
  if (share >= 0.8) return `${cheer} You are a super counter!`;
  if (share >= 0.5) return `${cheer} Great counting!`;
  return `${cheer} You did all ten. Well done!`;
}

/** The end of a game, over the page: the chosen character cheers and shows the score. */
export function FinishSplash({
  score,
  onAgain,
  menuHref,
}: {
  score: number;
  onAgain: () => void;
  menuHref: string;
}) {
  const { cheer } = useCharacter();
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
      <p className="balloon-text">{praise(score, cheer)}</p>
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
