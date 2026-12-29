import { Verification } from "@/components/portal/verification";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Verification id={Number(id)} />;
}
