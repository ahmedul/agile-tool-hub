import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { buildMetadata } from "@/lib/seo";
import { fill, type Copy } from "./copy/strings";
import type { Challenge } from "./server/store";
import { country, path } from "./lib/countries";
import Battle from "./components/Battle";
const url = (lang: string) => "https://agiletoolhub.com" + path(lang);
export function gameMetadata(t: Copy): Metadata {
  const canonical = url(t.locale);
  return {
    ...buildMetadata({
      title: t.title,
      description: t.description,
      canonical,
      ogImage: "https://agiletoolhub.com/wsb/social.png",
    }),
    alternates: {
      canonical,
      languages: { en: url("en"), de: url("de"), "x-default": url("en") },
    },
    manifest: "/wsb/manifest.webmanifest",
    icons: { icon: "/wsb/bolt.svg" },
  };
}
export function Screen({ t }: { t: Copy }) {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "VideoGame",
          name: "World Reflex Battle",
          url: url(t.locale),
          description: t.description,
          inLanguage: t.locale,
          gamePlatform: "Web browser",
          isAccessibleForFree: true,
        }}
      />
      <Battle t={t} />
    </>
  );
}

/** Challenge pages are personal and short-lived: shareable, never indexed. */
export function challengeMetadata(t: Copy, c: Challenge): Metadata {
  const title = fill(t.challengeTitle, {
    ms: c.median,
    place: country(c.country, t.locale),
  });
  const description = fill(t.challengeDescription, { ms: c.median });
  return {
    title: { absolute: title },
    description,
    robots: { index: false, follow: true },
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary_large_image", title, description },
    icons: { icon: "/wsb/bolt.svg" },
  };
}
export function ChallengeScreen({
  t,
  challenge,
}: {
  t: Copy;
  challenge: Challenge;
}) {
  return <Battle t={t} challenge={challenge} />;
}
