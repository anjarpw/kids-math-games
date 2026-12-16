/*
 * The chosen character's theme, without the pictures: plain values, so the
 * page's layout (rendered ahead of time) can use them too.
 */

/** Where the chosen character is kept. */
export const CHARACTER_KEY = "character";

/** Kinara and Queen have the pink theme; everyone else (the cat and Haskell) the blue one. */
export const PINK = ["kinara", "queen"];

export const themeOf = (id: string | null) => (id && PINK.includes(id) ? "pink" : "blue");

/** Sets the theme before the page is first painted, so it never flashes in the wrong colours: a script for the page's <head>. */
export const THEME_SCRIPT = `try{document.documentElement.dataset.theme=${JSON.stringify(PINK)}.indexOf(localStorage.getItem(${JSON.stringify(CHARACTER_KEY)}))>=0?"pink":"blue"}catch(e){}`;
