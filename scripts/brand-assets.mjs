// Rebuilds the brand preview page and the rendered brand images. How and when to run it: docs/brand.md, "Regenerating the assets".
//
//   node scripts/brand-assets.mjs                writes scripts/brand-preview.html, public/og.png and public/apple-touch-icon.png
//   node scripts/brand-assets.mjs --contrast     prints the contrast tables of docs/brand.md as Markdown, and writes nothing
//   node scripts/brand-assets.mjs --shot <file>  also saves a full-page picture of the preview
//
// The pictures need Chrome and playwright-core, which this repo does not depend on: `npm install --no-save playwright-core`.
// Without it the script still rebuilds the preview page and says which pictures it skipped.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (flag) => { const i = process.argv.indexOf(flag); return i < 0 ? null : process.argv[i + 1] ?? ""; };

// ---------- Tokens. The brief fixes these; `added` marks the ones this kit proposes (docs/brand.md, "Additions"). ----------
const TOKENS = [
  { name: "paper", hex: "#f8f5ec", group: "Paper", role: "The page" },
  { name: "card", hex: "#fffdf7", group: "Paper", role: "Raised surfaces" },
  { name: "hair", hex: "#e7e0cd", group: "Paper", role: "Rules and quiet borders" },
  { name: "hair-strong", hex: "#d3c9b1", group: "Paper", role: "Borders of things you press or type in" },
  { name: "ink", hex: "#24170f", group: "Ink", role: "Text and headings" },
  { name: "soft", hex: "#6d5c4c", group: "Ink", role: "Secondary text" },
  { name: "label", hex: "#7a6b59", group: "Ink", role: "Monospace labels on paper" },
  { name: "carrot", hex: "#f05e1b", group: "Carrot", role: "The accent: one phrase per heading, the main action" },
  { name: "carrot-ink", hex: "#a93a05", group: "Carrot", role: "Small accent text and links on light" },
  { name: "carrot-soft", hex: "#fde8dc", group: "Carrot", role: "Accent tint" },
  { name: "on-carrot", hex: "#2a1204", group: "Carrot", role: "Text on a carrot fill", added: true },
  { name: "carrot-hover", hex: "#f76f2e", group: "Carrot", role: "Carrot fill under the pointer", added: true },
  { name: "carrot-lit", hex: "#ff9d68", group: "Carrot", role: "Accent text and strokes on soil", added: true },
  { name: "leaf", hex: "#a9d86a", group: "Leaf", role: "Survived: fills and marks" },
  { name: "leaf-ink", hex: "#2f4d0c", group: "Leaf", role: "Survived: text on light" },
  { name: "leaf-soft", hex: "#e3f2c9", group: "Leaf", role: "Survived: tint" },
  { name: "struck", hex: "#e2573a", group: "Struck", role: "Struck down: marks and large type" },
  { name: "struck-soft", hex: "#ffe0d6", group: "Struck", role: "Struck down: tint" },
  { name: "struck-ink", hex: "#a5341a", group: "Struck", role: "Struck down: text on light", added: true },
  { name: "struck-lit", hex: "#ff9c82", group: "Struck", role: "Struck down: text on soil", added: true },
  { name: "sun", hex: "#ffd166", group: "Sun", role: "A note the lab wrote to itself" },
  { name: "s0", hex: "#5f3f2c", group: "Soil", role: "Topsoil" },
  { name: "s1", hex: "#523526", group: "Soil", role: "" },
  { name: "s2", hex: "#452b1e", group: "Soil", role: "" },
  { name: "s3", hex: "#382217", group: "Soil", role: "Soil panels" },
  { name: "s4", hex: "#2b1910", group: "Soil", role: "" },
  { name: "s5", hex: "#1f120b", group: "Soil", role: "" },
  { name: "s6", hex: "#140b07", group: "Soil", role: "Bottom of the burrow" },
  { name: "cream", hex: "#fff6e6", group: "On soil", role: "Text on soil" },
  { name: "tan", hex: "#e6d2ba", group: "On soil", role: "Secondary text on soil" },
  { name: "label-soil", hex: "#c9b29b", group: "On soil", role: "Monospace labels on soil", added: true },
  { name: "rule", hex: "#ffffff17", group: "On soil", role: "Hairlines on soil" },
];
const HEX = Object.fromEntries(TOKENS.map((t) => [t.name, t.hex]));
const SOIL = ["s0", "s1", "s2", "s3", "s4", "s5", "s6"];
const hex = (name) => HEX[name] ?? name;

// ---------- WCAG 2 contrast ----------
const channels = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const linear = (c) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const luminance = (h) => { const [r, g, b] = channels(h).map(linear); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
// A colour with alpha (only --rule) is first laid over the ground it sits on.
const over = (fg, bg) => fg.length === 9 ? "#" + channels(fg).map((c, i) => Math.round(c * (parseInt(fg.slice(7), 16) / 255) + channels(bg)[i] * (1 - parseInt(fg.slice(7), 16) / 255)).toString(16).padStart(2, "0")).join("") : fg;
const ratio = (fg, bg) => { const [a, b] = [luminance(over(hex(fg), hex(bg))), luminance(hex(bg))].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); };
// Ratios are cut, not rounded, so a 4.499 never shows as a passing 4.50.
const two = (r) => (Math.floor(r * 100) / 100).toFixed(2);
const verdict = (r) => r >= 4.5 ? "pass" : r >= 3 ? "large" : "fail";
const WORDS = { pass: "Passes for all text", large: "Large text and graphics only", fail: "Decoration only" };
const SHORT = { pass: "All text", large: "Large text only", fail: "Decoration only" };

// Every text and background pair the site uses on light ground. [text, ground, where it is used]
const LIGHT = [
  ["ink", "paper", "Body text and headings"], ["ink", "card", "Body text on raised surfaces"],
  ["soft", "paper", "Secondary text"], ["soft", "card", "Secondary text on raised surfaces"],
  ["label", "paper", "Monospace labels, 14px"], ["label", "card", "Monospace labels and placeholders on cards"],
  ["carrot-ink", "paper", "Links and small accent text"], ["carrot-ink", "card", "Links and small accent text on cards"],
  ["carrot-ink", "carrot-soft", "Text on the carrot tint"],
  ["carrot", "paper", "The carrot phrase in a heading; the focus ring"], ["carrot", "card", "The carrot phrase in a heading on a card"],
  ["on-carrot", "carrot", "Button text on carrot"], ["on-carrot", "carrot-hover", "Button text on carrot, under the pointer"], ["#ffffff", "carrot", "White on carrot: not used"],
  ["leaf-ink", "leaf-soft", "The survived tag"], ["leaf-ink", "leaf", "Text on a leaf fill"], ["leaf-ink", "paper", "Survived text on paper"], ["leaf", "paper", "Leaf as a fill or mark on paper"],
  ["struck", "paper", "Struck as a mark or large type on paper"], ["struck", "card", "Struck as a mark or large type on a card"], ["struck", "struck-soft", "Struck on its own tint"],
  ["struck-ink", "paper", "Struck-down text on paper"], ["struck-ink", "card", "Struck-down text on a card"], ["struck-ink", "struck-soft", "The struck-down tag"],
  ["ink", "sun", "A lab note"], ["sun", "paper", "Sun as a fill on paper"],
  ["ink", "carrot-soft", "Body text on the carrot tint"], ["ink", "leaf-soft", "Body text on the leaf tint"], ["ink", "struck-soft", "Body text on the struck tint"],
  ["soft", "carrot-soft", "Secondary text on the carrot tint"], ["soft", "leaf-soft", "Secondary text on the leaf tint"], ["soft", "struck-soft", "Secondary text on the struck tint"],
  ["label", "carrot-soft", "A label on the carrot tint"], ["label", "leaf-soft", "A label on the leaf tint"], ["label", "struck-soft", "A label on the struck tint"],
  ["hair", "paper", "Rules"], ["hair-strong", "paper", "Stronger borders and the + marks"], ["hair-strong", "card", "The edge of an input or card"],
];
// On soil, every text colour against every depth.
const ON_SOIL = [
  ["cream", "Text and headings"], ["tan", "Secondary text"], ["label-soil", "Monospace labels"], ["label", "The paper label colour: not for soil"],
  ["carrot-lit", "Accent text and icon strokes"], ["carrot", "The carrot phrase in a heading, fills"],
  ["leaf", "Survived"], ["struck-lit", "Struck-down text"], ["struck", "Struck as a mark or ring"], ["sun", "A lab note"], ["rule", "Hairlines"],
];

if (process.argv.includes("--contrast")) {
  const tok = (n) => HEX[n] ? `\`--${n}\`` : `\`${n}\``;
  const out = ["| Text | Ground | Ratio | Verdict | Used for |", "| --- | --- | --- | --- | --- |"];
  for (const [fg, bg, use] of LIGHT) { const r = ratio(fg, bg); out.push(`| ${tok(fg)} | ${tok(bg)} | ${two(r)} | ${WORDS[verdict(r)]} | ${use} |`); }
  out.push("", `| On soil | ${SOIL.map((s) => `\`--${s}\``).join(" | ")} | Lowest | Used for |`, `| --- | ${SOIL.map(() => "---").join(" | ")} | --- | --- |`);
  for (const [fg, use] of ON_SOIL) { const rs = SOIL.map((s) => ratio(fg, s)); out.push(`| ${tok(fg)} | ${rs.map(two).join(" | ")} | ${WORDS[verdict(Math.min(...rs))]} | ${use} |`); }
  console.log(out.join("\n"));
  process.exit(0);
}

// ---------- The real components, drawn to static markup ----------
const { createServer } = await import("vite");
const vite = await createServer({ configFile: false, root, appType: "custom", logLevel: "error", server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });
const { Rabbit } = await vite.ssrLoadModule("/src/Rabbit.tsx");
const { Icon, ICON_NAMES } = await vite.ssrLoadModule("/src/brand/icons.tsx");
await vite.close();
const draw = (component, props) => renderToStaticMarkup(createElement(component, props));
const rabbit = (pose) => draw(Rabbit, { pose });
const icon = (name, extra) => draw(Icon, { name, ...extra });
const iconCss = readFileSync(resolve(root, "src/brand/icons.css"), "utf8").replace(/\/\*[\s\S]*?\*\/\s*/g, "").trim();

// Soil as type, the same recipe as the site: sparse specks near the surface, packed ground further down.
const SPECKS = " .·.:·°:;o+*x%#";
const strata = (rows, cols, from = 0, to = 1) => Array.from({ length: rows }, (_, r) => {
  const depth = from + (to - from) * (r / Math.max(1, rows - 1));
  return Array.from({ length: cols }, (_, c) => {
    const noise = Math.abs(Math.sin(r * 127.1 + c * 311.7) * 43758.5453) % 1, vein = Math.sin(c / 9 + r / 2.3) * .12;
    const level = noise < .34 - depth * .26 ? 0 : (noise * .55 + depth * .7 + vein) * SPECKS.length;
    return SPECKS[Math.max(0, Math.min(SPECKS.length - 1, Math.floor(level)))];
  }).join("");
}).join("\n");

// ---------- Preview page ----------
const POSES = [
  ["idle", "Idle", "The mark. Calm, waiting, no news.", "40 × 44"],
  ["digging", "Digging", "Working: a run is searching or reviewing.", "48 × 44"],
  ["asleep", "Asleep", "An idea that failed review.", "40 × 44"],
  ["leaping", "Leaping", "An idea that survived.", "56 × 44"],
];
const TYPE = [
  ["Headline", "Bricolage Grotesque 500", "64 / 67", "38 / 40", "−0.035em", `<span style="font:500 64px/67px var(--display);letter-spacing:-.035em">Give your agent <em>a research lab</em>.</span>`],
  ["Heading", "Bricolage Grotesque 500", "44 / 48", "30 / 32", "−0.03em", `<span style="font:500 44px/48px var(--display);letter-spacing:-.03em">Then it <em>runs the experiment</em>.</span>`],
  ["Sub-heading", "Bricolage Grotesque 500", "28 / 32", "28 / 32", "−0.02em", `<span style="font:500 28px/32px var(--display);letter-spacing:-.02em">Each result shapes the next</span>`],
  ["Card heading", "Bricolage Grotesque 500", "22 / 26", "22 / 26", "−0.01em", `<span style="font:500 22px/26px var(--display);letter-spacing:-.01em">How to prove it wrong</span>`],
  ["Lead", "Instrument Sans 400", "18 / 26", "16 / 24", "0", `<span style="font:400 18px/26px var(--text)">Tell your AI agent a goal. Rabbithole derives a question worth testing, runs the experiments on its own hardware and brings the results back to your agent.</span>`],
  ["Body", "Instrument Sans 400, 600 for emphasis", "16 / 24", "16 / 24", "0", `<span style="font:400 16px/24px var(--text)">Each idea is checked against published work and fixed review criteria. <b style="font-weight:600">Most die.</b></span>`],
  ["Small", "Instrument Sans 400", "14 / 20", "14 / 20", "0", `<span style="font:400 14px/20px var(--text);color:var(--soft)">The lab reads abstracts, not full texts, and AI review is not proof.</span>`],
  ["Label", "Geist Mono 400, number 500", "14 / 17", "14 / 17", "+0.06em, capitals", `<span class="lbl" style="font-size:14px">[ <b>−05</b> M ] <i>·</i> THE RECORD</span>`],
  ["Code", "Geist Mono 400", "12 / 20", "12 / 20", "0", `<span style="font:400 12px/20px var(--mono)">const run = await client.runs.create({ question });</span>`],
  ["Signature", "Caveat 600", "44 / 44", "30 / 30", "0", `<span style="font:600 44px/44px var(--hand);color:var(--ink)">Ada Lovelace</span>`],
];
const SPACE = [4, 8, 12, 16, 24, 32, 48, 64, 96, 128];

const light = (t) => luminance(over(t.hex, "#382217")) > 0.3;
const swatchNote = (t) => {
  const r = (fg, bg) => two(ratio(fg, bg));
  if (t.group === "Soil") return `cream ${r("cream", t.name)} · tan ${r("tan", t.name)}`;
  if (t.group === "On soil" || t.name.endsWith("-lit")) { const rs = SOIL.map((s) => ratio(t.name, s)); return `on soil ${two(Math.min(...rs))} to ${two(Math.max(...rs))}`; }
  if (["paper", "card", "sun", "carrot-soft", "leaf-soft", "struck-soft", "leaf"].includes(t.name)) return `ink on it ${r("ink", t.name)}`;
  if (t.name === "carrot-hover") return `on-carrot on it ${r("on-carrot", t.name)}`;
  if (t.name === "on-carrot") return `on carrot ${r(t.name, "carrot")}`;
  return `on paper ${r(t.name, "paper")} · on card ${r(t.name, "card")}`;
};
const swatch = (t) => `<li class="sw"><span class="chip${light(t) ? "" : " dark"}" style="background:${t.hex.length === 9 ? `linear-gradient(${t.hex},${t.hex}),${HEX.s3}` : t.hex}">${t.added ? `<i>NEW</i>` : ""}</span><b>--${t.name}</b><code>${t.hex}</code>${t.role ? `<span>${t.role}</span>` : ""}<small>${swatchNote(t)}</small></li>`;
const group = (name) => { const ts = TOKENS.filter((t) => t.group === name); return `<div class="grp" style="--n:${ts.length}"><h3 class="lbl">${name.toUpperCase()}</h3><ul class="sws">${ts.map(swatch).join("")}</ul></div>`; };
const pill = (r) => `<span class="v ${verdict(r)}">${SHORT[verdict(r)]}</span>`;
const lightRow = ([fg, bg, use]) => { const r = ratio(fg, bg); return `<tr><td><span class="demo" style="background:${hex(bg)};color:${hex(fg)}">Rabbithole 123</span></td><td><code>${fg} on ${bg}</code><span>${use}</span></td><td class="num">${two(r)}</td><td>${pill(r)}</td></tr>`; };
const soilRow = ([fg, use]) => { const rs = SOIL.map((s) => ratio(fg, s)); return `<tr><th><code>--${fg}</code><span>${use}</span></th>${SOIL.map((s, i) => `<td style="background:${HEX[s]};color:${over(HEX[fg], HEX[s])}" class="${verdict(rs[i])}">${two(rs[i])}</td>`).join("")}<td>${pill(Math.min(...rs))}</td></tr>`; };
const sizes = (pose, hs) => hs.map((h) => `<span class="fig" style="--h:${h}px">${rabbit(pose)}<small>${h}</small></span>`).join("");
const poseCard = ([pose, name, means, box]) => `<li><p><b>${name}</b>${means}<small>${box}</small></p><div class="stage">${sizes(pose, [24, 48, 120])}</div><div class="stage on-soil">${sizes(pose, [24, 48, 120])}</div></li>`;
const sec = (depth, name, title, body, cls = "") => `<section class="sec ${cls}"><div class="in"><p class="lbl head">[ <b>${depth}</b> M ] <i>·</i> ${name}</p><h2>${title}</h2>${body}</div></section>`;
const brand = (pose = "idle") => `<span class="brand">${rabbit(pose)}Rabbithole</span>`;

const css = `
:root { --paper:#f8f5ec; --card:#fffdf7; --hair:#e7e0cd; --hair-strong:#d3c9b1; --ink:#24170f; --soft:#6d5c4c; --label:#7a6b59;
  --carrot:#f05e1b; --carrot-ink:#a93a05; --carrot-soft:#fde8dc; --leaf:#a9d86a; --leaf-ink:#2f4d0c; --leaf-soft:#e3f2c9; --struck:#e2573a; --struck-soft:#ffe0d6; --sun:#ffd166;
  --s0:#5f3f2c; --s1:#523526; --s2:#452b1e; --s3:#382217; --s4:#2b1910; --s5:#1f120b; --s6:#140b07; --cream:#fff6e6; --tan:#e6d2ba; --rule:#ffffff17;
  /* Additions proposed by the kit */
  --on-carrot:#2a1204; --carrot-hover:#f76f2e; --carrot-lit:#ff9d68; --struck-ink:#a5341a; --struck-lit:#ff9c82; --label-soil:#c9b29b;
  --display:"Bricolage Grotesque",sans-serif; --text:"Instrument Sans",system-ui,sans-serif; --mono:"Geist Mono",ui-monospace,SFMono-Regular,Menlo,monospace; --hand:"Caveat",cursive;
  --r-1:8px; --r-2:12px; --r-3:20px;
  --lift-1:0 1px 2px #24170f0f,0 4px 12px -6px #24170f24; --lift-2:0 1px 2px #24170f0f,0 28px 56px -30px #24170f47;
  --ground:var(--paper); }
* { box-sizing:border-box; margin:0; } ul,ol { list-style:none; padding:0; }
body { background:var(--paper); color:var(--ink); font:400 16px/24px var(--text); -webkit-font-smoothing:antialiased; }
.in { position:relative; width:min(1240px,100%); margin-inline:auto; padding-inline:52px; border-inline:1px solid var(--hair); }
.sec { border-top:1px solid var(--hair); } .sec>.in { padding-bottom:96px; }
.sec>.in::before,.sec>.in::after { content:"+"; position:absolute; top:-10px; font:400 15px/19px var(--mono); color:var(--hair-strong); width:19px; text-align:center; } .sec>.in::before { left:-10px; } .sec>.in::after { right:-10px; }
.lbl { font:400 12px/1 var(--mono); letter-spacing:.06em; text-transform:uppercase; color:var(--label); white-space:nowrap; } .lbl b { font-weight:500; color:var(--carrot-ink); } .lbl i { font-style:normal; opacity:.6; }
.lbl.head { padding-block:26px; } h3.lbl { margin-bottom:12px; }
h1,h2 { font-family:var(--display); font-weight:600; letter-spacing:-.03em; text-wrap:balance; } h1 { font-size:52px; line-height:54px; } h2 { font-size:40px; line-height:44px; margin:18px 0 12px; }
h1 em,h2 em,.scale em { font-style:normal; color:var(--carrot); }
.two { font-size:17px; line-height:26px; color:var(--soft); max-width:74ch; text-wrap:pretty; } .two b { color:var(--ink); font-weight:600; }
.two+* { margin-top:40px; } code { font:400 12.5px/1.4 var(--mono); }
.note { margin-top:16px; font-size:14px; line-height:20px; color:var(--soft); max-width:92ch; }

.rabbit { display:block; overflow:visible; fill:var(--ink); } .eye { fill:var(--ground); } .nose { fill:var(--carrot); } .lid { fill:none; stroke:var(--ground); stroke-width:1.6; stroke-linecap:round; } .dirt { fill:var(--s1); }
.on-soil { --ground:var(--s3); background:var(--s3); color:var(--cream); } .on-soil .rabbit { fill:var(--cream); } .on-soil .dirt { fill:var(--tan); }
.brand { display:inline-flex; align-items:center; gap:.47em; font:700 18px/1 var(--display); letter-spacing:-.01em; color:var(--ink); } .brand .rabbit { width:1.16em; fill:var(--carrot); } .brand .nose { fill:var(--ground); }
.on-soil .brand { color:var(--cream); } .on-soil .brand .rabbit { fill:var(--cream); } .on-soil .brand .nose { fill:var(--carrot); }
${iconCss}

.mast { display:flex; justify-content:space-between; align-items:center; height:64px; border-bottom:1px solid var(--hair); }
.hero>.in { padding-block:72px 80px; } .hero h1 { margin:20px 0 18px; }

/* Colour */
.grps { display:grid; grid-template-columns:repeat(7,1fr); gap:40px 16px; } .grp { grid-column:span var(--n); }
.sws { display:grid; grid-template-columns:repeat(var(--n),1fr); gap:16px; }
.sw { display:grid; gap:3px; align-content:start; font-size:13px; line-height:17px; color:var(--soft); } .sw b { font:500 12.5px/1.3 var(--mono); color:var(--ink); margin-top:7px; } .sw code { color:var(--label); } .sw small { font:400 11.5px/1.35 var(--mono); color:var(--label); }
.chip { position:relative; display:block; height:76px; border-radius:var(--r-2); border:1px solid #24170f1f; } .chip i { position:absolute; right:7px; top:7px; font:500 10px/1 var(--mono); letter-spacing:.06em; font-style:normal; padding:3px 5px; border-radius:5px; background:#fffdf7cc; color:var(--ink); } .chip.dark { border-color:#ffffff17; }
table { width:100%; border-collapse:collapse; font-size:14px; line-height:20px; } th,td { text-align:left; padding:9px 12px 9px 0; border-bottom:1px solid var(--hair); vertical-align:middle; } thead th { font:400 11.5px/1 var(--mono); letter-spacing:.06em; text-transform:uppercase; color:var(--label); padding-bottom:12px; }
td.num { font:500 13px/1 var(--mono); font-variant-numeric:tabular-nums; } td code,th code { color:var(--ink); }
.demo { display:inline-block; padding:6px 10px; border-radius:var(--r-1); border:1px solid #24170f14; font:500 14px/18px var(--text); white-space:nowrap; }
.v { display:inline-block; font:500 11.5px/1 var(--mono); letter-spacing:.02em; padding:5px 8px; border-radius:6px; white-space:nowrap; } .v.pass { background:var(--leaf-soft); color:var(--leaf-ink); } .v.large { background:var(--sun); color:var(--ink); } .v.fail { background:var(--struck-soft); color:var(--struck-ink); }
.cols2 { display:grid; grid-template-columns:1fr 1fr; gap:0 48px; align-items:start; }
.lightt td:first-child { width:150px; } .lightt td:nth-child(2) span { display:block; font-size:12.5px; line-height:16px; color:var(--soft); } .lightt td.num { width:56px; } .lightt td:last-child { width:128px; padding-right:0; } .lightt td { padding-block:7px; }
h2+ul,h2+div { margin-top:36px; }
.soilt th { width:250px; font-weight:400; } .soilt th span { display:block; font-size:12.5px; line-height:16px; color:var(--soft); } .soilt td:not(:last-child) { padding:0; width:74px; text-align:center; font:500 13px/40px var(--mono); border-bottom:0; } .soilt td:last-child { padding-left:16px; } .soilt thead th:not(:first-child):not(:last-child) { text-align:center; }
.soilt td.fail { text-decoration:line-through; } .soilt td.large { font-style:italic; }
.sub { font:600 21px/26px var(--display); letter-spacing:-.01em; margin:56px 0 6px; } .sub+.note { margin:0 0 20px; }

/* Type */
.faces { display:grid; grid-template-columns:repeat(4,1fr); gap:16px; } .faces li { background:var(--card); border:1px solid var(--hair); border-radius:var(--r-2); padding:20px 20px 22px; display:grid; gap:8px; align-content:start; font-size:14px; line-height:20px; color:var(--soft); }
.faces b { display:block; font-size:44px; line-height:48px; color:var(--ink); font-weight:600; } .faces strong { color:var(--ink); font-weight:600; }
.scale td:first-child { width:120px; font-weight:600; } .scale td:nth-child(2) { width:230px; color:var(--soft); } .scale td.num { width:92px; color:var(--soft); font-weight:400; } .scale td:nth-child(5) { width:120px; color:var(--soft); font-size:13px; } .scale td { padding-block:14px; }
.patterns { display:grid; grid-template-columns:1.25fr 1fr 1fr; gap:16px; margin-top:40px; } .patterns li { background:var(--card); border:1px solid var(--hair); border-radius:var(--r-2); padding:22px 24px 24px; } .patterns h3 { margin-bottom:18px; }
.sign { display:flex; align-items:flex-end; gap:10px; font-size:14px; color:var(--soft); } .sign span { flex:1; border-bottom:1px solid var(--hair-strong); font:600 44px/44px var(--hand); color:var(--ink); padding:0 6px 2px; }

/* Mark */
.marks { display:grid; grid-template-columns:1fr 1fr 1fr; gap:16px; } .marks>li { border:1px solid var(--hair); border-radius:var(--r-2); min-height:190px; display:grid; place-items:center; position:relative; overflow:hidden; } .marks .brand { font-size:44px; }
.marks .on-card { background:var(--card); --ground:var(--card); } .marks small,.rules small { position:absolute; left:14px; top:12px; font:400 11.5px/1 var(--mono); letter-spacing:.06em; text-transform:uppercase; color:var(--label); } .marks .on-soil small { color:var(--label-soil); }
.rules { display:grid; grid-template-columns:1.2fr 1fr 1.4fr; gap:16px; margin-top:16px; } .rules>li { border:1px solid var(--hair); border-radius:var(--r-2); min-height:210px; position:relative; display:grid; place-items:center; padding:40px 20px 20px; }
.clear { position:relative; padding:44px; outline:1px dashed var(--carrot); } .clear .brand { font-size:38px; outline:1px solid var(--hair-strong); } .clear::before,.clear::after { content:"x"; position:absolute; font:500 12px/1 var(--mono); color:var(--carrot-ink); } .clear::before { left:50%; top:16px; } .clear::after { left:18px; top:50%; margin-top:-6px; }
.mins { display:grid; gap:18px; justify-items:start; } .mins div { display:flex; align-items:center; gap:14px; font:400 12px/1 var(--mono); color:var(--label); } .mins .glyph .rabbit { width:14px; fill:var(--carrot); } .mins .glyph .nose { fill:var(--paper); }
.donts { display:grid; grid-template-columns:1fr 1fr; gap:22px 28px; width:100%; } .donts div { display:grid; gap:8px; justify-items:start; font-size:12.5px; line-height:16px; color:var(--soft); } .donts .brand { font-size:21px; position:relative; } .donts .brand::after { content:""; position:absolute; left:-6px; right:-6px; top:50%; border-top:2px solid var(--struck); transform:rotate(-8deg); }

/* Poses */
.poses { border:1px solid var(--hair); border-radius:var(--r-2); overflow:hidden; background:var(--card); } .poses li { display:grid; grid-template-columns:250px 1fr 1fr; } .poses li+li { border-top:1px solid var(--hair); }
.poses p { padding:24px; font-size:14px; line-height:20px; color:var(--soft); align-self:center; } .poses p b { display:block; font:600 21px/26px var(--display); letter-spacing:-.01em; color:var(--ink); margin-bottom:2px; } .poses p small { display:block; margin-top:10px; font:400 11.5px/1 var(--mono); letter-spacing:.06em; color:var(--label); }
.stage { display:flex; align-items:flex-end; justify-content:center; gap:44px; padding:22px 24px 14px; --ground:var(--card); border-left:1px solid var(--hair); } .stage.on-soil { --ground:var(--s3); border-left:0; }
.fig { display:grid; justify-items:center; gap:8px; } .fig .rabbit { height:var(--h); } .fig small { font:400 10.5px/1 var(--mono); color:var(--label); } .on-soil .fig small { color:var(--label-soil); }

/* Icons */
.icons { display:grid; grid-template-columns:repeat(8,1fr); border:1px solid var(--hair); border-radius:var(--r-2); background:var(--card); overflow:hidden; } .icons li { display:grid; justify-items:center; gap:12px; padding:26px 8px 18px; border-right:1px solid var(--hair); border-bottom:1px solid var(--hair); margin:0 -1px -1px 0; font:400 12px/1 var(--mono); color:var(--label); } .icons .icon { width:40px; height:40px; color:var(--ink); }
.uses { display:grid; grid-template-columns:1.25fr 1.1fr 1fr; gap:16px; margin-top:16px; } .uses>li { border:1px solid var(--hair); border-radius:var(--r-2); padding:44px 22px 22px; position:relative; display:flex; flex-wrap:wrap; align-items:center; gap:14px 14px; background:var(--card); min-height:128px; } .uses small { position:absolute; left:14px; top:12px; font:400 11.5px/1 var(--mono); letter-spacing:.06em; text-transform:uppercase; color:var(--label); }
.uses .on-soil { border-color:var(--s3); --icon-glow:var(--carrot-lit); color:var(--tan); } .uses .on-soil small { color:var(--label-soil); }
.uses .steps { display:grid; gap:10px; align-content:start; } .steps span { display:flex; align-items:flex-end; gap:20px; } .steps i { line-height:0; font-style:normal; }
.btn { display:inline-flex; align-items:center; gap:8px; min-height:42px; padding:9px 16px; border-radius:var(--r-2); background:var(--carrot); color:var(--on-carrot); font:600 15.5px/1 var(--text); } .btn .icon { width:20px; height:20px; }
.line { display:inline-flex; align-items:center; gap:8px; font-size:15px; }

/* Space and surface */
.space { display:grid; gap:7px; } .space li { display:flex; align-items:center; gap:14px; font:400 12px/1 var(--mono); color:var(--label); } .space i { display:block; height:14px; background:var(--carrot-soft); border:1px solid #f05e1b55; border-radius:3px; } .space b { width:76px; font-weight:500; color:var(--ink); }
.boxes { display:flex; gap:16px; flex-wrap:wrap; } .boxes li { width:132px; height:96px; display:grid; place-items:center; background:var(--card); border:1px solid var(--hair-strong); font:400 12px/1.5 var(--mono); color:var(--label); text-align:center; }
.lines { display:grid; gap:14px; } .lines li { display:grid; grid-template-columns:150px 1fr; align-items:center; gap:16px; font:400 12px/1 var(--mono); color:var(--label); } .lines i { display:block; }
.soilbox { background:var(--s3); padding:14px 16px; border-radius:var(--r-1); }

/* Texture and the bottom of the burrow */
.deep { position:relative; background:linear-gradient(var(--s1),var(--s3) 40%,var(--s6)); color:var(--cream); --ground:var(--s3); overflow:hidden; } .deep .in { border-color:var(--rule); padding-block:8px 72px; } .deep .lbl { color:var(--label-soil); } .deep .lbl b { color:var(--carrot-lit); } .deep h2 em { color:var(--carrot-lit); } .deep .two { color:var(--tan); } .deep .two b { color:var(--cream); }
.strata { position:absolute; inset:0; margin:0; overflow:hidden; font:400 11px/13px var(--mono); letter-spacing:.2em; color:#fff; opacity:.085; white-space:pre; pointer-events:none; user-select:none; }
.tex { display:grid; grid-template-columns:repeat(3,1fr); gap:16px; position:relative; } .tex li { position:relative; height:132px; border:1px solid var(--rule); border-radius:var(--r-2); overflow:hidden; background:var(--s2); } .tex small { position:absolute; left:14px; bottom:12px; font:400 11.5px/1 var(--mono); letter-spacing:.06em; color:var(--cream); background:var(--s2); padding:4px 6px; border-radius:4px; }
.motion { position:relative; display:grid; grid-template-columns:repeat(4,1fr); border:1px solid var(--rule); border-radius:var(--r-2); margin-top:16px; background:#00000024; } .motion li { padding:18px 20px 20px; font-size:14px; line-height:20px; color:var(--tan); } .motion li+li { border-left:1px solid var(--rule); } .motion b { display:block; font:600 28px/32px var(--display); letter-spacing:-.02em; color:var(--cream); margin-bottom:4px; }
.share { position:relative; display:grid; grid-template-columns:1.9fr 1fr; gap:16px; margin-top:16px; align-items:start; } .share img { display:block; } .share .og { width:100%; height:auto; border-radius:var(--r-2); border:1px solid var(--rule); }
.fav { display:flex; flex-wrap:wrap; align-items:flex-end; gap:18px; padding:20px; border:1px solid var(--rule); border-radius:var(--r-2); background:#00000024; } .fav figure { display:grid; justify-items:center; gap:8px; font:400 10.5px/1 var(--mono); color:var(--label-soil); } .fav .apple { border-radius:22%; }
.end { position:relative; display:flex; justify-content:space-between; align-items:center; margin-top:56px; padding-top:24px; border-top:1px solid var(--rule); font-size:14px; color:var(--label-soil); }
`;

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rabbithole brand kit preview</title>
<!-- Built by scripts/brand-assets.mjs from src/Rabbit.tsx, src/brand/icons.tsx and the token table. Edit the script, not this file. -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700&family=Caveat:wght@500..700&family=Geist+Mono:wght@400;500&family=Instrument+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>${css}</style>
</head>
<body>
<header class="in mast">${brand()}<span class="lbl">[ <b>BRAND KIT</b> ] <i>·</i> PREVIEW OF DOCS/BRAND.MD</span></header>

<section class="hero"><div class="in">
  <p class="lbl">[ <b>00</b> M ] <i>·</i> THE SURFACE</p>
  <h1>Give your agent <em>a research lab</em>.</h1>
  <p class="two"><b>The brand kit at a glance.</b> The rabbit and the icons below are drawn by the components the site ships, and every ratio is worked out from the token table, so this page cannot drift from the code.</p>
</div></section>

${sec("−01", "COLOUR", "Paper above, <em>soil below</em>", `
  <p class="two"><b>One accent, three signals, seven depths of soil.</b> Carrot marks one phrase per heading and the main action. Leaf means survived, struck means struck down, sun is a note the lab wrote to itself. Tokens marked NEW are additions the kit proposes.</p>
  <div class="grps">${["Paper", "Ink", "Carrot", "Sun", "Leaf", "Struck", "Soil", "On soil"].map(group).join("")}</div>
  <h3 class="sub">Contrast on paper and card</h3>
  <p class="note">WCAG ratio for every text and ground pair we use. Text under 24px needs 4.5. Text of 24px and up, icons and focus rings need 3.</p>
  <div class="cols2">${[LIGHT.slice(0, Math.ceil(LIGHT.length / 2)), LIGHT.slice(Math.ceil(LIGHT.length / 2))].map((rows) => `<table class="lightt"><thead><tr><th>Sample</th><th>Pair and use</th><th>Ratio</th><th>Verdict</th></tr></thead><tbody>${rows.map(lightRow).join("")}</tbody></table>`).join("")}</div>
  <h3 class="sub">Contrast on soil</h3>
  <p class="note">Each text colour against each depth. A struck-through number fails even for large text. An italic number passes for large text only.</p>
  <table class="soilt"><thead><tr><th>Text</th>${SOIL.map((s) => `<th>--${s}</th>`).join("")}<th>Lowest</th></tr></thead><tbody>${ON_SOIL.map(soilRow).join("")}</tbody></table>
`)}

${sec("−02", "TYPE", "Four faces, <em>four jobs</em>", `
  <ul class="faces">
    <li><b style="font-family:var(--display)">Aa</b><span><strong>Bricolage Grotesque.</strong> Headings at 500 to 600, the wordmark at 700. Never 800.</span></li>
    <li><b style="font-family:var(--text)">Aa</b><span><strong>Instrument Sans.</strong> Everything you read: 400 for text, 500 to 600 for emphasis and buttons.</span></li>
    <li><b style="font-family:var(--mono);font-weight:500">Aa</b><span><strong>Geist Mono.</strong> Labels in square brackets, numbers, code and the soil specks.</span></li>
    <li><b style="font-family:var(--hand)">Aa</b><span><strong>Caveat.</strong> One place only: a name signed in the notebook.</span></li>
  </ul>
  <h3 class="sub">The scale</h3>
  <p class="note">Size and line height in pixels, from the eight type tokens in <code>src/style.css</code>. The two largest scale with the width of the screen; the phone column is a screen 390px wide.</p>
  <table class="scale"><thead><tr><th>Style</th><th>Face and weight</th><th>Desktop</th><th>Phone</th><th>Tracking</th><th>At desktop size</th></tr></thead><tbody>${TYPE.map(([n, f, d, p, t, s]) => `<tr><td>${n}</td><td>${f}</td><td class="num">${d}</td><td class="num">${p}</td><td>${t}</td><td>${s}</td></tr>`).join("")}</tbody></table>
  <ul class="patterns">
    <li><h3 class="lbl">THE TWO-TONE SENTENCE</h3><p class="two"><b>Most ideas die.</b> Each one is checked against published work and fixed review criteria, and the ones that are already known or do not hold are struck down.</p></li>
    <li><h3 class="lbl">THE BRACKETED LABEL</h3><p class="lbl" style="line-height:2.4">[ <b>−05</b> M ] <i>·</i> THE RECORD<br>[ <b>−02</b> M ] <i>·</i> THE EXPERIMENT<br>[ <b>03</b> ] LAUNCH</p></li>
    <li><h3 class="lbl">THE SIGNATURE</h3><p class="sign">Proposed by <span>Ada Lovelace</span></p></li>
  </ul>
`)}

${sec("−03", "THE MARK", "The rabbit and <em>the word</em>", `
  <ul class="marks">
    <li><small>On paper</small>${brand()}</li>
    <li class="on-card"><small>On card</small>${brand()}</li>
    <li class="on-soil"><small>On soil</small>${brand()}</li>
  </ul>
  <ul class="rules">
    <li><small>Clear space: one rabbit width, x, on every side</small><div class="clear">${brand()}</div></li>
    <li><small>Smallest sizes</small><div class="mins"><div><span class="brand" style="font-size:16px">${rabbit("idle")}Rabbithole</span>Word 16px</div><div><span class="glyph">${rabbit("idle")}</span>Rabbit alone 14px wide</div><div><img src="../public/icon.svg" width="16" height="16" alt="">Favicon 16px</div></div></li>
    <li><small>Do not</small><div class="donts">
      <div><span class="brand" style="color:var(--carrot)">${rabbit("idle")}Rabbithole</span>Set the word in carrot</div>
      <div><span class="brand" style="font-weight:500">${rabbit("idle")}Rabbithole</span>Change the weight or the face</div>
      <div><span class="brand"><span style="display:block;transform:scaleX(1.5);margin-inline:5px">${rabbit("idle")}</span>Rabbithole</span>Stretch or tilt the rabbit</div>
      <div><span class="brand">${rabbit("asleep")}Rabbithole</span>Swap in another pose</div>
    </div></li>
  </ul>
`)}

${sec("−04", "THE RABBIT", "One rabbit, <em>four poses</em>", `
  <p class="two"><b>The rabbit is the cursor of the story.</b> Each pose means one thing and is used for nothing else. Shown at 24, 48 and 120px tall, on card and on soil.</p>
  <ul class="poses">${POSES.map(poseCard).join("")}</ul>
`)}

${sec("−05", "ICONS", `${ICON_NAMES.length} icons, <em>one carrot stroke</em> each`, `
  <p class="two"><b>Drawn like the dig instruments.</b> A 48-unit grid, 3-unit strokes with round ends and corners, no fills. The carrot stroke is the part that carries the meaning.</p>
  <ul class="icons">${ICON_NAMES.map((n) => `<li>${icon(n)}${n}</li>`).join("")}</ul>
  <ul class="uses">
    <li class="steps"><small>Sizes: 16, 20, 24, 32, 48</small>${["launch", "notebook", "agent"].map((n) => `<span>${[16, 20, 24, 32, 48].map((s) => `<i style="font-size:${s / 1.5}px">${icon(n)}</i>`).join("")}</span>`).join("")}</li>
    <li class="on-soil"><small>On soil: tan strokes, lighter carrot</small>${["idea", "strike", "survive", "compute", "agent", "hundred", "privacy"].map((n) => `<span style="font-size:21.33px;line-height:0">${icon(n)}</span>`).join("")}</li>
    <li><small>In a line and on carrot</small><span class="line">${icon("check")}Survived review</span><span class="btn">Dig in${icon("arrow", { flat: true })}</span></li>
  </ul>
`)}

${sec("−06", "SPACE AND SURFACE", "Steps of four, <em>three corners</em>, two lifts", `
  <div class="cols2">
    <div><h3 class="lbl">SPACING, 4PX BASE</h3><ul class="space">${SPACE.map((s, i) => `<li><b>--sp-${i + 1}</b><i style="width:${s}px"></i>${s}px</li>`).join("")}</ul>
      <h3 class="lbl" style="margin-top:36px">LINE</h3><ul class="lines">
        <li>--hair, 1px<i style="border-top:1px solid var(--hair)"></i></li>
        <li>--hair-strong, 1px<i style="border-top:1px solid var(--hair-strong)"></i></li>
        <li>not dug yet, dashed<i style="border-top:1px dashed var(--hair-strong)"></i></li>
        <li>--rule on soil, 1px<i class="soilbox"><i style="border-top:1px solid var(--rule)"></i></i></li>
      </ul>
    </div>
    <div>
      <h3 class="lbl">RADIUS</h3><ul class="boxes">${[["--r-1", 8, "tags, inputs"], ["--r-2", 12, "buttons, cards"], ["--r-3", 20, "panels, the page"]].map(([n, r, u]) => `<li style="border-radius:${r}px">${n}<br>${r}px<br>${u}</li>`).join("")}</ul>
      <h3 class="lbl" style="margin-top:36px">SHADOW, PAPER ONLY</h3><ul class="boxes"><li style="border-radius:12px;border-color:var(--hair);box-shadow:var(--lift-1)">--lift-1<br>cards, menus</li><li style="border-radius:20px;border-color:var(--hair);box-shadow:var(--lift-2)">--lift-2<br>the question box</li></ul>
    </div>
  </div>
`)}

<section class="deep"><pre class="strata" aria-hidden="true">${strata(120, 240, .05, 1)}</pre><div class="in">
  <p class="lbl head">[ <b>−07</b> M ] <i>·</i> TEXTURE, MOTION AND SHARE</p>
  <h2>Soil is drawn in <em>monospace specks</em></h2>
  <p class="two"><b>Type carries the texture.</b> Specks sit only on soil, behind everything, in white at a low opacity. This whole band uses the standard .085.</p>
  <ul class="tex">${[[".06", "LOWEST"], [".085", "STANDARD"], [".12", "HIGHEST, SHARE IMAGE ONLY"]].map(([o, n]) => `<li><pre class="strata" style="opacity:${o}" aria-hidden="true">${strata(11, 70, .1, .8)}</pre><small>${o} · ${n}</small></li>`).join("")}</ul>
  <ul class="motion">
    <li><b>150 ms</b>Hover, focus, press</li>
    <li><b>350 ms</b>Things arriving: cards, rows, panels</li>
    <li><b>900 ms</b>The leap. Once per surviving idea</li>
    <li><b>.2, .8, .2, 1</b>The one easing curve</li>
  </ul>
  <div class="share">
    <img class="og" src="../public/og.png" width="1200" height="630" alt="The share image: Give your agent a research lab.">
    <div class="fav">${[16, 32, 64].map((s) => `<figure><img src="../public/icon.svg" width="${s}" height="${s}" alt="">${s}</figure>`).join("")}<figure><img class="apple" src="../public/apple-touch-icon.png" width="90" height="90" alt="">touch icon, 180</figure></div>
  </div>
  <p class="end on-soil" style="background:none">${brand()}<span>Give your agent a research lab.</span></p>
</div></section>
</body>
</html>
`;
writeFileSync(resolve(root, "scripts/brand-preview.html"), page);
console.log("wrote scripts/brand-preview.html");

// ---------- Pictures ----------
let chromium;
try { ({ chromium } = await import("playwright-core")); } catch { console.log("playwright-core is not installed, so og.png, apple-touch-icon.png and the preview picture were not rendered."); process.exit(0); }
const browser = await chromium.launch({ channel: "chrome" });
const open = async (width, height, source) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await (source.startsWith("<") ? p.setContent(source, { waitUntil: "networkidle" }) : p.goto(pathToFileURL(resolve(root, source)).href, { waitUntil: "networkidle" }));
  await p.evaluate(() => document.fonts.ready);
  return p;
};
const og = await open(1200, 630, "scripts/og.html");
await og.screenshot({ path: resolve(root, "public/og.png") });
console.log("wrote public/og.png");
// iOS rounds the corners itself, so the touch icon is the favicon on a full square of its own tile colour.
const svg = readFileSync(resolve(root, "public/icon.svg"), "utf8");
const tile = svg.match(/<rect[^>]*fill="(#[0-9a-f]{6})"/i)[1];
const apple = await open(180, 180, `<body style="margin:0;background:${tile}"><img width="180" height="180" style="display:block" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}"></body>`);
await apple.screenshot({ path: resolve(root, "public/apple-touch-icon.png") });
console.log("wrote public/apple-touch-icon.png");
const shot = arg("--shot");
if (shot) { const p = await open(1440, 900, "scripts/brand-preview.html"); await p.screenshot({ path: resolve(shot), fullPage: true }); console.log(`wrote ${resolve(shot)}`); }
await browser.close();
