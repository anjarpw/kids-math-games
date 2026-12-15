import { crateSet } from "./crate-set";
import { onTop } from "./iso";

const U = 84;
const V = 50;

/** The same ten places every time, spread out so no two candies touch. */
function scatter() {
  let seed = 7;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let gap = 17; gap > 8; gap -= 1) {
    const slots: { u: number; v: number; rot: number }[] = [];
    for (let tries = 0; tries < 400 && slots.length < 10; tries += 1) {
      const u = 16 + next() * (U - 32);
      const v = 10 + next() * (V - 20);
      const rot = Math.round(next() * 180);
      if (slots.every((s) => Math.hypot(s.u - u, s.v - v) >= gap)) slots.push({ u, v, rot });
    }
    if (slots.length === 10) return slots;
  }
  throw new Error("no room for ten candies");
}

/** A wrapped sweet lying flat, turned by `rot`. (0, 0) is its middle on the ground. */
function Candy({ rot = 0 }: { rot?: number }) {
  const slab = (z: number, body: string, twist: string) => (
    <g transform={onTop(z)}>
      <g transform={`rotate(${rot})`}>
        <polygon points="-6,0 -12,-4.5 -12,4.5" fill={twist} />
        <polygon points="6,0 12,-4.5 12,4.5" fill={twist} />
        <ellipse cx={0} cy={0} rx={7} ry={4.6} fill={body} />
      </g>
    </g>
  );
  return (
    <>
      {slab(0, "#c8472f", "#e86a52")}
      {slab(3, "#ff7a3d", "#ffd23f")}
      <g transform={onTop(3.2)}>
        <g transform={`rotate(${rot})`}>
          <rect x={-1.6} y={-4.6} width={3.2} height={9.2} fill="#ffd23f" />
        </g>
      </g>
    </>
  );
}

export const candy = crateSet({
  id: "candy",
  subject: "candies",
  title: "Candy Count",
  footnote: "*These candies are for counting only. Please do not lick the screen.",
  names: {
    ones: { name: "candy", plural: "candies", description: "A candy is the smallest piece." },
    tens: { name: "sachet", plural: "sachets", description: "A sachet holds 10 candies." },
    hundreds: { name: "box", plural: "boxes", description: "A box holds 10 sachets, laid flat in a pile." },
  },
  thing: { Art: Candy, box: { x: -15, y: -12, width: 30, height: 24 }, height: 4, cell: 26 },
  tray: {
    u: U,
    v: V,
    rim: 7,
    slots: scatter(),
    faces: { top: "#3fb8c9", left: "#2e97a8", right: "#217686" },
    crimp: "#7fd9e6",
  },
  stack: {
    cols: 1,
    layers: 10,
    layer: 12,
    box: { top: "#d9a86c", left: "#c4905a", right: "#a8773f", band: "#efe3c8" },
  },
});
