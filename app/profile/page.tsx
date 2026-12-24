import ProfileView from "@/components/ProfileView";
import { FullScreenSetting } from "@/components/FullScreen";
import SpotifyPanel from "@/components/SpotifyPanel";

export const metadata = { title: "Your taste" };

export default function Profile() {
  return (
    <section>
      <h1 className="mb-2 text-2xl font-semibold">Your taste</h1>
      <p className="mb-6 text-sm text-[var(--muted)]">This is the profile behind every match score and recommendation. It updates each time you like or dislike a title.</p>
      <ProfileView />
      <SpotifyPanel />
      <FullScreenSetting />
    </section>
  );
}
