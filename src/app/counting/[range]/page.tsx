import { notFound } from "next/navigation";
import { findRange, RANGES } from "@/game/ranges";
import { CountingPlay } from "@/components/counting-play";

// Only these ranges exist; each is built as its own page.
export const dynamicParams = false;

export function generateStaticParams() {
  return RANGES.map((range) => ({ range: range.id }));
}

export default async function CountingInRange({ params }: PageProps<"/counting/[range]">) {
  const range = findRange((await params).range);
  if (!range) notFound();
  return <CountingPlay rangeId={range.id} />;
}
