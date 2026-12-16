import { Box3, Matrix4, Mesh, type Object3D } from "three";
import type { Parts } from "./crate";
import { candyModels } from "./candy";
import { chocolateModels } from "./chocolate";
import { balanceModel } from "./balance";
import { isInside, isoRect, type Rect } from "./core";
import { matModel } from "./mat";
import { donutModels } from "./donut";
import { eggModels } from "./egg";
import { milkModels } from "./milk";
import { moneyModels } from "./money";
import { sausageModels } from "./sausage";
import { sushiModels } from "./sushi";
import { timesModel } from "./times";
import { tourModel } from "./tour";

type Models = { ones: () => Object3D; tens: () => Object3D; hundreds: () => Object3D; parts: Parts; shut?: () => Object3D };
const SETS: Record<string, Models> = {
  chocolate: chocolateModels,
  egg: eggModels,
  donut: donutModels,
  milk: milkModels,
  candy: candyModels,
  sushi: sushiModels,
  sausage: sausageModels,
  money: moneyModels,
};

/** Builds the model named "set/place", such as "egg/tens". */
export function buildModel(id: string): Object3D {
  const [set, place, ...rest] = id.split("/");
  // The balance's parts come in sizes: "balance/pan/440/300/0/220/240".
  if (set === "balance") return balanceModel([place, ...rest]);
  // The mat under a carried group, in addition: "mat/carry/60".
  if (set === "mat") return matModel([place, ...rest]);
  // The number tour's hundred board and its tokens: "tour/tile/37/plain", "tour/token/unicorn".
  if (set === "tour") return tourModel([place, ...rest]);
  // The times grid's cells: "times/cell/empty", "times/cell/2/17".
  if (set === "times") return timesModel([place, ...rest]);
  const models = SETS[set];
  // A ten with its lid shut, where the set has one: "donut/tens/shut".
  if (models?.shut && place === "tens" && rest[0] === "shut") return models.shut();
  if (!models || !(place === "ones" || place === "tens" || place === "hundreds")) throw new Error(`no model ${id}`);
  return models[place]();
}

/**
 * The ten smaller pieces a ten or a hundred ("egg/tens") is made of: each
 * one's model ("egg/ones") and where it sits inside, from the bigger one's
 * origin. Null for a one, or anything else.
 */
export function partsOf(id: string): { model: string; matrix: Matrix4 }[] | null {
  const [set, place] = id.split("/");
  const below = place === "tens" ? "ones" : place === "hundreds" ? "tens" : null;
  const models = SETS[set];
  if (!below || !models) return null;
  return models.parts[place as "tens" | "hundreds"].map((p) => ({
    model: `${set}/${below}`,
    matrix: new Matrix4().makeRotationY(((p.rot ?? 0) * Math.PI) / 180).setPosition(p.u, p.z, p.v),
  }));
}

const boxes = new Map<string, Box3>();
/** The space the model takes, around its own origin, in model units. */
export function modelBox(id: string): Box3 {
  let b = boxes.get(id);
  if (!b) {
    // What shows only on hover does not count.
    const model = buildModel(id);
    model.updateMatrixWorld(true);
    b = new Box3();
    model.traverse((o) => {
      if (o instanceof Mesh && o.visible && !isInside(o)) b!.expandByObject(o, false);
    });
    boxes.set(id, b);
  }
  return b;
}

const rects = new Map<string, Rect>();
/** Where the model's picture lies on screen, in drawing units, from its own origin. */
export function modelRect(id: string): Rect {
  let r = rects.get(id);
  if (!r) {
    r = isoRect(buildModel(id));
    rects.set(id, r);
  }
  return r;
}
