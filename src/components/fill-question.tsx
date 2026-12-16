import { useEffect, useRef } from "react";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] as const;

/**
 * The question once the board shows the answer: so, what is it? A sum with a
 * blank to type into. It pops up beside the board, not over it, so the board
 * can still be read.
 */
export function FillQuestion({
  lead,
  equation,
  typed,
  note,
  onPress,
  onErase,
  onAnswer,
}: {
  lead: string;
  equation: string;
  typed: string;
  note: string;
  onPress: (digit: string) => void;
  onErase: () => void;
  onAnswer: () => void;
}) {
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => ok.current?.focus(), []);
  return (
    <div className="tour-ask" role="dialog" aria-label={`What is ${equation}?`}>
      <p className="tour-ask-lead">{lead}</p>
      <p className="tour-ask-sum">
        {equation} = <span className={`tour-ask-blank${typed ? " tour-ask-typed" : ""}`}>{typed || "?"}</span>
      </p>
      <p className="tour-ask-note" role="status">
        {note}
      </p>
      <div className="keypad">
        {DIGITS.map((k) => (
          <button key={k} type="button" className="key" onClick={() => onPress(k)}>
            {k}
          </button>
        ))}
      </div>
      <div className="actions">
        <button type="button" className="secondary" onClick={onErase} disabled={typed === ""} aria-label="Erase the last digit">
          Erase
        </button>
        <button ref={ok} type="button" className="primary" onClick={onAnswer}>
          OK
        </button>
      </div>
    </div>
  );
}
