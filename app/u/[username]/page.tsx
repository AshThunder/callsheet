import { Suspense } from "react";
import { ProfileView } from "@/components/social/profile-view";

async function Profile({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  return <ProfileView username={decodeURIComponent(username)} />;
}

export default function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  return (
    <Suspense fallback={<main className="flex-1 p-8 text-sm text-muted-foreground">Loading…</main>}>
      <Profile params={params} />
    </Suspense>
  );
}
