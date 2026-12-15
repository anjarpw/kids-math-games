import { notFound } from "next/navigation";
import { findRange, RANGES } from "@/game/ranges";
import { AdditionPlay } from "@/components/addition-play";

// Only these ranges exist; each is built as its own page.
export const dynamicParams = false;

export function generateStaticParams() {
  return RANGES.map((range) => ({ range: range.id }));
}

export default async function AdditionInRange({ params }: PageProps<"/addition/[range]">) {
  const range = findRange((await params).range);
  if (!range) notFound();
  return <AdditionPlay rangeId={range.id} />;
}
