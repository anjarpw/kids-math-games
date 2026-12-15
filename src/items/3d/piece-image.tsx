"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
  type SVGProps,
} from "react";
import { addRegion, removeRegion, touch } from "./live";
import { modelRect } from "./registry";
import { piecePictures, type Layers } from "./render";

/**
 * Inside a LiveSvg or a LiveWorld, pieces are drawn live, turning to face the
 * pointer: by the svg's own camera, or, in a world, by the one camera of the
 * world round it.
 */
const Live = createContext<false | "svg" | "world">(false);

/* The still pictures made so far, and who is waiting for them. */
const ready = new Map<string, Layers>();
const waiting = new Map<string, Set<() => void>>();

function subscribe(id: string, scale: number, onChange: () => void) {
  let set = waiting.get(id);
  if (!set) waiting.set(id, (set = new Set()));
  set.add(onChange);
  if (!ready.has(id)) {
    piecePictures(id, scale)
      .then((layers) => {
        ready.set(id, layers);
        waiting.get(id)?.forEach((f) => f());
      })
      .catch((e) => console.error(`Could not draw ${id}`, e));
  }
  return () => set.delete(onChange);
}

function StillPiece({ id, scale }: { id: string; scale: number }) {
  const layers = useSyncExternalStore(
    (onChange) => subscribe(id, scale, onChange),
    () => ready.get(id) ?? null,
    () => null,
  );
  if (!layers) return null;
  const rect = modelRect(id);
  const width = rect.width * scale;
  const height = rect.height * scale;
  return (
    <>
      <image href={layers.base} width={width} height={height} preserveAspectRatio="none" />
      {layers.wrapper && <image href={layers.wrapper} width={width} height={height} preserveAspectRatio="none" className="wrapper" />}
    </>
  );
}

/**
 * One piece, drawn from its 3D model, inside an <svg> in the box from (0, 0)
 * to its size at `scale`. Inside a LiveSvg it is drawn live in 3D, as the
 * camera there swings with the pointer: here it leaves only a placeholder, and a marker with the class
 * "wrapper" that says whether its packaging is showing. Elsewhere it is a
 * still picture, its packaging a separate picture with the class "wrapper",
 * so it can come off on hover and in animations.
 */
export function PieceImage({ id, scale }: { id: string; scale: number }) {
  const live = useContext(Live);
  if (!live) return <StillPiece id={id} scale={scale} />;
  const rect = modelRect(id);
  return (
    <>
      <rect data-piece={id} data-scale={scale} width={rect.width * scale} height={rect.height * scale} fill="none" />
      <rect className="wrapper" width={0} height={0} fill="none" />
    </>
  );
}

/**
 * An <svg> whose pieces are drawn live in 3D, on a canvas laid over it, by a
 * camera that swings a little to follow the pointer. The class and style go
 * on a box round both, which takes the svg's place in the layout; the svg and
 * the canvas fill it. Pieces under a [data-group] element are a group of
 * their own, which the camera aims at separately. Inside a LiveWorld, the
 * world draws its pieces instead, with the rest of the world's.
 */
export function LiveSvg({ className, style, children, ...svg }: SVGProps<SVGSVGElement> & { className?: string; style?: CSSProperties; children: ReactNode }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inWorld = useContext(Live) === "world";
  useEffect(() => {
    if (inWorld) return;
    const region = addRegion(svgRef.current!, canvasRef.current!);
    // Pieces come, go and move with the page: draw again whenever the svg changes.
    const changed = () => touch(region);
    const mutations = new MutationObserver(changed);
    mutations.observe(svgRef.current!, { subtree: true, childList: true, attributes: true });
    const sizes = new ResizeObserver(changed);
    sizes.observe(svgRef.current!);
    return () => {
      mutations.disconnect();
      sizes.disconnect();
      removeRegion(region);
    };
  }, [inWorld]);
  return (
    <span className={`live ${className ?? ""}`} style={style}>
      <svg ref={svgRef} {...svg}>
        {/* Marks the svg's own units, for the 3D drawing to work from. */}
        <g data-origin="" />
        <Live.Provider value={inWorld ? "world" : "svg"}>{children}</Live.Provider>
      </svg>
      {!inWorld && <canvas ref={canvasRef} className="live-canvas" aria-hidden="true" />}
    </span>
  );
}

/**
 * A box whose LiveSvgs are one world: their pieces stand on one ground and are
 * drawn by one camera, on one canvas laid over the box, as if they were in one
 * svg. Each svg still lays its own pieces out.
 */
export function LiveWorld({ children, ref, ...box }: HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement> }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const setRef = useCallback(
    (el: HTMLDivElement | null) => {
      hostRef.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );
  useEffect(() => {
    const host = hostRef.current!;
    const canvas = canvasRef.current!;
    const region = addRegion(host, canvas);
    const sizes = new ResizeObserver(() => touch(region));
    sizes.observe(host);
    // Pieces come, go and move, and svgs come and go and change size: draw again.
    const changed = (records: MutationRecord[] = []) => {
      if (records.length && records.every((r) => r.target === canvas)) return;
      host.querySelectorAll("svg").forEach((svg) => sizes.observe(svg));
      touch(region);
    };
    const mutations = new MutationObserver(changed);
    mutations.observe(host, { subtree: true, childList: true, attributes: true });
    changed();
    return () => {
      mutations.disconnect();
      sizes.disconnect();
      removeRegion(region);
    };
  }, []);
  return (
    <div ref={setRef} {...box}>
      <Live.Provider value="world">{children}</Live.Provider>
      <canvas ref={canvasRef} className="live-canvas" aria-hidden="true" />
    </div>
  );
}
