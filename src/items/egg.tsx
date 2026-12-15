import { EGG_KIT } from "./3d/egg";
import { crateSet } from "./crate-set";

export const egg = crateSet(
  {
    id: "egg",
    subject: "eggs",
    title: "Egg Count",
    footnote: "*No eggs were harmed. Please do not crack the screen.",
    names: {
      ones: { name: "egg", plural: "eggs", description: "An egg is the smallest piece." },
      tens: { name: "carton", plural: "cartons", description: "A carton holds 10 eggs, in 2 rows of 5." },
      hundreds: { name: "crate", plural: "crates", description: "A crate holds 10 cartons: 2 side by side, piled 5 high." },
    },
  },
  EGG_KIT,
);
