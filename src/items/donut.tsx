import { crateSet, gridSlots } from "./crate-set";

const CELL = 34;
const RX = 16;
const RY = 9.2;
const T = 8; // how thick the dough is

const SPRINKLES = [
  { x: -8, y: -2, r: 20, c: "#fff" },
  { x: -2, y: -5, r: -30, c: "#ffd84a" },
  { x: 6, y: -3, r: 60, c: "#7fd6ff" },
  { x: 10, y: 1, r: 10, c: "#fff" },
  { x: 2, y: 5, r: 80, c: "#ffd84a" },
  { x: -7, y: 4, r: -50, c: "#7fd6ff" },
  { x: -11, y: 0, r: 40, c: "#ffd84a" },
  { x: 8, y: 5, r: -20, c: "#fff" },
];

/** A donut lying flat. (0, 0) is the middle of where it touches the ground. */
function Donut() {
  return (
    <>
      <ellipse cx={0} cy={0} rx={RX} ry={RY} fill="#b9803f" />
      <rect x={-RX} y={-T} width={2 * RX} height={T} fill="#b9803f" />
      <ellipse cx={0} cy={-T} rx={RX} ry={RY} fill="#e3a65a" />
      <ellipse cx={0} cy={-T} rx={RX - 1.5} ry={RY - 1} fill="#ff8db7" />
      {[-12, -5, 4, 11].map((x, i) => (
        <circle key={x} cx={x} cy={-T + RY - 3 + (i % 2) * 1.5} r={2.6} fill="#ff8db7" />
      ))}
      {SPRINKLES.map((s, i) => (
        <rect key={i} x={s.x - 2} y={-T + s.y - 0.6} width={4} height={1.4} rx={0.7} fill={s.c} transform={`rotate(${s.r} ${s.x} ${-T + s.y})`} />
      ))}
      <ellipse cx={0} cy={-T} rx={4.6} ry={2.6} fill="#8a5a26" />
      <ellipse cx={-9} cy={-T - 3.5} rx={3} ry={1} fill="#fff" opacity="0.5" transform={`rotate(-20 -9 ${-T - 3.5})`} />
    </>
  );
}

export const donut = crateSet({
  id: "donut",
  subject: "donuts",
  title: "Donut Count",
  footnote: "*These donuts are not edible. Please do not bite the screen.",
  names: {
    ones: { name: "donut", plural: "donuts", description: "A donut is the smallest piece." },
    tens: { name: "box", plural: "boxes", description: "A box holds 10 donuts, in 2 rows of 5." },
    hundreds: { name: "stack", plural: "stacks", description: "A stack is 10 boxes, piled up." },
  },
  thing: { Art: Donut, box: { x: -RX, y: -(T + RY), width: 2 * RX, height: T + 2 * RY }, height: 10, cell: CELL },
  tray: {
    u: 5 * CELL,
    v: 2 * CELL,
    rim: 6,
    slots: gridSlots(CELL),
    faces: { top: "#ff9ec1", left: "#f07aa5", right: "#d65b8a" },
    inner: "#ffd3e3",
    lid: { top: "#ff8db7", left: "#f07aa5", right: "#d65b8a", band: "#fff4f8" },
  },
  stack: { cols: 1, layers: 10, layer: 20 },
});
