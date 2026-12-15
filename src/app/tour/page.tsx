import type { Metadata } from "next";
import { TOUR_TITLE } from "@/game/tour";
import { TourPlay } from "@/components/tour-play";

export const metadata: Metadata = { title: TOUR_TITLE };

export default function Tour() {
  return <TourPlay />;
}
