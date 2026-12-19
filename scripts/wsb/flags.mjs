import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
const countries = JSON.parse(
  readFileSync("node_modules/flag-icons/country.json"),
).filter((c) => c.iso);
mkdirSync("public/wsb/flags", { recursive: true });
for (const c of countries)
  copyFileSync(
    "node_modules/flag-icons/" + c.flag_4x3,
    "public/wsb/flags/" + c.code.toUpperCase() + ".svg",
  );
const codes = countries.map((c) => c.code.toUpperCase()).sort();
if (codes.length !== 249) throw Error("Check ISO list");
writeFileSync("src/games/reflex/lib/codes.json", JSON.stringify(codes) + "\n");
const licenses = [
  "flag-icons",
  "world-atlas",
  "topojson-client",
  "lucide-react",
  "@fontsource/barlow-condensed",
  "@fontsource-variable/inter",
  "@fontsource-variable/space-grotesk",
];
writeFileSync(
  "public/wsb/credits.txt",
  licenses
    .map(
      (name) =>
        name + "\n" + readFileSync("node_modules/" + name + "/LICENSE", "utf8"),
    )
    .join("\n\n"),
);
