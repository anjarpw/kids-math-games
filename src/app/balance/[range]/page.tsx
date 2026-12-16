import { notFound } from "next/navigation";
import { BALANCE_RANGES } from "@/game/ranges";
import { BalancePlay } from "@/components/balance-play";

// Only the balance's ranges exist (up to 99); each is built as its own page.
export const dynamicParams = false;

export function generateStaticParams() {
  return BALANCE_RANGES.map((range) => ({ range: range.id }));
}

export default async function BalanceInRange({ params }: PageProps<"/balance/[range]">) {
  const id = (await params).range;
  const range = BALANCE_RANGES.find((r) => r.id === id);
  if (!range) notFound();
  return <BalancePlay rangeId={range.id} />;
}
