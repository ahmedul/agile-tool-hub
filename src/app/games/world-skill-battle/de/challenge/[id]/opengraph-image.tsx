import { de } from "@/games/reflex/copy/strings";
import { challengeImage } from "@/games/reflex/server/challenge-image";

export const alt = "World Reflex Battle challenge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return challengeImage(de, (await params).id);
}
