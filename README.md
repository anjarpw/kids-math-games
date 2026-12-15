# Math Game

Next.js (App Router), React, TypeScript and Tailwind CSS, configured for static export.

## Structure

- `/`: pick a game. Games are listed in `src/game/games.ts`; Stocking and Counting
  are ready, Addition and Balance Weight are marked "Coming soon".
- `/stocking/` and `/counting/`: pick a range. Ranges are in `src/game/ranges.ts`:
  1-20, 1-99, 1-200 and 1-999.
- `/stocking/1-20/`, `/counting/1-20/` and so on: the game. Each range is built as its own static page.

## Game: counting

A pile of boxes, bars and chunks lies on one table, with nothing drawn between
the groups. The child counts them and types the number on an on-screen number
pad (the keyboard works too).

- `src/game/counting.ts`: answer checking and messages
- `src/components/counting-game.tsx`: the screen and number pad
- `src/components/table-scene.tsx`: lays the pieces out on the table

## Game: stocking

A number is shown and the child drags pieces onto the tray to make it: ones,
tens and hundreds. Tapping a piece works too.

What the pieces are is configurable. An item set (`src/items/`) has a title, an
optional footnote joke, and one `ArtConfig` for each of `ones`, `tens` and `hundreds`:

- `componentRef`: a component that draws one piece in SVG
- `name`, `plural`, `description`: "chunk", "chunks", "A chunk is the smallest piece."
- `positionFn`: `(n) => { x, y }`, where the n-th piece sits in its area
- `size`: the size of one piece's drawing; `area`: the size of its area on the tray
- `zoom`: grow the piece on mouse hover
- `piecePositions` (tens and hundreds): where each of the ten smaller pieces
  sits inside this piece, back to front
- `animateToPieces(smallerComponents, isReversed, whole)` (tens and hundreds):
  animates ten smaller pieces becoming this one (`isReversed: true`), or this
  one breaking into ten (`false`). `assemble(piecePositions)` in
  `src/items/assemble.ts` makes one: the pieces fly into place, then wrap.

`src/items/chocolate.tsx` is the first item set. Add new ones to `src/items/index.ts`
and pass one to `<StockingGame items={...} />`.

When ten pieces of one place are on the tray, the game removes them, keeps a
hidden spot for the new bigger piece, and calls that piece's `animateToPieces`
(`src/components/assembly.tsx`). The new piece appears when the animation ends.

A right answer shows confetti and a waving cat (`src/components/celebration.tsx`).

- `src/game/stocking.ts`: answer checking and messages (also the shared place-value rules)
- `src/components/stocking-game.tsx`: the screen and drag handling
- `src/components/tray-area.tsx`: draws one place's pieces using its layout

Look: the "Math Posters" design system (`road` theme). The values are in
`src/components/game.css`.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # static site in out/
npm run lint
```

## Android and iOS (later, with Capacitor)

The app is exported as static files (`output: "export"` in `next.config.ts`), so
Capacitor can bundle it without a hosted Next.js server. Keep it that way: no
Server Actions, request-dependent route handlers, per-request rendering or
middleware/proxy. A backend, if needed, is a separate service called over HTTPS.

Capacitor 9 needs Node 24+, Android Studio for Android, and macOS with Xcode for iOS.

```bash
npm install @capacitor/core
npm install -D @capacitor/cli
npx cap init "Math Game" com.example.mathgame --web-dir out
npm install @capacitor/android @capacitor/ios
npx cap add android
npx cap add ios
npm run build && npx cap sync
```

Replace `com.example.mathgame` with your own app ID before publishing.
