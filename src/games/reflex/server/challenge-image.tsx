import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { Copy } from "../copy/strings";
import { country } from "../lib/countries";
import { findChallenge } from "./challenge-page";

// Read static assets once per server instance, as the Next.js docs advise.
const display = readFile(
  join(
    process.cwd(),
    "node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic.woff",
  ),
);
const logo = readFile(join(process.cwd(), "public/wsb/bolt.svg"), "base64");

async function flagSrc(code: string) {
  try {
    if (!/^[A-Z]{2}$/.test(code)) return null;
    const svg = await readFile(
      join(process.cwd(), "public/wsb/flags", code + ".svg"),
      "base64",
    );
    return "data:image/svg+xml;base64," + svg;
  } catch {
    return null;
  }
}

/** 1200×630 link preview for a challenge, or a branded fallback. */
export async function challengeImage(t: Copy, id: string) {
  const challenge = await findChallenge(id);
  const flag = challenge ? await flagSrc(challenge.country) : null;
  const green = "#46f59a";
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "64px 80px",
        background:
          "radial-gradient(circle at 85% 30%, #124538 0%, #080d18 55%)",
        color: "#f7fafc",
        fontFamily: "Barlow",
        position: "relative",
      }}
    >
      {/* Big tilted flag (or the logo) fills the right half of the card. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={flag ?? "data:image/svg+xml;base64," + (await logo)}
        width={flag ? 400 : 330}
        height={300}
        alt=""
        style={{
          position: "absolute",
          right: 90,
          top: 165,
          borderRadius: flag ? 28 : 0,
          boxShadow: flag ? "0 0 90px #46f59a55" : "none",
          transform: "rotate(-6deg)",
        }}
      />
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={"data:image/svg+xml;base64," + (await logo)}
          width={66}
          height={60}
          alt=""
        />
        <div style={{ fontSize: 40, display: "flex" }}>
          WORLD SKILL{" "}
          <span style={{ color: green, marginLeft: 10 }}>BATTLE</span>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 44,
          color: green,
          marginTop: 40,
          textTransform: "uppercase",
        }}
      >
        {t.friendChallenge}
      </div>
      <div style={{ display: "flex", alignItems: "baseline", lineHeight: 1 }}>
        <span style={{ fontSize: 210 }}>
          {challenge ? challenge.median : "?"}
        </span>
        <span style={{ fontSize: 110, color: green, marginLeft: 18 }}>ms</span>
      </div>
      {challenge && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 20,
            fontSize: 48,
            marginTop: 18,
          }}
        >
          {flag && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={flag} width={72} height={54} alt="" />
          )}
          {country(challenge.country, t.locale).toUpperCase()}
        </div>
      )}
      <div
        style={{
          display: "flex",
          fontSize: 52,
          color: "#ffcf41",
          marginTop: 30,
        }}
      >
        {challenge ? t.beatTarget + " " + challenge.median + " ms?" : t.beat}
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Barlow", data: await display, weight: 800, style: "italic" },
      ],
    },
  );
}
