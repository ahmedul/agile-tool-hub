import { Screen, gameMetadata } from "@/games/reflex/Screen";
import { en } from "@/games/reflex/copy/strings";
export const metadata = gameMetadata(en);
export default function Page() {
  return <Screen t={en} />;
}
