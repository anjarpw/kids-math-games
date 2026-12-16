/*
 * How big everything is drawn: the − and + buttons make the whole app smaller
 * or bigger, kept between visits. On a tablet (an iPad, an Android tablet) the
 * page's viewport is widened or narrowed, the way the browser itself zooms, so
 * the layout, the 3D pieces and the taps all stay exact. On a computer the
 * page is zoomed with CSS instead, and each screen's height made to fit.
 */

export const SCALE_KEY = "screen-scale";
export const SCALE_MIN = 0.6;
export const SCALE_MAX = 1.4;
export const SCALE_STEP = 0.1;

/** Applies a scale to the page. Self-contained, so it can also run as a script in the page's head, before the first paint. */
export function applyScale(scale: number) {
  const root = document.documentElement;
  const ua = navigator.userAgent;
  // iPads say they are Macs; only their touch points give them away.
  const tablet = /iPad|iPhone|Android/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (tablet) {
    const meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return;
    if (scale === 1) {
      meta.setAttribute("content", "width=device-width, initial-scale=1, viewport-fit=cover");
      return;
    }
    const landscape = matchMedia("(orientation: landscape)").matches;
    const across = landscape ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    meta.setAttribute("content", `width=${Math.round(across / scale)}, initial-scale=${scale}, maximum-scale=${scale}, viewport-fit=cover`);
  } else {
    root.style.setProperty("zoom", String(scale));
    root.style.setProperty("--ui", String(scale));
  }
}

/** The scale kept, 1 if none. */
export function savedScale(): number {
  try {
    const n = Number(localStorage.getItem(SCALE_KEY));
    return n >= SCALE_MIN && n <= SCALE_MAX ? n : 1;
  } catch {
    return 1;
  }
}

/** For the page's head: applies the kept scale before the first paint, and again when a tablet is turned. */
export const SCALE_SCRIPT = `try{(function(){var apply=${applyScale.toString()};var s=Number(localStorage.getItem(${JSON.stringify(SCALE_KEY)}));if(!(s>=${SCALE_MIN}&&s<=${SCALE_MAX}))s=1;apply(s);addEventListener("orientationchange",function(){setTimeout(function(){var t=Number(localStorage.getItem(${JSON.stringify(SCALE_KEY)}));apply(t>=${SCALE_MIN}&&t<=${SCALE_MAX}?t:1)},200)})})()}catch(e){}`;
