import { TrackOrder } from "@/components/track-order";

type PageProps = { searchParams: Promise<{ order?: string }> };

export default async function TrackPage({ searchParams }: PageProps) {
  const { order = "" } = await searchParams;
  return <TrackOrder initialOrderCode={order} />;
}
