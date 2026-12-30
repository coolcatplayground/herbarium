// Draws what a caterpillar leaves behind, for Case 03: three small pellets, dark green
// and ribbed like a barrel, in which some of the poison shines.
//
//   node scripts/draw-droppings.mjs      writes public/poison/drops.avif and drops.webp
//
// Each stands in a field of 128 by 112, side by side (see `drops` in poison/places.js).
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const W = 128, H = 112, to = (f) => fileURLToPath(new URL(`../public/poison/${f}`, import.meta.url));
// the shape: a barrel lying on its side, a little different each time
const barrel = (wide, high, bent) => Array.from({ length: 72 }, (_, i) => {
  const t = (i / 72) * Math.PI * 2, round = (x) => Math.sign(x) * Math.abs(x) ** 0.8, k = 1 + 0.022 * Math.sin(3 * t + bent) + 0.016 * Math.sin(5 * t + bent * 2);
  return `${i ? "L" : "M"}${(64 + wide * k * round(Math.cos(t))).toFixed(1)} ${(57 + high * k * round(Math.sin(t))).toFixed(1)}`;
}).join("") + "Z";
const PELLETS = [
  { d: barrel(48, 34, 0.4), specks: [[46, 50, 6], [80, 61, 7], [60, 73, 4.5]] },
  { d: barrel(45, 36, 2.1), specks: [[42, 62, 6], [70, 46, 5.5], [82, 71, 5.5]] },
  { d: barrel(49, 33, 4.4), specks: [[58, 44, 5.5], [87, 57, 6], [47, 70, 6]] },
];
const RIBS = [22, 33, 45, 58, 71, 83];
const one = ({ d, specks }, i) => `
  <g transform="translate(${i * W} 0)">
    <clipPath id="c${i}"><path d="${d}"/></clipPath>
    <path d="${d}" fill="url(#body)"/>
    <g clip-path="url(#c${i})">
      ${specks.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r * 2}" fill="#d3249a" opacity=".34" filter="url(#soft)"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#poison)"/>`).join("")}
      ${RIBS.map((y) => `<path d="M6 ${y + 10} Q64 ${y - 8} 122 ${y + 10}" fill="none" stroke="#14180a" stroke-opacity=".62" stroke-width="3.6"/><path d="M6 ${y + 14.5} Q64 ${y - 3.5} 122 ${y + 14.5}" fill="none" stroke="#b4b277" stroke-opacity=".3" stroke-width="1.8"/>`).join("")}
      <rect width="${W}" height="${H}" fill="url(#shade)"/>
      <ellipse cx="48" cy="34" rx="24" ry="6" fill="#f4f0c4" opacity=".36" transform="rotate(-10 48 34)" filter="url(#soft)"/>
    </g>
  </g>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 3}" height="${H}">
  <defs>
    <radialGradient id="body" gradientUnits="userSpaceOnUse" cx="48" cy="34" r="78"><stop offset="0" stop-color="#7c7a41"/><stop offset=".5" stop-color="#4a4a21"/><stop offset="1" stop-color="#23240e"/></radialGradient>
    <radialGradient id="poison" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#ff9be2"/><stop offset=".4" stop-color="#d42aa0"/><stop offset="1" stop-color="#7d0f63"/></radialGradient>
    <linearGradient id="shade" x1=".3" y1="0" x2=".62" y2="1"><stop offset=".5" stop-color="#101503" stop-opacity="0"/><stop offset="1" stop-color="#101503" stop-opacity=".62"/></linearGradient>
    <filter id="soft" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="3"/></filter>
  </defs>${PELLETS.map(one).join("")}
</svg>`;
const sheet = await sharp(Buffer.from(svg)).png().toBuffer();
const [a, w] = await Promise.all([sharp(sheet).avif({ quality: 64, effort: 6, chromaSubsampling: "4:4:4" }).toFile(to("drops.avif")), sharp(sheet).webp({ quality: 86, alphaQuality: 92, effort: 6 }).toFile(to("drops.webp"))]);
console.log(`drops ${a.width}x${a.height}  ${(a.size / 1000).toFixed(1)} KB, or ${(w.size / 1000).toFixed(1)} KB`);
