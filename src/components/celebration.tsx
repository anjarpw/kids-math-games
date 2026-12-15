// The cheer for a right answer: falling confetti and a cat.

// Design system colours that are not times-table colours.
const COLOURS = ["#2a55c9", "#ffb84d", "#ff9fd0", "#c6a4ff", "#8fd3ff", "#ffd45c"];

export type Confetti = { left: number; delay: number; duration: number; drift: number; spin: number; colour: string; round: boolean }[];

/** Call from an event handler, not while rendering: it is random. */
export function makeConfetti(count = 70): Confetti {
  return Array.from({ length: count }, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.6,
    duration: 1.8 + Math.random() * 1.4,
    drift: (Math.random() - 0.5) * 160,
    spin: (Math.random() - 0.5) * 1440,
    colour: COLOURS[i % COLOURS.length],
    round: Math.random() < 0.3,
  }));
}

export function ConfettiShower({ pieces }: { pieces: Confetti }) {
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className={p.round ? "bit bit-round" : "bit"}
          style={
            {
              left: `${p.left}%`,
              background: p.colour,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
              "--drift": `${p.drift}px`,
              "--spin": `${p.spin}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

const FUR = "#ffb84d"; // window-glow
const STRIPE = "#d99a14"; // horn-stripe
const BELLY = "#ffd27a"; // window-glow-light
const FACE = "#2a1748";
const BLUSH = "#ffb3d4"; // blush

/** A ginger cat sitting up and waving. */
export function Cat() {
  return (
    <svg viewBox="0 0 120 130" className="cat" aria-hidden="true" focusable="false">
      {/* Tail */}
      <path d="M86 116c22 0 28-18 20-32" fill="none" stroke={FUR} strokeWidth="11" strokeLinecap="round" />
      {/* Body */}
      <ellipse cx="58" cy="98" rx="34" ry="30" fill={FUR} />
      <ellipse cx="58" cy="104" rx="19" ry="20" fill={BELLY} />
      <path d="M30 88q6 4 12 2M28 100q6 4 12 2M86 88q-6 4-12 2M88 100q-6 4-12 2" fill="none" stroke={STRIPE} strokeWidth="4" strokeLinecap="round" />
      {/* Feet */}
      <ellipse cx="42" cy="126" rx="10" ry="5" fill={FUR} />
      <ellipse cx="74" cy="126" rx="10" ry="5" fill={FUR} />
      {/* Waving paw */}
      <g className="cat-paw">
        <path d="M84 80q14-14 16-34" fill="none" stroke={FUR} strokeWidth="12" strokeLinecap="round" />
        <circle cx="100" cy="42" r="9" fill={FUR} />
      </g>
      {/* Head */}
      <path d="M22 26 28 2l20 16zM94 26 88 2 68 18z" fill={FUR} />
      <path d="M27 20 30 9l9 8zM89 20l-3-11-9 8z" fill={BLUSH} />
      <ellipse cx="58" cy="42" rx="38" ry="31" fill={FUR} />
      <path d="M50 14v10M58 12v12M66 14v10" stroke={STRIPE} strokeWidth="4" strokeLinecap="round" />
      {/* Happy closed eyes, nose, smile */}
      <path d="M36 40q6-7 12 0M68 40q6-7 12 0" fill="none" stroke={FACE} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M55 48h6l-3 4z" fill={FACE} />
      <path d="M50 54q4 5 8 0q4 5 8 0" fill="none" stroke={FACE} strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="34" cy="52" rx="6" ry="4" fill={BLUSH} />
      <ellipse cx="82" cy="52" rx="6" ry="4" fill={BLUSH} />
      {/* Whiskers */}
      <path d="M14 46h14M14 54l14-3M102 46H88M102 54l-14-3" stroke={FACE} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
