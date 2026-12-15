import { GAMES } from "@/game/games";
import { DEFAULT_ITEM_SET as items } from "@/items";
import { ArtView } from "@/components/art";
import { Menu, MenuChoice } from "@/components/menu";
import { TourBoard } from "@/components/tour-board";

export default function Home() {
  return (
    <Menu title="Math Games" fact="Pick a game." footnote="*Counting chocolate is still counting. We checked.">
      {GAMES.map((game) => (
        <MenuChoice
          key={game.id}
          href={"href" in game ? game.href : undefined}
          art={
            game.id === "stocking" ? (
              <ArtView item={items.tens} className="art-tens" />
            ) : game.id === "counting" ? (
              <ArtView item={items.hundreds} className="art-hundreds" />
            ) : game.id === "addition" ? (
              <ArtView item={items.ones} className="art-ones" />
            ) : game.id === "balance" ? (
              <ArtView item={items.tens} className="art-tens" />
            ) : game.id === "tour" ? (
              <TourBoard className="art art-board" look={(n) => (n === 1 ? "start" : "plain")} />
            ) : undefined
          }
          name={game.name}
          description={game.description}
        />
      ))}
    </Menu>
  );
}
