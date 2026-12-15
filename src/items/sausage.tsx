import { SAUSAGE_KIT } from "./3d/sausage";
import { crateSet } from "./crate-set";

export const sausage = crateSet(
  {
    id: "sausage",
    subject: "sausages",
    title: "Sausage Count",
    footnote: "*Not for the barbecue. Please do not grill the screen.",
    names: {
      ones: { name: "sausage", plural: "sausages", description: "A sausage is the smallest piece." },
      tens: { name: "pack", plural: "packs", description: "A pack holds 10 sausages side by side." },
      hundreds: { name: "box", plural: "boxes", description: "A box holds 10 packs: 2 side by side, piled 5 high." },
    },
  },
  SAUSAGE_KIT,
);
