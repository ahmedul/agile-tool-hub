import { Screen, gameMetadata } from "@/games/reflex/Screen";
import { de } from "@/games/reflex/copy/strings";
export const metadata = gameMetadata(de);
export default function Page() {
  return <Screen t={de} />;
}
