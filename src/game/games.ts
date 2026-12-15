/** The games on the home screen. A game without `href` is not ready yet. */
export const GAMES = [
  { id: "stocking", name: "Stocking", description: "See a number, make it with chocolate.", href: "/stocking/" },
  { id: "counting", name: "Counting", description: "See the chocolate, write the number.", href: "/counting/" },
  { id: "addition", name: "Addition", description: "Put two numbers together." },
  { id: "balance", name: "Balance Weight", description: "Find the difference that makes it balance." },
] as const satisfies readonly { id: string; name: string; description: string; href?: string }[];
