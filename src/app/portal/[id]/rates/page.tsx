import { Rates } from "@/components/portal/rates";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Rates id={Number(id)} />;
}
