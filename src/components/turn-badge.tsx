import { TURNS } from "./use-session";

/** The level being played, which number of the game this is, and the stars won so far. */
export function TurnBadge({ turn, score, level }: { turn: number; score: number; level?: string }) {
  return (
    <p className="turn" aria-label={`${level ? `Level ${level}. ` : ""}Number ${turn} of ${TURNS}. ${score} stars.`}>
      {level && <span className="turn-level">{level}</span>}
      <span>
        {turn}/{TURNS}
      </span>
      <span className="turn-score">★ {score}</span>
    </p>
  );
}
