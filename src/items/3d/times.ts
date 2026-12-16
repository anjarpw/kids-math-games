import { BoxGeometry, CanvasTexture, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Shape, SphereGeometry, SRGBColorSpace, Vector2, type Material, type Object3D } from "three";
import { group, paint } from "./core";
import { TILE } from "./tour";

/*
 * The times grid, in 3D, a piece per cell: "times/cell/empty", a flat white
 * cell edged with a line, and "times/cell/<row>/<k>", a cell in the area,
 * raised a little, in its row's colour, showing k, its count from the corner;
 * or, with a style, "times/cell/<row>/<k>/car", a thing standing on it that
 * carries the count: a car with it on its roof, a house with it by the door,
 * or a nutcracker with it on his hat. A k of 0 shows no count at all. Built square to the screen, like the tour's cells; origin the middle, on
 * the ground. And "times/measure/<across|down>/<n>": a dimension line n cells
 * long, lying on the ground by the area's edge, with the count in a badge at
 * its middle; across runs left to right, down runs back to front.
 */

/** What fills the area: the counts themselves, or things carrying them. */
export const STYLES = ["number", "car", "house", "nutcracker", "snowman"] as const;
export type CellStyle = (typeof STYLES)[number];
export const STYLE_NAMES: Record<CellStyle, string> = { number: "Blocks", car: "Cars", house: "Houses", nutcracker: "Nutcrackers", snowman: "Snowmen" };

/** How high a cell in the area stands. */
export const FILLED = 6;
/** A colour for each row of the area, so the rows show: so many rows of so many. */
const ROWS = ["#ffd3d3", "#ffe2c0", "#fff1a8", "#e2f5c2", "#c8efe0", "#cbe6ff", "#d8dbff", "#e9d5ff", "#ffd5ee", "#f3e4cf"];
const INK = "#1b2a4e";
/** Brighter colours for the rows' things: cars, roofs. */
const BRIGHT = ["#e5484d", "#ea6c0a", "#e0a400", "#3f9b2f", "#0f9c79", "#1f86d6", "#4f5bd5", "#8e4ec6", "#d23f97", "#9a6a3a"];

function darker(hex: string, by = 0.18) {
  const n = parseInt(hex.slice(1), 16);
  const c = (shift: number) => Math.round(((n >> shift) & 255) * (1 - by));
  return `rgb(${c(16)}, ${c(8)}, ${c(0)})`;
}

/** The ground under each look's things: grass for houses, asphalt for cars, a carpet for the nutcrackers. */
/** No edge: cells side by side make one seamless ground. */
const GROUNDS: Partial<Record<CellStyle, { colour: string; texture?: (ctx: CanvasRenderingContext2D, size: number) => void }>> = {
  house: { colour: "#6dbb4a" },
  car: {
    colour: "#4a4f58",
    texture(ctx, size) {
      // Grit in the asphalt.
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? "rgba(255, 255, 255, 0.12)" : "rgba(0, 0, 0, 0.18)";
        ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
      }
    },
  },
  nutcracker: {
    // A muted slate, so the nutcrackers' faces stand out on it.
    colour: "#56607c",
    texture(ctx, size) {
      // A carpet's pattern: small gold diamonds, and pile.
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.12)";
        ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
      }
      ctx.fillStyle = "rgba(255, 200, 110, 0.35)";
      for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75], [0.5, 0.5]]) {
        ctx.beginPath();
        ctx.moveTo(x * size, y * size - 12);
        ctx.lineTo(x * size + 9, y * size);
        ctx.lineTo(x * size, y * size + 12);
        ctx.lineTo(x * size - 9, y * size);
        ctx.fill();
      }
    },
  },
  snowman: {
    // Ice: pale, with faint white streaks where it froze.
    colour: "#d6eef8",
    texture(ctx, size) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 30 + Math.random() * 40, y - 10 - Math.random() * 20);
        ctx.stroke();
      }
    },
  },
};

/** Open water, round the snowmen's ice: ripples. */
function ripples(ctx: CanvasRenderingContext2D, size: number) {
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.beginPath();
    ctx.arc(x, y, 14 + Math.random() * 10, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
}

/** A cell's top: its colour (and the ground's texture, if any), its edge, and a number in the middle, if any. */
function face(colour: string, edge: string | null, k: number | null, texture?: (ctx: CanvasRenderingContext2D, size: number) => void): Material {
  if (typeof document === "undefined") return paint(colour);
  const size = 192;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, size, size);
  texture?.(ctx, size);
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = size * 0.04;
    ctx.strokeRect(0, 0, size, size);
  }
  if (k !== null) {
    ctx.fillStyle = INK;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 ${size * (k >= 100 ? 0.36 : 0.44)}px 'Nunito Variable', sans-serif`;
    ctx.fillText(String(k), size / 2, size * 0.54);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, roughness: 0.6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.25 });
}

function square(object: Object3D) {
  const g = new Group();
  g.add(object);
  g.rotation.y = Math.PI / 4;
  return group(g);
}

/** Around the area, outside it: for houses a jungle, for cars a darker asphalt, for nutcrackers a deeper carpet, for snowmen open water. */
const OUTSIDE: Partial<Record<CellStyle, string>> = { house: "#3f8a35", car: "#2c3036", nutcracker: "#16257a", snowman: "#2f7fc1" };

/** A cell outside the area: a flat white cell; or, round the things, their surroundings, flat on the ground. */
function empty(style: CellStyle = "number", seed = 0) {
  const colour = OUTSIDE[style];
  const texture = style === "snowman" ? ripples : GROUNDS[style]?.texture;
  const cell = new Mesh(new PlaneGeometry(TILE, TILE), colour ? face(colour, null, null, texture) : face("#ffffff", "#b9c2d6", null));
  cell.rotation.x = -Math.PI / 2;
  const g = new Group();
  g.add(cell);
  if (style === "house") g.add(...jungle(seed));
  return square(g);
}

/** A jungle cell's trees: several, of all sorts, packed in, none too tall, so the houses behind still show. */
function jungle(seed: number): Object3D[] {
  const random = seeded(seed + 7);
  const leaves = [paint("#2f7d3a", { rough: 0.7 }), paint("#3f9b2f", { rough: 0.7 }), paint("#1f6a34", { rough: 0.7 }), paint("#5aa83a", { rough: 0.7 })];
  const trunk = paint("#7a4e25", { rough: 0.8 });
  const parts: Object3D[] = [];
  const count = 4 + Math.floor(random() * 3);
  for (let i = 0; i < count; i++) {
    const x = (random() - 0.5) * (TILE - 12);
    const z = (random() - 0.5) * (TILE - 12);
    const leaf = leaves[Math.floor(random() * leaves.length)];
    const size = 0.75 + random() * 0.45;
    if (random() < 0.55) {
      parts.push(put(new Mesh(new CylinderGeometry(1.6 * size, 2 * size, 7 * size, 8), trunk), x, 3.5 * size, z), put(new Mesh(new SphereGeometry(7.5 * size, 14, 10), leaf), x, 12 * size, z));
    } else {
      parts.push(put(new Mesh(new CylinderGeometry(1.3 * size, 1.6 * size, 4 * size, 8), trunk), x, 2 * size, z), put(new Mesh(new ConeGeometry(6.5 * size, 16 * size, 12), leaf), x, 12 * size, z));
    }
  }
  return parts;
}

/** A count to print on a thing, w wide and h high: the number in white, edged dark so it reads on any colour, with nothing behind it. */
function plate(k: number, w: number, h: number): Material {
  if (typeof document === "undefined") return paint("#ffffff");
  const px = 160;
  const canvas = document.createElement("canvas");
  canvas.width = px;
  canvas.height = Math.round((px * h) / w);
  const ctx = canvas.getContext("2d")!;
  const size = Math.min(canvas.height * 0.9, px * (k >= 100 ? 0.5 : k >= 10 ? 0.66 : 0.85));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${size}px 'Nunito Variable', sans-serif`;
  ctx.lineJoin = "round";
  ctx.lineWidth = size * 0.16;
  ctx.strokeStyle = "rgba(20, 20, 40, 0.85)";
  ctx.strokeText(String(k), canvas.width / 2, canvas.height * 0.56);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(String(k), canvas.width / 2, canvas.height * 0.56);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, transparent: true, alphaTest: 0.1, depthWrite: false, roughness: 0.6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 });
}

const put = <T extends Object3D>(object: T, x: number, y: number, z: number) => {
  object.position.set(x, y, z);
  return object;
};
const boxAt = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Material) =>
  put(new Mesh(new BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
/** A plate lying flat, face up. */
const flatPlate = (k: number, w: number, h: number) => {
  const p = new Mesh(new PlaneGeometry(w, h), plate(k, w, h));
  p.rotation.x = -Math.PI / 2;
  return p;
};

/** How many models of car, and of house, there are. */
export const MODELS = 5;

/** A little random-number maker, the same every time for the same seed: so a cell keeps its look. */
function seeded(seed: number) {
  let t = seed * 2654435761;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** A count on a slope facing the viewer: rising `slope` radians, its middle at (x, y, z). */
function slopeLabel(k: number, w: number, h: number, slope: number, x: number, y: number, z: number) {
  const label = new Mesh(new PlaneGeometry(w, h), plate(k, w, h));
  label.rotation.x = -(Math.PI / 2 - slope);
  // A hair out from the slope.
  label.position.set(x, y + 0.4 * Math.cos(slope), z + 0.4 * Math.sin(slope));
  return label;
}

/** A gable roof: a triangular prism, `long` along x, `half` out to each eave, `high` to the ridge, from y0. */
function gable(long: number, half: number, high: number, y0: number, m: Material) {
  const shape = new Shape([new Vector2(-half, 0), new Vector2(half, 0), new Vector2(0, high)]);
  const geometry = new ExtrudeGeometry(shape, { depth: long, bevelEnabled: false });
  geometry.translate(0, 0, -long / 2);
  const roof = new Mesh(geometry, m);
  roof.rotation.y = Math.PI / 2;
  roof.position.y = y0;
  return roof;
}

const wheelsAt = (xs: number[], z: number, r: number, tyre: Material) =>
  xs.flatMap((x) =>
    [-z, z].map((zz) => {
      const wheel = put(new Mesh(new CylinderGeometry(r, r, 4, 20), tyre), x, r, zz);
      wheel.rotation.x = Math.PI / 2;
      return wheel;
    }),
  );

/** A car, facing right, its count on the roof: one of MODELS kinds, a sedan, a small car, a pickup, a minibus and a sports car. */
function car(row: number, k: number, model: number) {
  const body = paint(BRIGHT[row % BRIGHT.length], { rough: 0.4 });
  const glass = paint("#3a4a66", { rough: 0.15, metal: 0.2 });
  const tyre = paint("#2b2f36", { rough: 0.8 });
  const lamp = paint("#fff3b0", { rough: 0.2 });
  const dark = paint("#2b2f36", { rough: 0.6 });
  const label = (w: number, h: number, x: number, y: number) => (k > 0 ? [put(flatPlate(k, w, h), x, y + 0.3, 0)] : []);
  const lamps = (x: number, y: number) => [boxAt(x, x + 0.6, y, y + 3, -10, -5, lamp), boxAt(x, x + 0.6, y, y + 3, 5, 10, lamp)];
  switch (model % MODELS) {
    case 1: // a small car: short, its cabin tall
      return [
        boxAt(-17, 17, 4, 14, -12, 12, body),
        boxAt(-14, 8, 14, 27, -11, 11, body),
        boxAt(-12, 6, 16, 24, -11.4, 11.4, glass),
        boxAt(-14.4, 8.4, 16, 24, -9, 9, glass),
        ...lamps(17, 8),
        ...wheelsAt([-10, 10], 11.5, 5, tyre),
        ...label(18, 18, -3, 27),
      ];
    case 2: // a pickup: a cab at the front, an open bed behind
      return [
        boxAt(-24, 24, 4, 13, -13, 13, body),
        boxAt(2, 19, 13, 26, -12, 12, body),
        boxAt(4, 17, 15, 23, -12.4, 12.4, glass),
        boxAt(18.6, 19.4, 15, 23, -10, 10, glass),
        boxAt(-24, 1, 13, 18, -13, -11, body), // the bed's sides and back
        boxAt(-24, 1, 13, 18, 11, 13, body),
        boxAt(-24, -22, 13, 18, -13, 13, body),
        boxAt(-22, 1, 12.9, 13.2, -11, 11, dark), // the bed's floor
        ...lamps(24, 8),
        ...wheelsAt([-14, 14], 12, 5.5, tyre),
        ...label(14, 18, 10.5, 26),
      ];
    case 3: // a minibus: tall, windows all along
      return [
        boxAt(-22, 22, 4, 29, -12.5, 12.5, body),
        boxAt(-19, 15, 17, 25, -12.9, 12.9, glass),
        boxAt(21.5, 22.4, 16, 26, -10, 10, glass),
        ...lamps(22, 8),
        ...wheelsAt([-14, 14], 12, 5.5, tyre),
        ...label(26, 21, 0, 29),
      ];
    case 4: // a sports car: low and long, a small cabin, a spoiler
      return [
        boxAt(-25, 25, 3, 11, -13, 13, body),
        boxAt(-10, 7, 11, 18, -10, 10, body),
        boxAt(-8, 5, 12, 16.5, -10.4, 10.4, glass),
        boxAt(-10.4, 7.4, 12, 16.5, -8, 8, glass),
        boxAt(-25, -21, 15, 16.5, -12, 12, dark), // the spoiler
        boxAt(-24, -23, 11, 15, -9, -7, dark),
        boxAt(-24, -23, 11, 15, 7, 9, dark),
        ...lamps(25, 6),
        ...wheelsAt([-15, 15], 12.5, 5, tyre),
        ...label(16, 18, -1.5, 18),
      ];
    default: // a sedan
      return [
        boxAt(-23, 23, 4, 14, -13, 13, body),
        boxAt(-13, 9, 14, 25, -11, 11, body),
        boxAt(-11, 7, 16, 23, -11.4, 11.4, glass),
        boxAt(-13.4, 9.4, 16, 23, -9, 9, glass),
        ...lamps(23, 8),
        ...wheelsAt([-13, 13], 12, 5.5, tyre),
        ...label(20, 19, -2, 25),
      ];
  }
}

/**
 * A house, its count on the front of its roof: one of MODELS kinds, a
 * pyramid roof, a gable roof, two storeys with a flat roof, a wide cottage
 * and a round hut.
 */
function house(row: number, k: number, model: number) {
  const wall = paint("#fff4e0", { rough: 0.7 });
  const roofing = paint(BRIGHT[row % BRIGHT.length], { rough: 0.6 });
  const wood = paint("#9a6a3a", { rough: 0.7 });
  const glass = paint("#9fd3ff", { rough: 0.2 });
  const label = (w: number, h: number, slope: number, x: number, y: number, z: number) => (k > 0 ? [slopeLabel(k, w, h, slope, x, y, z)] : []);
  const front = (z: number, door: [number, number], windows: [number, number][], y = 11) => [
    boxAt(door[0], door[1], 0, 12, z, z + 0.6, wood),
    ...windows.map(([a, b]) => boxAt(a, b, y, y + 6, z, z + 0.4, glass)),
  ];
  switch (model % MODELS) {
    case 1: {
      // A gable roof, its ridge left to right.
      const slope = Math.atan2(14, 17);
      return [boxAt(-16, 16, 0, 20, -13, 13, wall), gable(38, 17, 14, 20, roofing), ...front(13, [-4, 4], [[-13, -7], [7, 13]]), ...label(22, 13, slope, 0, 27, 8.5)];
    }
    case 2:
      // Two storeys, a flat roof with a rim.
      return [
        boxAt(-13, 13, 0, 34, -12, 12, wall),
        boxAt(-14.5, 14.5, 34, 36.5, -13.5, 13.5, roofing),
        ...front(12, [-3.5, 3.5], [[-11, -6], [6, 11]], 13),
        ...front(12, [0, 0], [[-11, -6], [-2.5, 2.5], [6, 11]], 24),
        ...label(22, 19, Math.PI / 2, 0, 36.5, 0),
      ];
    case 3: {
      // A wide cottage, low walls under a big gable roof, and a chimney.
      const slope = Math.atan2(16, 18);
      return [
        boxAt(-18, 18, 0, 15, -14, 14, wall),
        gable(42, 18, 16, 15, roofing),
        boxAt(10, 15, 24, 36, -8, -3, wood),
        ...front(14, [-3, 3], [[-15, -9], [9, 15]], 6),
        ...label(24, 14, slope, 0, 23, 9),
      ];
    }
    case 4: {
      // A round hut under a round roof.
      const slope = Math.atan2(16, 19);
      return [
        put(new Mesh(new CylinderGeometry(14, 14, 18, 28), wall), 0, 9, 0),
        put(new Mesh(new ConeGeometry(19, 16, 28), roofing), 0, 26, 0),
        boxAt(-3.5, 3.5, 0, 12, 13.6, 14.4, wood),
        ...label(16, 11, slope, 0, 25, 9.8),
      ];
    }
    default: {
      // A pyramid roof and a chimney.
      const roof = put(new Mesh(new ConeGeometry(25, 15, 4), roofing), 0, 30.5, 0);
      roof.rotation.y = Math.PI / 4;
      return [
        boxAt(-16, 16, 0, 23, -14, 14, wall),
        roof,
        boxAt(8, 13, 28, 38, -8, -3, roofing),
        ...front(14, [-4, 4], [[-13, -7], [7, 13]], 12),
        ...label(22, 15, Math.atan2(15, 17.7), 0, 30.5, 8.85),
      ];
    }
  }
}

/** A few plants round a house, at the cell's corners, chosen by the seed: trees, bushes, flowers. */
function garden(seed: number): Object3D[] {
  const random = seeded(seed + 1);
  const leaf = paint("#3f9b2f", { rough: 0.7 });
  const pine = paint("#2f7d3a", { rough: 0.7 });
  const trunk = paint("#8a5a2b", { rough: 0.8 });
  const bloom = [paint("#ff6fa8"), paint("#ffd23f"), paint("#ffffff"), paint("#a77bff")];
  // Clear of the roads, which run along the cells' edges.
  const spots = [[-20, -19], [20, -19], [-20, 19], [20, 19], [-21, 0], [21, 0]].sort(() => random() - 0.5);
  const parts: Object3D[] = [];
  for (const [x, z] of spots.slice(0, 1 + Math.floor(random() * 3))) {
    const kind = random();
    if (kind < 0.35) {
      // A round tree.
      parts.push(put(new Mesh(new CylinderGeometry(1.4, 1.8, 7, 8), trunk), x, 3.5, z), put(new Mesh(new SphereGeometry(6, 14, 10), leaf), x, 11, z));
    } else if (kind < 0.6) {
      // A pine.
      parts.push(put(new Mesh(new CylinderGeometry(1.2, 1.5, 4, 8), trunk), x, 2, z), put(new Mesh(new ConeGeometry(5.5, 14, 12), pine), x, 11, z));
    } else if (kind < 0.8) {
      // A bush.
      parts.push(put(new Mesh(new SphereGeometry(4.5, 12, 8), leaf), x, 3, z), put(new Mesh(new SphereGeometry(3.2, 12, 8), leaf), x + 3, 2.4, z + 1.5));
    } else {
      // Flowers.
      for (let i = 0; i < 4; i++) {
        const fx = x + (random() - 0.5) * 8;
        const fz = z + (random() - 0.5) * 8;
        parts.push(put(new Mesh(new CylinderGeometry(0.4, 0.4, 3, 5), leaf), fx, 1.5, fz), put(new Mesh(new SphereGeometry(1.4, 8, 6), bloom[Math.floor(random() * bloom.length)]), fx, 3.4, fz));
      }
    }
  }
  return parts;
}

/**
 * A nutcracker, facing the viewer, in red coat and tall black hat: one of
 * four characters, a slim one, a fat one, a dog and a cat.
 */
function nutcracker(model: number) {
  const red = paint("#d7263d", { rough: 0.5 });
  const black = paint("#1f2430", { rough: 0.5 });
  const white = paint("#ffffff", { rough: 0.6 });
  const gold = paint("#ffc93c", { rough: 0.3, metal: 0.3 });
  const kind = (["slim", "fat", "dog", "cat"] as const)[model % 4];
  const fat = kind === "fat";
  const slim = kind === "slim";
  const coat = fat ? 11.5 : slim ? 6.5 : 8; // the coat's half-width
  const coatTop = slim ? 34 : 31.5;
  const parts: Object3D[] = [];
  for (const x of [-coat * 0.45, coat * 0.45]) {
    parts.push(put(new Mesh(new CylinderGeometry(3.2, 3.4, 8, 14), black), x, 4, 0)); // boots
    parts.push(put(new Mesh(new CylinderGeometry(2.9, 2.9, 9, 14), white), x, 12.5, 0)); // legs
  }
  if (fat) parts.push(put(new Mesh(new SphereGeometry(coat, 24, 16), red), 0, 24, 0)); // a round belly
  else parts.push(put(new Mesh(new CylinderGeometry(coat - 1, coat, coatTop - 17, 20), red), 0, (coatTop + 17) / 2, 0));
  parts.push(put(new Mesh(new CylinderGeometry(coat + 0.3, coat + 0.3, 2.2, 20), black), 0, 19, 0)); // the belt
  for (const y of [22, 26, 30]) parts.push(put(new Mesh(new SphereGeometry(1.1, 8, 6), gold), 0, y, coat - 0.2));
  for (const x of [-(coat + 2.4), coat + 2.4]) parts.push(put(new Mesh(new CylinderGeometry(2.6, 2.6, 12, 12), red), x, 25, 0)); // arms
  const headY = coatTop + 5;
  const r = fat ? 7.2 : 6.5;
  if (kind === "dog") {
    const fur = paint("#c58a4a", { rough: 0.7 });
    const light = paint("#f1d3a8", { rough: 0.7 });
    parts.push(put(new Mesh(new SphereGeometry(r, 20, 14), fur), 0, headY, 0));
    parts.push(put(new Mesh(new SphereGeometry(3.6, 14, 10), light), 0, headY - 2, 5.6)); // the snout
    parts.push(put(new Mesh(new SphereGeometry(1.4, 8, 6), black), 0, headY - 1, 9)); // the nose
    for (const x of [-7, 7]) {
      const ear = put(new Mesh(new SphereGeometry(3, 12, 8), paint("#8a5a2b", { rough: 0.7 })), x, headY - 1, 0);
      ear.scale.set(0.6, 1.5, 1);
      parts.push(ear);
    }
  } else if (kind === "cat") {
    const fur = paint("#f2a65a", { rough: 0.7 });
    parts.push(put(new Mesh(new SphereGeometry(r, 20, 14), fur), 0, headY, 0));
    for (const x of [-4.8, 4.8]) {
      const ear = put(new Mesh(new ConeGeometry(3.2, 7, 4), fur), x * 1.15, headY + 5.5, 1.5);
      ear.rotation.z = -x * 0.08;
      parts.push(ear);
    }
    parts.push(put(new Mesh(new SphereGeometry(1, 8, 6), paint("#ff8fa8")), 0, headY - 1, r - 0.3)); // the nose
    for (const x of [-1, 1]) for (const tilt of [-0.15, 0.15]) {
      const whisker = put(new Mesh(new BoxGeometry(6, 0.4, 0.4), black), x * 4.8, headY - 1.5, r - 1);
      whisker.rotation.z = tilt * x;
      parts.push(whisker);
    }
  } else {
    parts.push(put(new Mesh(new SphereGeometry(r, 20, 14), paint("#ffd8b5", { rough: 0.6 })), 0, headY, 0));
    parts.push(put(new Mesh(new SphereGeometry(r * 0.7, 16, 10), white), 0, headY - 3.5, r * 0.55)); // the beard
  }
  for (const x of [-2.4, 2.4]) parts.push(put(new Mesh(new SphereGeometry(0.9, 8, 6), black), x, headY + 1.5, r - 0.6));
  // The tall hat: the cat's sits back, between its ears.
  const hatR = kind === "cat" ? 4.2 : fat ? 8.5 : 7.5;
  const hatY = headY + r - 1;
  parts.push(put(new Mesh(new CylinderGeometry(hatR, hatR - 0.6, slim ? 19 : 15, 22), black), 0, hatY + (slim ? 9.5 : 7.5), kind === "cat" ? -1 : 0));
  parts.push(put(new Mesh(new CylinderGeometry(hatR + 0.2, hatR + 0.2, 1.8, 22), gold), 0, hatY + 0.9, kind === "cat" ? -1 : 0));
  return parts;
}

/**
 * A snowman of one of many sizes, facing the viewer: two snowballs or three,
 * coal eyes and buttons, a carrot nose, stick arms, a scarf, and a top hat,
 * a bobble hat or none, each picked by `seed`.
 */
function snowman(seed: number) {
  const random = seeded(seed * 13 + 5);
  const size = 1.05 + random() * 0.7; // from small to big
  const snow = paint("#ffffff", { rough: 0.9 });
  const coal = paint("#22252c", { rough: 0.6 });
  const carrot = paint("#f07a1a", { rough: 0.5 });
  const stick = paint("#7a4e25", { rough: 0.8 });
  const scarf = paint(BRIGHT[Math.floor(random() * BRIGHT.length)], { rough: 0.7 });
  const three = random() < 0.6;
  const balls = three ? [9, 6.8, 5] : [9.5, 6.5];
  const parts: Object3D[] = [];
  let y = 0;
  const centres: number[] = [];
  balls.forEach((r, i) => {
    const c = y + r * (i === 0 ? 0.85 : 0.9);
    parts.push(put(new Mesh(new SphereGeometry(r, 22, 16), snow), 0, c, 0));
    centres.push(c);
    y = c + r * 0.85;
  });
  const headR = balls[balls.length - 1];
  const head = centres[centres.length - 1];
  const body = centres[centres.length - 2];
  // The face: coal eyes, a carrot nose pointing at the viewer.
  for (const x of [-1.9, 1.9]) parts.push(put(new Mesh(new SphereGeometry(0.85, 8, 6), coal), x, head + 1.4, headR - 0.6));
  const nose = put(new Mesh(new ConeGeometry(1, 5, 10), carrot), 0, head - 0.2, headR + 2);
  nose.rotation.x = Math.PI / 2;
  parts.push(nose);
  // Coal buttons down the middle ball.
  for (const dy of [-2.6, 0, 2.6]) parts.push(put(new Mesh(new SphereGeometry(0.8, 8, 6), coal), 0, body + dy, balls[balls.length - 2] - 0.4));
  // Stick arms, out and up.
  for (const side of [-1, 1]) {
    const arm = put(new Mesh(new CylinderGeometry(0.45, 0.6, 11, 6), stick), side * (balls[balls.length - 2] + 3.5), body + 2.5, 0);
    arm.rotation.z = side * -1.05;
    parts.push(arm);
  }
  // The scarf round the neck.
  const neck = head - headR * 0.8;
  const ring = put(new Mesh(new CylinderGeometry(headR * 0.85, headR * 0.95, 2.4, 18), scarf), 0, neck, 0);
  parts.push(ring, put(new Mesh(new BoxGeometry(2.4, 6, 1), scarf), headR * 0.45, neck - 3, headR * 0.7));
  // A hat, or none.
  const hat = random();
  if (hat < 0.45) {
    parts.push(put(new Mesh(new CylinderGeometry(headR * 1.2, headR * 1.2, 0.9, 20), coal), 0, head + headR * 0.8, 0));
    parts.push(put(new Mesh(new CylinderGeometry(headR * 0.75, headR * 0.75, 6, 20), coal), 0, head + headR * 0.8 + 3.2, 0));
  } else if (hat < 0.8) {
    const wool = paint(BRIGHT[Math.floor(random() * BRIGHT.length)], { rough: 0.8 });
    const cap = put(new Mesh(new SphereGeometry(headR * 0.95, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), wool), 0, head + headR * 0.35, 0);
    parts.push(cap, put(new Mesh(new SphereGeometry(1.6, 10, 8), snow), 0, head + headR * 1.35, 0));
  }
  const g = new Group();
  g.add(...parts);
  g.scale.setScalar(size);
  return [g];
}

/** A cell in the area: a low block in its row's colour, showing its count; or carrying a thing that shows it. */
function filled(row: number, k: number, style: CellStyle, seed: number) {
  const ground = GROUNDS[style];
  const colour = ground?.colour ?? ROWS[row % ROWS.length];
  const side = paint(darker(colour), { rough: 0.6 });
  const top = face(colour, ground ? null : "rgba(255, 255, 255, 0.9)", style === "number" && k > 0 ? k : null, ground?.texture);
  const block = new Mesh(new BoxGeometry(TILE, FILLED, TILE), [side, side, top, side, side, side]);
  block.position.y = FILLED / 2;
  const cell = new Group();
  cell.add(block);
  if (style !== "number") {
    const thing = new Group();
    thing.add(...(style === "car" ? car(row, k, seed) : style === "house" ? house(row, k, seed) : style === "snowman" ? snowman(seed) : nutcracker(seed)));
    thing.position.y = FILLED;
    // Each a little smaller than its cell, so the ground shows round it and the row behind still shows.
    thing.scale.setScalar(0.8);
    cell.add(thing);
    if (style === "house") cell.add(...garden(seed));
  }
  return square(cell);
}

const BLUE = "#2a55c9";

/** The badge's picture: the count, white on blue. */
function badge(n: number): Material {
  if (typeof document === "undefined") return paint(BLUE);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = BLUE;
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${n >= 10 ? 66 : 78}px 'Nunito Variable', sans-serif`;
  ctx.fillText(String(n), 64, 70);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, transparent: true, alphaTest: 0.5, roughness: 0.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.3 });
}

/** A dimension line, n cells long, with end ticks and the count in a badge in the middle. */
function measure(across: boolean, n: number) {
  const line = paint(BLUE, { rough: 0.5 });
  const length = n * TILE;
  const g = new Group();
  // Built across; turned a quarter round (about the upright) to run down instead. The badge is not turned, so it reads the right way.
  const bar = new Group();
  bar.add(new Mesh(new BoxGeometry(length - 4, 1.2, 2.5), line));
  for (const x of [-length / 2 + 1.25, length / 2 - 1.25]) {
    const tick = new Mesh(new BoxGeometry(2.5, 1.2, 16), line);
    tick.position.x = x;
    bar.add(tick);
  }
  bar.position.y = 0.6;
  if (!across) bar.rotation.y = Math.PI / 2;
  const disc = new Mesh(new PlaneGeometry(42, 42), badge(n));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 1.6;
  g.add(bar, disc);
  return square(g);
}

/**
 * A piece of the border between clusters, at a corner of the grid, flat on
 * the ground: half a cell along each way in the mask (north, east, south,
 * west), so pieces at neighbouring corners join into lines, Ls, Ts and
 * crosses. For houses a road with a dashed middle line, for cars a white
 * parking line, for nutcrackers a gold carpet border with a red stripe, for
 * snowmen a crack in the ice.
 */
function separator(style: string, mask: number) {
  const ways = [
    [1, 0, -1], // north: back
    [2, 1, 0], // east: right
    [4, 0, 1], // south: front
    [8, -1, 0], // west: left
  ].filter(([bit]) => mask & bit);
  const g = new Group();
  const y = FILLED + 0.3;
  /** A flat strip from the corner out along a way, `wide` across, `from` to `to` along it, `lift` above the ground. */
  const strip = (dx: number, dz: number, wide: number, from: number, to: number, m: Material, lift = 0) => {
    const along = to - from;
    const p = new Mesh(new PlaneGeometry(dx ? along : wide, dx ? wide : along), m);
    p.rotation.x = -Math.PI / 2;
    p.position.set(dx * (from + along / 2), y + lift, dz * (from + along / 2));
    g.add(p);
  };
  /** A flat square at the corner, so the strips meet without a gap. */
  const middle = (wide: number, m: Material, lift = 0) => {
    const p = new Mesh(new PlaneGeometry(wide, wide), m);
    p.rotation.x = -Math.PI / 2;
    p.position.y = y + lift;
    g.add(p);
  };
  const half = TILE / 2;
  if (style === "house") {
    const road = paint("#5b616b", { rough: 0.9 });
    const dash = paint("#ffffff", { rough: 0.6 });
    middle(11, road);
    for (const [, dx, dz] of ways) {
      strip(dx, dz, 11, 0, half, road);
      // The middle line, dashed: a dash in each half cell, clear of the crossing.
      strip(dx, dz, 1.1, 9, 22, dash, 0.05);
    }
  } else if (style === "car") {
    const line = paint("#ffffff", { rough: 0.6 });
    middle(2.6, line);
    for (const [, dx, dz] of ways) strip(dx, dz, 2.6, 0, half, line);
  } else if (style === "snowman") {
    // A crack in the ice: a jagged dark line with a pale edge, its ends on the cell edge so pieces join; a little branch off each arm.
    const deep = paint("#4f7fa6", { rough: 0.4 });
    const pale = paint("#ffffff", { rough: 0.4 });
    const crack = (dx: number, dz: number, points: [number, number][], wide: number, m: Material, lift: number) => {
      for (let i = 1; i < points.length; i++) {
        const [a0, s0] = points[i - 1];
        const [a1, s1] = points[i];
        // Along the way (a) and to its side (s), turned to the way.
        const x0 = dx ? dx * a0 : s0, z0 = dz ? dz * a0 : s0;
        const x1 = dx ? dx * a1 : s1, z1 = dz ? dz * a1 : s1;
        const len = Math.hypot(x1 - x0, z1 - z0);
        const seg = new Mesh(new PlaneGeometry(len + wide * 0.6, wide), m);
        seg.rotation.x = -Math.PI / 2;
        seg.rotation.z = -Math.atan2(z1 - z0, x1 - x0);
        seg.position.set((x0 + x1) / 2, y + lift, (z0 + z1) / 2);
        g.add(seg);
      }
    };
    for (const [bit, dx, dz] of ways) {
      const zig: [number, number][] = [[0, 0], [7, bit & 5 ? 2.2 : -2.2], [15, bit & 5 ? -1.8 : 1.6], [23, bit & 5 ? 1.4 : -1.8], [half, 0]];
      crack(dx, dz, zig.map(([a, s]) => [a, s + 0.9]), 2.2, pale, 0);
      crack(dx, dz, zig, 1.6, deep, 0.05);
      crack(dx, dz, [[15, bit & 5 ? -1.8 : 1.6], [20, bit & 5 ? -6.5 : 6.5]], 1, deep, 0.05);
    }
  } else {
    const band = paint("#d9a640", { rough: 0.6 });
    const stripe = paint("#b0283b", { rough: 0.6 });
    middle(9, band);
    middle(3, stripe, 0.05);
    for (const [, dx, dz] of ways) {
      strip(dx, dz, 9, 0, half, band);
      strip(dx, dz, 3, 0, half, stripe, 0.05);
    }
  }
  return square(g);
}

/** A frame round a cluster of w by h cells: a low rim just inside its edge, above the cells, so clusters side by side show apart. */
function frame(w: number, h: number, style: string) {
  // White on the dark grounds, the asphalt and the carpet; blue on the light ones.
  const rim = paint(style === "car" || style === "nutcracker" ? "#ffffff" : "#2a55c9", { rough: 0.45 });
  const inset = 3.5;
  const t = 3;
  const W = w * TILE - 2 * inset;
  const H = h * TILE - 2 * inset;
  const y = FILLED + 1.5;
  const g = new Group();
  g.add(
    put(new Mesh(new BoxGeometry(W, 3, t), rim), 0, y, -H / 2 + t / 2),
    put(new Mesh(new BoxGeometry(W, 3, t), rim), 0, y, H / 2 - t / 2),
    put(new Mesh(new BoxGeometry(t, 3, H), rim), -W / 2 + t / 2, y, 0),
    put(new Mesh(new BoxGeometry(t, 3, H), rim), W / 2 - t / 2, y, 0),
  );
  return square(g);
}

/** Builds "times/cell/empty[/<style>/<seed>]", "times/cell/<row>/<k>[/<style>[/<seed>]]" (the seed picks a car's or house's model, and a garden), "times/frame/<w>/<h>" and "times/measure/<across|down>/<n>". */
export function timesModel(params: string[]): Object3D {
  if (params[0] === "frame") return frame(Number(params[1]), Number(params[2]), params[3] ?? "number");
  if (params[0] === "sep") return separator(params[1], Number(params[2]));
  if (params[0] === "measure") return measure(params[1] === "across", Number(params[2]));
  if (params[0] === "cell" && params[1] === "empty") return empty((params[2] as CellStyle) ?? "number", Number(params[3] ?? 0));
  if (params[0] === "cell") return filled(Number(params[1]), Number(params[2]), (params[3] as CellStyle) ?? "number", Number(params[4] ?? 0));
  throw new Error(`no times part ${params.join("/")}`);
}
