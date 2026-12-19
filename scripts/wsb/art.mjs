// Orthographic projection of Natural Earth land. Rasterise once, never during play.
import { feature } from "topojson-client";
import { readFileSync } from "node:fs";
import sharp from "sharp";
const atlas = JSON.parse(
  readFileSync("node_modules/world-atlas/land-50m.json"),
);
const contours = feature(
  atlas,
  atlas.objects.land,
).features[0].geometry.coordinates.flat();
const path = contours
  .map(
    (ring) =>
      "M" +
      ring
        .map(([lon, lat]) =>
          [(lon + 180) * 5, (90 - lat) * 5].map(Math.round).join(","),
        )
        .join("L") +
      "Z",
  )
  .join("");
const mask = await sharp(
  Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="900"><path fill-rule="evenodd" d="' +
      path +
      '"/></svg>',
  ),
)
  .ensureAlpha()
  .raw()
  .toBuffer();
let seed = 813;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const dots = [],
  stars = [],
  arcs = [];
const r = 215,
  rad = Math.PI / 180;
const round = (n) => Math.round(n * 10) / 10;
function project(lon, lat) {
  const u = (lon - 18) * rad,
    v = lat * rad,
    w = 17 * rad;
  const x = Math.cos(v) * Math.sin(u),
    z = Math.cos(v) * Math.cos(u),
    y = Math.sin(v);
  return [
    350 + r * x,
    302 - r * (y * Math.cos(w) - z * Math.sin(w)),
    z * Math.cos(w) + y * Math.sin(w),
  ];
}
for (let lat = -89; lat < 90; lat += 1.38) {
  for (let lon = -180; lon < 180; lon += 1.38 / Math.cos(lat * rad)) {
    const [x, y, z] = project(lon, lat);
    if (z < 0.01) continue;
    const land =
      mask[
        (Math.floor((90 - lat) * 5) * 1800 + Math.floor((lon + 180) * 5)) * 4 +
          3
      ] > 100;
    const lum = 0.5 + random() * 0.5;
    dots.push(
      '<circle cx="' +
        round(x) +
        '" cy="' +
        round(y) +
        '" r="' +
        round((land ? 1.95 : 0.86) * (0.53 + 0.47 * z)) +
        '" fill="' +
        (land ? (x < 295 ? "#55f9de" : "#60d9ef") : "#799eee") +
        '" opacity="' +
        round(lum * (land ? 0.97 : 0.34)) +
        '"/>',
    );
  }
}
for (let i = 0; i < 420; i++) {
  const x = random() * 700,
    y = random() * 600;
  const a = Math.max(0, 1 - Math.hypot((x - 350) / 350, (y - 300) / 300));
  stars.push(
    '<circle cx="' +
      round(x) +
      '" cy="' +
      round(y) +
      '" r="' +
      round(0.4 + random() * 1.7) +
      '" fill="' +
      (random() > 0.6 ? "#33ffaf" : "#a7c7ff") +
      '" opacity="' +
      round(a * 1.6) +
      '"/>',
  );
}
for (let i = 0; i < 62; i++) {
  const x = random() * 650,
    y = random() * 470 + 80,
    l = random() * 60 + 5;
  arcs.push(
    '<path d="M' +
      round(x) +
      " " +
      round(y) +
      "l" +
      round(l) +
      " " +
      round(-l * 0.42) +
      '" stroke="' +
      (i % 2 ? "#55ffdd" : "#6491d8") +
      '" opacity="' +
      round(random() * 0.28) +
      '" stroke-width="' +
      round(random() * 1.7) +
      '"/>',
  );
}
const bolt = "M389 139 L274 309 H340 L288 466 L445 263 H374 L456 139Z";
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1200" viewBox="0 0 700 600">
<defs>
<radialGradient id="halo"><stop stop-color="#146c7c" stop-opacity=".7"/><stop offset=".68" stop-color="#088881" stop-opacity=".27"/><stop offset="1" stop-color="#0b485b" stop-opacity="0"/></radialGradient>
<radialGradient id="sea" cx=".49" cy=".55" r=".56"><stop stop-color="#06102a"/><stop offset=".69" stop-color="#0a2141"/><stop offset=".86" stop-color="#0c465f"/><stop offset=".9" stop-color="#147875"/><stop offset="1" stop-color="#4affce"/></radialGradient>
<linearGradient id="rim" x2=".8" y2=".75"><stop stop-color="#38ffc9"/><stop offset=".45" stop-color="#34959d"/><stop offset=".8" stop-color="#2555a4"/><stop offset="1" stop-color="#29ffcc"/></linearGradient>
<linearGradient id="flash" x1=".2" y1="0" x2=".7" y2=".9"><stop stop-color="#effff2"/><stop offset=".24" stop-color="#9dffb8"/><stop offset=".57" stop-color="#42ff99"/><stop offset="1" stop-color="#04d892"/></linearGradient>
<linearGradient id="orbit"><stop stop-color="#0d907d"/><stop offset=".26" stop-color="#41ffc3"/><stop offset=".48" stop-color="#dffff0"/><stop offset=".8" stop-color="#37f996"/><stop offset="1" stop-color="#15947b"/></linearGradient>
<filter id="blur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="13"/></filter>
<filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4"/></filter>
<g id="spark"><circle r="14" fill="#47ffc3" filter="url(#glow)" opacity=".55"/><path d="M0 -14L2 -2L17 0L2 2L0 14L-2 2L-17 0L-2 -2Z" fill="#d2fff9"/></g>
</defs>
<ellipse cx="350" cy="298" rx="350" ry="298" fill="url(#halo)"/>${stars.join(
  "",
)}${arcs.join("")}
<g fill="none" transform="rotate(-23 350 304)">
<ellipse cx="350" cy="304" rx="346" ry="98" stroke="#29e599" stroke-width="2" opacity=".8"/>
<ellipse cx="350" cy="300" rx="326" ry="113" stroke="#38fece" opacity=".4"/>
<ellipse cx="350" cy="303" rx="365" ry="123" stroke="#518daa" stroke-dasharray="3 7" opacity=".65"/>
</g>
<circle cx="350" cy="302" r="215" filter="url(#blur)" fill="#28e9d8" opacity=".6"/>
<circle cx="350" cy="302" r="215" fill="url(#sea)" stroke="url(#rim)" stroke-width="3"/>
<g transform="rotate(10 350 302)">${dots.join("")}</g>
<g fill="none" transform="rotate(-23 350 304)">
<path d="M4 304A346 98 0 0 0 696 304" stroke="#1bff9a" stroke-width="9" filter="url(#glow)" opacity=".76"/>
<path d="M4 304A346 98 0 0 0 696 304" stroke="url(#orbit)" stroke-width="3.1"/>
<path d="M24 300A326 113 0 0 0 676 300" stroke="#79ece8" stroke-width="1" opacity=".8"/>
<path d="M-15 303A365 123 0 0 0 715 303" stroke="#44adbe" stroke-width="1" opacity=".6"/>
</g>
<g transform="translate(-12 0) skewX(-5) translate(24 0)">
<path d="${bolt}" fill="#31ff86" stroke="#03fe75" stroke-width="22" filter="url(#blur)" opacity=".77"/>
<path d="${bolt}" transform="translate(6 7)" fill="#018353"/>
<path d="${bolt}" fill="url(#flash)" stroke="#a8ffd5" stroke-width="2.1" stroke-linejoin="round"/>
<path d="M274 309L374 263L456 139H389Z" fill="#afffc2" opacity=".37"/>
<path d="M288 466L340 309L445 263Z" fill="#15e877" opacity=".52"/>
<path d="M274 309L389 139H456" stroke="white" stroke-width="3" fill="none"/>
</g>
<use href="#spark" x="195" y="215"/><use href="#spark" x="519" y="323"/>
<use href="#spark" x="169" y="466"/><use href="#spark" x="498" y="145"/>
</svg>`;
await sharp(Buffer.from(svg))
  .resize(1160)
  .webp({ quality: 85 })
  .toFile("public/wsb/orbit.webp");
const caption = Buffer.from(
  `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><g font-family="DejaVu Sans" font-weight="bold" fill="#ffffff"><text x="74" y="106" font-size="27" fill="#45f893">WORLD SKILL BATTLE</text><text x="70" y="258" font-size="85">WORLD</text><text x="70" y="355" font-size="105" fill="#45f893">REFLEX</text><text x="70" y="446" font-size="85">BATTLE</text><text x="74" y="550" font-size="26">AgileToolHub.com</text></g></svg>`,
);
await sharp({
  create: { width: 1200, height: 630, channels: 3, background: "#080d18" },
})
  .composite([
    {
      input: await sharp("public/wsb/orbit.webp").resize(690).png().toBuffer(),
      top: 20,
      left: 508,
    },
    { input: caption },
  ])
  .png({ palette: true })
  .toFile("public/wsb/social.png");
