// NO. 0651 — a chestnut husk splitting, and the line drawn for it to fail along.
//
// What the morphology says, and what each observation became:
//
//   1. The part: the husk, ripe and opening. A round burr grown hard, deep
//      green shading to brown at its foot, bristling all over with stiff
//      spines, and split at the crown in a cross, its four valves peeled back in
//      a star and the glossy brown chestnuts packed between them. The round
//      spiked green body. (Split in one slit across its face with the nuts in
//      a row, and long spines out of its sides, it read as a mouth and arms.)
//   2. The field note's record is strength gained by being knocked about —
//      thigmomorphogenesis, the plant's thickening under repeated stress.
//   3. The note's point is that a hard case is useless unless it can be told
//      where to fail. A dehiscing fruit lays down a suture as it grows — a
//      narrow file of cells left thin-walled while everything round them
//      hardens — so that when the tissue dries and tension builds, it splits
//      exactly there. Fig. 2: a piece of the husk wall cut across, the thick
//      walled cells either side and the thin-walled seam between them.
import { mulberry32, r1, INK } from "./lib.mjs";
import { standardDefs, contact } from "./kit.mjs";

export const slug = "quilladin";
export const no = 651;
const SIZE = 800;

export function draw() {
  const rand = mulberry32(651);
  const defs = standardDefs(651);
  const out = [];
  contact(out, 320, 758, 200, 16);

  const cx = 320, cy = 616, R = 136;
  defs.push(`<radialGradient id="hk" cx="0.4" cy="0.3" r="0.85"><stop offset="0" stop-color="#c8e49a"/><stop offset="0.6" stop-color="#8ab85a"/><stop offset="1" stop-color="#5a6a34"/></radialGradient>`);
  // the body of the husk, the top a little flattened where it has opened
  out.push(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#hk)" stroke="${INK}" stroke-width="2" filter="url(#pen)"/>`);
  // stiff spines all over
  const sp = [];
  for (let k = 0; k < 170; k++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * R;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (y < cy - R * 0.55) continue;
    const L = 8 + (r / R) * 12;
    sp.push(`M${r1(x)},${r1(y)} l${r1(Math.cos(a) * L)},${r1(Math.sin(a) * L)}`);
  }
  out.push(`<path d="${sp.join(" ")}" stroke="#4e6a2e" stroke-width="1.6" stroke-linecap="round"/>`);
  // the opening at the crown: the husk burst along its cross-shaped suture,
  // two valves splayed up and out behind with their pale insides showing, two
  // curled down and out in front, and the chestnuts standing in a row between.
  // (A pale almond round a single glossy nut, as first drawn, read as an eye.)
  const tx = cx, ty = cy - R * 0.8;
  const spines = (pts) => pts.map(([x, y, a]) => `M${r1(x)},${r1(y)} l${r1(Math.cos(a) * 11)},${r1(Math.sin(a) * 11)}`).join(" ");
  for (const s of [-1, 1]) {
    const tip = [tx + s * 96, ty - 54];
    out.push(`<path d="M${tx + s * 12},${ty + 12} C${tx + s * 30},${ty - 20} ${tx + s * 62},${ty - 46} ${tip[0]},${tip[1]} C${tx + s * 92},${ty - 22} ${tx + s * 80},${ty + 4} ${tx + s * 62},${ty + 20} Z" fill="#e8dcb0" stroke="${INK}" stroke-width="1.4"/>`);
    out.push(`<path d="${spines([0.25, 0.45, 0.65, 0.82].map((u) => [tx + s * (30 + u * 64), ty - 6 - u * 46, -Math.PI / 2 - s * (0.9 - u * 0.4)]))}" stroke="#4e6a2e" stroke-width="1.6" stroke-linecap="round"/>`);
  }
  for (const [dx, h, rot] of [[-38, 40, -16], [0, 50, 0], [38, 40, 16]]) {
    const x = tx + dx, y = ty + 12;
    out.push(`<g transform="rotate(${rot} ${x} ${y})"><path d="M${x - 18},${y + 10} C${x - 20},${y - 12} ${x - 9},${y - h + 10} ${x},${y - h} C${x + 9},${y - h + 10} ${x + 20},${y - 12} ${x + 18},${y + 10} Z" fill="#6e3e1e" stroke="${INK}" stroke-width="1.3"/><path d="M${x - 11},${y + 2} C${x - 12},${y - 14} ${x - 7},${y - h + 18} ${x - 2},${y - h + 8}" fill="none" stroke="#c08a5a" stroke-width="2.6" stroke-opacity="0.55" stroke-linecap="round"/><path d="M${x},${y - h} l0,-7" stroke="#d8c49a" stroke-width="2" stroke-linecap="round"/></g>`);
  }
  for (const s of [-1, 1]) {
    const tip = [tx + s * 124, ty + 6];
    out.push(`<path d="M${tx + s * 6},${ty + 26} C${tx + s * 40},${ty + 6} ${tx + s * 90},${ty - 8} ${tip[0]},${tip[1]} C${tx + s * 96},${ty + 24} ${tx + s * 60},${ty + 36} ${tx + s * 20},${ty + 38} Z" fill="#7aa84e" stroke="${INK}" stroke-width="1.4"/>`);
    out.push(`<path d="${spines([0.3, 0.5, 0.7, 0.88].map((u) => [tx + s * (24 + u * 96), ty + 18 - u * 18, -Math.PI / 2 + s * (0.2 + u * 0.5)]))}" stroke="#4e6a2e" stroke-width="1.6" stroke-linecap="round"/>`);
  }

  // ── fig. 2: the husk wall cut across, and the suture ──────────────────────
  out.push("<!-- fig. 2 -->"); // shiny plates leave the diagram in its own colours
  const fx = 690, fy = 690;
  out.push(`<rect x="${fx - 90}" y="${fy - 60}" width="180" height="120" rx="4" fill="#f4ead0" stroke="${INK}" stroke-width="1.4"/>`);
  for (let row = 0; row < 5; row++) {
    for (let c = 0; c < 9; c++) {
      const x = fx - 84 + c * 20, y = fy - 54 + row * 22;
      const seam = c === 4;
      out.push(`<rect x="${x}" y="${y}" width="18" height="20" rx="3" fill="${seam ? "#f8f4e4" : "#b8844a"}" stroke="#6e4a2a" stroke-width="${seam ? 0.6 : 2.4}"/>`);
      if (!seam) out.push(`<rect x="${x + 6}" y="${y + 6}" width="6" height="8" rx="2" fill="#f4ead0"/>`);
    }
  }
  out.push(`<path d="M${fx},${fy - 76} L${fx},${fy - 64} M${fx},${fy + 64} L${fx},${fy + 76}" stroke="#c8402e" stroke-width="2"/>`);
  contact(out, fx, fy + 66, 100, 5, 0.18);

  return { size: SIZE, defs: defs.join("\n"), body: out.join("\n") };
}
