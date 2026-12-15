import { crateSet, gridSlots } from "./crate-set";

const CELL = 27;
const EGG = "M0,0 C9,0 11,-8 11,-13 C11,-19 6,-26 0,-26 C-6,-26 -11,-19 -11,-13 C-11,-8 -9,0 0,0 Z";

/** An egg standing on its wide end. (0, 0) is where it touches the ground. */
function Egg() {
  return (
    <>
      <path d={EGG} fill="#e4cfa6" />
      <path d={EGG} fill="#fbf3e4" transform="translate(-1.5 -1) scale(0.9)" />
      <ellipse cx={-4} cy={-17} rx={2.4} ry={4.2} fill="#ffffff" opacity="0.85" transform="rotate(18 -4 -17)" />
    </>
  );
}

export const egg = crateSet({
  id: "egg",
  subject: "eggs",
  title: "Egg Count",
  footnote: "*No eggs were harmed. Please do not crack the screen.",
  names: {
    ones: { name: "egg", plural: "eggs", description: "An egg is the smallest piece." },
    tens: { name: "cart", plural: "carts", description: "A cart holds 10 eggs, in 2 rows of 5." },
    hundreds: { name: "stack", plural: "stacks", description: "A stack is 10 carts, piled up." },
  },
  thing: { Art: Egg, box: { x: -11, y: -26, width: 22, height: 26 }, height: 26, cell: CELL },
  tray: {
    u: 5 * CELL,
    v: 2 * CELL,
    rim: 8,
    slots: gridSlots(CELL),
    faces: { top: "#5aa0d6", left: "#4685b8", right: "#386d97" },
    inner: "#3f7fb0",
    cart: { wheel: "#2a3140", hub: "#aab4c4", handle: "#2a3140" },
  },
  stack: {
    cols: 1,
    layers: 10,
    layer: 34,
    posts: { top: "#c89558", left: "#a97a3f", right: "#8a6130" },
  },
});
