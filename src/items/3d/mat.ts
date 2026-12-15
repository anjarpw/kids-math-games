import { Mesh, TorusGeometry, type Object3D } from "three";
import { group, paint } from "./core";

/*
 * What a carried group stands on, in addition: a thin yellow circle lying on
 * the floor round it.
 */

const YELLOW = paint("#f5b800", { rough: 0.45 });

/** A circle `radius` across from its middle, which is its origin, on the ground. */
export function carryRing(radius: number) {
  const tube = Math.max(1.5, radius * 0.035);
  const ring = new Mesh(new TorusGeometry(radius * 0.9, tube, 8, 64), YELLOW);
  // Flat on the floor.
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = tube;
  return group(ring);
}

/** Builds "mat/carry/60". */
export function matModel(params: string[]): Object3D {
  const [kind, r] = params;
  if (kind === "carry") return carryRing(Number(r));
  throw new Error(`no mat ${params.join("/")}`);
}
