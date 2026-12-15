import type { Object3D } from "three";
import { candyModels } from "./candy";
import { chocolateModels } from "./chocolate";
import { isoRect, type Rect } from "./core";
import { donutModels } from "./donut";
import { eggModels } from "./egg";
import { milkModels } from "./milk";
import { sausageModels } from "./sausage";
import { sushiModels } from "./sushi";

type Models = { ones: () => Object3D; tens: () => Object3D; hundreds: () => Object3D };
const SETS: Record<string, Models> = {
  chocolate: chocolateModels,
  egg: eggModels,
  donut: donutModels,
  milk: milkModels,
  candy: candyModels,
  sushi: sushiModels,
  sausage: sausageModels,
};

/** Builds the model named "set/place", such as "egg/tens". */
export function buildModel(id: string): Object3D {
  const [set, place] = id.split("/");
  const models = SETS[set];
  if (!models || !(place in models)) throw new Error(`no model ${id}`);
  return models[place as keyof Models]();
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
