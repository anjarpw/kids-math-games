import type { Metadata } from "next";
import { COUNTING_TITLE } from "@/game/counting";
import { biggestPlace, RANGES } from "@/game/ranges";
import { DEFAULT_ITEM_SET as items } from "@/items";
import { ArtView } from "@/components/art";
import { Menu, MenuChoice } from "@/components/menu";

export const metadata: Metadata = { title: COUNTING_TITLE };

export default function CountingRanges() {
  return (
    <Menu
      title={COUNTING_TITLE}
      fact="Look at the table. How much chocolate is there?"
      back={{ href: "/", label: "Games" }}
      footnote={items.footnote}
    >
      {RANGES.map((range) => {
        const place = biggestPlace(range);
        return (
          <MenuChoice
            key={range.id}
            href={`/counting/${range.id}/`}
            art={<ArtView item={items[place]} className={`art-${place}`} />}
            name={`${range.min} to ${range.max}`}
            description={range.places.map((p) => items[p].plural).join(", ")}
          />
        );
      })}
    </Menu>
  );
}
