import type { Metadata } from "next";
import { biggestPlace, RANGES } from "@/game/ranges";
import { STOCKING_TITLE } from "@/game/stocking";
import { DEFAULT_ITEM_SET as items } from "@/items";
import { ArtView } from "@/components/art";
import { Menu, MenuChoice } from "@/components/menu";

export const metadata: Metadata = { title: STOCKING_TITLE };

export default function StockingRanges() {
  return (
    <Menu
      title={STOCKING_TITLE}
      fact={`10 ${items.ones.plural} = 1 ${items.tens.name}. 10 ${items.tens.plural} = 1 ${items.hundreds.name}.`}
      back={{ href: "/", label: "Games" }}
      footnote={items.footnote}
    >
      {RANGES.map((range) => {
        const place = biggestPlace(range);
        return (
          <MenuChoice
            key={range.id}
            href={`/stocking/${range.id}/`}
            art={<ArtView item={items[place]} className={`art-${place}`} />}
            name={`${range.min} to ${range.max}`}
            description={range.places.map((p) => items[p].plural).join(", ")}
          />
        );
      })}
    </Menu>
  );
}
