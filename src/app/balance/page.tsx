import type { Metadata } from "next";
import { BALANCE_TITLE } from "@/game/balance";
import { BALANCE_RANGES, biggestPlace } from "@/game/ranges";
import { DEFAULT_ITEM_SET as items } from "@/items";
import { ArtView } from "@/components/art";
import { Menu, MenuChoice } from "@/components/menu";

export const metadata: Metadata = { title: BALANCE_TITLE };

export default function BalanceRanges() {
  return (
    <Menu
      title={BALANCE_TITLE}
      fact="Add to the light side until it balances."
      back={{ href: "/", label: "Games" }}
      footnote={items.footnote}
    >
      {BALANCE_RANGES.map((range) => {
        const place = biggestPlace(range);
        return (
          <MenuChoice
            key={range.id}
            href={`/balance/${range.id}/`}
            art={<ArtView item={items[place]} className={`art-${place}`} />}
            name={`${range.min} to ${range.max}`}
            description={range.places.map((p) => items[p].plural).join(", ")}
          />
        );
      })}
    </Menu>
  );
}
