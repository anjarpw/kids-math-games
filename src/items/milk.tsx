import { crateSet, gridSlots } from "./crate-set";
import { Block, COS, point } from "./iso";

const CELL = 24;
const A = 10; // half the width of a carton
const H = 44; // how tall its sides are
const PEAK = 6; // how much the gable rises

const TOP = "#8fe6f2";
const LEFT = "#35c4dc";
const RIGHT = "#1fa3bd";

/** The cow, drawn flat on a face that is 2 * A wide: x across, y up from the bottom. */
function Cow() {
  return (
    <>
      <rect x={0} y={-H} width={2 * A} height={7} fill="#ffffff" opacity="0.9" />
      <ellipse cx={A} cy={-24} rx={7.5} ry={6.5} fill="#ffffff" />
      <ellipse cx={A - 7.5} cy={-28} rx={2.6} ry={1.6} fill="#ffffff" transform={`rotate(-30 ${A - 7.5} -28)`} />
      <ellipse cx={A + 7.5} cy={-28} rx={2.6} ry={1.6} fill="#ffffff" transform={`rotate(30 ${A + 7.5} -28)`} />
      <path d={`M${A - 5},-29 q-1,-4 -3,-4 M${A + 5},-29 q1,-4 3,-4`} stroke="#f1d9a3" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <ellipse cx={A - 3.5} cy={-27} rx={2.6} ry={2.2} fill="#2a3140" />
      <ellipse cx={A + 5} cy={-22} rx={1.6} ry={2} fill="#2a3140" />
      <ellipse cx={A} cy={-20} rx={4.8} ry={3} fill="#ffb3c7" />
      <circle cx={A - 1.8} cy={-20} r={0.7} fill="#c0607c" />
      <circle cx={A + 1.8} cy={-20} r={0.7} fill="#c0607c" />
      <circle cx={A - 2.8} cy={-24.5} r={0.9} fill="#2a3140" />
      <circle cx={A + 2.8} cy={-24.5} r={0.9} fill="#2a3140" />
      <rect x={0} y={-6} width={2 * A} height={6} fill="#ffffff" opacity="0.9" />
    </>
  );
}

/** A tetrapack standing on the ground. (0, 0) is the middle of where it touches the ground. */
function Carton() {
  const c = 2 * A;
  return (
    <g transform={`translate(0 ${-A})`}>
      <Block u={c} v={c} z0={0} z1={H} top={TOP} left={LEFT} right={RIGHT} />
      {/* the gable roof */}
      <polygon points={`${point(0, c, H)} ${point(c, c, H)} ${point(c, A, H + PEAK)} ${point(0, A, H + PEAK)}`} fill={TOP} />
      <polygon points={`${point(c, 0, H)} ${point(c, c, H)} ${point(c, A, H + PEAK)}`} fill={RIGHT} />
      <polygon points={`${point(0, A, H + PEAK)} ${point(c, A, H + PEAK)} ${point(c, A + 2, H + PEAK)} ${point(0, A + 2, H + PEAK)}`} fill="#ffffff" />
      <g transform={`translate(${point(0, c, 0)}) matrix(${COS} 0.5 0 1 0 0)`}>
        <Cow />
      </g>
    </g>
  );
}

export const milk = crateSet({
  id: "milk",
  subject: "milk",
  title: "Milk Count",
  footnote: "*Cows were not bothered. Please do not shake the screen.",
  names: {
    ones: { name: "carton", plural: "cartons", description: "A carton is the smallest piece." },
    tens: { name: "box", plural: "boxes", description: "A box holds 10 cartons, in 2 rows of 5." },
    hundreds: { name: "big box", plural: "big boxes", description: "A big box holds 10 boxes: 2 side by side, piled 5 high." },
  },
  thing: { Art: Carton, box: { x: -18, y: -56, width: 36, height: 67 }, height: 50, cell: CELL },
  tray: {
    u: 5 * CELL,
    v: 2 * CELL,
    rim: 8,
    slots: gridSlots(CELL),
    faces: { top: "#f4f7fa", left: "#dfe7ee", right: "#c3cfd9" },
    inner: "#cfe9f2",
  },
  stack: {
    cols: 2,
    layers: 5,
    layer: 60,
    box: { top: "#d9a86c", left: "#c4905a", right: "#a8773f", band: "#efe3c8" },
  },
});
