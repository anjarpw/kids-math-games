import type { Metadata } from "next";
import { ADDITION_TITLE } from "@/game/addition";
import { biggestPlace, RANGES } from "@/game/ranges";
import { DEFAULT_ITEM_SET as items } from "@/items";
import { ArtView } from "@/components/art";
import { Menu, MenuChoice } from "@/components/menu";

export const metadata: Metadata = { title: ADDITION_TITLE };

export default function AdditionRanges() {
  return (
    <Menu
      title={ADDITION_TITLE}
      fact="Two baskets. How many in all?"
      back={{ href: "/", label: "Games" }}
      footnote={items.footnote}
    >
      {RANGES.map((range) => {
        const place = biggestPlace(range);
        return (
          <MenuChoice
            key={range.id}
            href={`/addition/${range.id}/`}
            art={<ArtView item={items[place]} className={`art-${place}`} />}
            name={`${range.min} to ${range.max}`}
            description={range.places.map((p) => items[p].plural).join(", ")}
          />
        );
      })}
    </Menu>
  );
}
