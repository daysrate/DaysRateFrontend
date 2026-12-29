import { Billing } from "@/components/portal/billing";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Billing id={Number(id)} />;
}
