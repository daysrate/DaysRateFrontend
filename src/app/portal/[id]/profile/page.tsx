import { ProfileEditor } from "@/components/portal/profile-editor";

export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProfileEditor id={Number(id)} />;
}
