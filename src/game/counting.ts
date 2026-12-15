import { split, WRITTEN_ORDER, countLabel, type Names, type Verdict } from "./stocking";

/** The most digits a typed answer can have: the biggest range ends at 999. */
export const MAX_DIGITS = 3;

/** Does the typed number match what is on the table? One hint at a time, biggest piece first. */
export function checkGuess(target: number, guess: number | null, names: Names): Verdict {
  if (guess === null) return { solved: false, message: "Type the number first." };

  const want = split(target);
  if (guess === target) {
    const parts = WRITTEN_ORDER.filter((p) => want[p] > 0).map((p) => countLabel(names, p, want[p]));
    const sentence = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];
    return { solved: true, message: `Yes! ${target} is ${sentence}.` };
  }

  const got = split(guess);
  for (const place of WRITTEN_ORDER) {
    if (got[place] !== want[place]) return { solved: false, message: `Count the ${names[place].many} again.` };
  }
  return { solved: false, message: "Count again." };
}

/** The headline of the counting game's screens. */
export const COUNTING_TITLE = "Count the Chocolate";
