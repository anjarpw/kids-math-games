// Rules of the addition game. No React here, so it is easy to test and reuse.

import { split, type Names, type Verdict } from "./stocking";

export type Sum = { a: number; b: number };

/** Two numbers, each at least 1, that add up to something in the range. Never the same pair twice running. */
export function randomSum(range: { min: number; max: number }, previous?: Sum): Sum {
  let next: Sum;
  do {
    const total = Math.max(2, range.min) + Math.floor(Math.random() * (range.max - Math.max(2, range.min) + 1));
    const a = 1 + Math.floor(Math.random() * (total - 1));
    next = { a, b: total - a };
  } while (previous && next.a === previous.a && next.b === previous.b);
  return next;
}

/** Where ten of a place make one of the next, when the two numbers are put together. */
export function carries({ a, b }: Sum) {
  const x = split(a);
  const y = split(b);
  const ones = x.ones + y.ones >= 10;
  const tens = x.tens + y.tens + (ones ? 1 : 0) >= 10;
  return { ones, tens };
}

/** Is the typed number the sum? One hint at a time, smallest place first, the way the sum is worked out. */
export function checkSum(sum: Sum, guess: number | null, names: Names): Verdict {
  if (guess === null) return { solved: false, message: "Type the number first." };
  const total = sum.a + sum.b;
  if (guess === total) return { solved: true, message: `Yes! ${sum.a} + ${sum.b} = ${total}.` };

  const want = split(total);
  const got = split(guess);
  const carry = carries(sum);
  if (got.ones !== want.ones) {
    return { solved: false, message: carry.ones ? `Add the ${names.ones.many} again. 10 ${names.ones.many} make 1 ${names.tens.one}!` : `Add the ${names.ones.many} again.` };
  }
  if (got.tens !== want.tens) {
    return {
      solved: false,
      message: carry.ones ? `Add the ${names.tens.many} again. Count the ${names.tens.one} made of ${names.ones.many} too!` : `Add the ${names.tens.many} again.`,
    };
  }
  if (got.hundreds !== want.hundreds) {
    return {
      solved: false,
      message: carry.tens ? `Add the ${names.hundreds.many} again. Count the ${names.hundreds.one} made of ${names.tens.many} too!` : `Add the ${names.hundreds.many} again.`,
    };
  }
  return { solved: false, message: "Add again." };
}

export const ADDITION_TITLE = "Add It Up";
