import { Data } from "@/components/portal/data";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Data id={Number(id)} />;
}
