import { TURNS } from "./use-session";

/** Which number of the game this is, and the stars won so far. */
export function TurnBadge({ turn, score }: { turn: number; score: number }) {
  return (
    <p className="turn" aria-label={`Number ${turn} of ${TURNS}. ${score} stars.`}>
      <span>
        {turn}/{TURNS}
      </span>
      <span className="turn-score">★ {score}</span>
    </p>
  );
}
