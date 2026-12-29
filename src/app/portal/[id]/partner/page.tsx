import { Partner } from "@/components/portal/partner";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Partner id={Number(id)} />;
}
