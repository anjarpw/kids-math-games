import { MONEY_KIT } from "./3d/money";
import { crateSet } from "./crate-set";

export const money = crateSet(
  {
    id: "money",
    subject: "money",
    footnote: "*Play money. It still won't buy any chocolate, sadly.",
    names: {
      ones: { name: "$1 coin", plural: "$1 coins", description: "A $1 coin is the smallest piece." },
      tens: { name: "$10 bill", plural: "$10 bills", description: "A $10 bill is worth 10 coins." },
      hundreds: { name: "$100 bill", plural: "$100 bills", description: "A $100 bill is worth 10 $10 bills." },
    },
  },
  MONEY_KIT,
);
