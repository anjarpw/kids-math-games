import { GAMES } from "@/game/games";
import { DEFAULT_ITEM_SET as items } from "@/items";
import { ArtView } from "@/components/art";
import { CharacterRow } from "@/components/character";
import { BuddyHello } from "@/components/guide";
import { Menu, MenuChoice } from "@/components/menu";
import { TimesBoard } from "@/components/times-board";
import { TokenIcon } from "@/components/tour-board";

export default function Home() {
  return (
    <Menu title="Math Games" fact="Pick a game." corner={
        <>
          <CharacterRow />
          <BuddyHello />
        </>
      } footnote="*Counting chocolate is still counting. We checked.">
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
              <TokenIcon kind="van" className="art art-van" />
            ) : game.id === "times" ? (
              <TimesBoard className="art art-grid" rows={2} cols={3} size={3} measured={false} />
            ) : undefined
          }
          name={game.name}
          description={game.description}
        />
      ))}
    </Menu>
  );
}
