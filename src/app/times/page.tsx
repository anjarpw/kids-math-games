import type { Metadata } from "next";
import { TIMES_TITLE } from "@/game/times";
import { TimesPlay } from "@/components/times-play";

export const metadata: Metadata = { title: TIMES_TITLE };

export default function Times() {
  return <TimesPlay />;
}
