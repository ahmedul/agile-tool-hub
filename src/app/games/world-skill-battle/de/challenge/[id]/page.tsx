import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChallengeScreen, challengeMetadata } from "@/games/reflex/Screen";
import { de } from "@/games/reflex/copy/strings";
import { findChallenge } from "@/games/reflex/server/challenge-page";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const challenge = await findChallenge((await params).id);
  return challenge
    ? challengeMetadata(de, challenge)
    : { robots: { index: false, follow: true } };
}

export default async function Page({ params }: Props) {
  const challenge = await findChallenge((await params).id);
  if (!challenge) notFound();
  return <ChallengeScreen t={de} challenge={challenge} />;
}
