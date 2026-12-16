/** The games on the home screen. A game without `href` is not ready yet. */
export const GAMES = [
  { id: "stocking", name: "Stocking", description: "See a number, make it with chocolate.", href: "/stocking/" },
  { id: "counting", name: "Counting", description: "See the chocolate, write the number.", href: "/counting/" },
  { id: "addition", name: "Addition", description: "Two baskets of chocolate. How many in all?", href: "/addition/" },
  { id: "balance", name: "Balance Weight", description: "Find the difference that makes it balance.", href: "/balance/" },
  { id: "tour", name: "The Number Tour", description: "Tour the hundred board to add and take away.", href: "/tour/" },
  { id: "times", name: "The Times Grid", description: "Stretch the boxes from the corner to multiply.", href: "/times/" },
] as const satisfies readonly { id: string; name: string; description: string; href?: string }[];
