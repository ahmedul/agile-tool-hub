import { country, flag, path } from "./countries";
import { median, type Run } from "../game/reflex";
import type { Copy } from "../copy/strings";
export const sizes = [
  [1200, 630],
  [1080, 1080],
  [1080, 1920],
] as const;
async function asset(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}
export async function makeCard(
  t: Copy,
  run: Run,
  index: number,
  rank?: number,
) {
  const [width, height] = sizes[index];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error();
  const [banner, logo, orbit] = await Promise.all([
    asset(flag(run.country)),
    asset("/wsb/bolt.svg"),
    asset("/wsb/orbit.webp"),
    document.fonts.ready,
  ]);
  const wide = index === 0;
  ctx.fillStyle = "#080d18";
  ctx.fillRect(0, 0, width, height);
  const x = wide ? 76 : width / 2;
  const y = wide ? 0 : (height - 1080) / 2;
  const green = "#46f59a";
  const white = "#f7fafc";
  const text = (
    value: string,
    pos: number,
    size: number,
    color = white,
    headline = false,
    offset = 0,
  ) => {
    ctx.fillStyle = color;
    ctx.font = headline
      ? "italic 800 " + size + 'px "Barlow Condensed", sans-serif'
      : "700 " + size + 'px "Inter Variable", sans-serif';
    ctx.textAlign = wide ? "left" : "center";
    ctx.fillText(value, x + offset, y + pos, wide ? 515 - offset : 960);
  };
  if (wide) ctx.drawImage(orbit, 540, 36, 660, 566);
  else {
    ctx.globalAlpha = 0.23;
    ctx.drawImage(orbit, -180, y - 48, 1440, 1234);
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(logo, wide ? 68 : 317, y + (wide ? 47 : 66), 72, 62);
  text("WORLD SKILL BATTLE", wide ? 92 : 112, 37, white, true, wide ? 80 : 35);
  text("WORLD REFLEX BATTLE", wide ? 200 : 275, wide ? 30 : 44, green);
  text(
    median(run.times) + " ms",
    wide ? 355 : 500,
    wide ? 181 : 255,
    white,
    true,
  );
  const fy = y + (wide ? 401 : 555);
  ctx.drawImage(banner, wide ? 76 : 490, fy, wide ? 64 : 100, wide ? 48 : 75);
  text(
    country(run.country, t.locale),
    wide ? 437 : 696,
    wide ? 38 : 50,
    white,
    false,
    wide ? 88 : 0,
  );
  if (rank)
    text(
      "#" + rank + " " + t.localRank,
      wide ? 483 : 760,
      wide ? 26 : 37,
      "#ffcf41",
    );
  text(t.beat, wide ? (rank ? 540 : 530) : 862, wide ? 44 : 72, green);
  text(
    "agiletoolhub.com" + path(t.locale),
    wide ? 587 : 994,
    wide ? 24 : 31,
    "#c0d0e7",
  );
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error())),
      "image/png",
    ),
  );
}
