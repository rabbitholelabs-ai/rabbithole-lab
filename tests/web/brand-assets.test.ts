import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { REPORT_SLUGS } from "../../apps/web/src/route.ts";
import { REPORTS } from "../../apps/web/src/content/copy.docs.ts";

// The share image, the icons, the static 404 page and the files that hand out the site's addresses. The share image's
// source (scripts/og.html) stands alone, so it writes its colours out: they must stay the tokens' own.
const WEB = "apps/web";
const url = (path: string) => new URL(`../../${path}`, import.meta.url);
const read = (path: string) => readFileSync(url(path), "utf8");
const bytes = (path: string) => readFileSync(url(path));
const decode = (text: string) => text.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const tags = (html: string, name: string) => html.match(new RegExp(`<${name}\\b[^>]*>`, "g")) ?? [];
const attr = (tag: string, name: string) => { const found = tag.match(new RegExp(`\\s${name}="([^"]*)"`, "i")); return found ? decode(found[1]) : null; };
const meta = (html: string, key: string) => { const tag = tags(html, "meta").find((t) => attr(t, "name") === key || attr(t, "property") === key); return tag ? attr(tag, "content") : null; };
/** The custom properties a stylesheet declares, by name. */
const declared = (css: string) => new Map([...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim().toLowerCase()]));
const TOKENS = declared(read(`${WEB}/src/styles/tokens.css`));
/** The first family a token names: `"Lora", Georgia, serif` gives `Lora`. */
const firstFamily = (token: string) => TOKENS.get(token)?.split(",")[0].replace(/["']/g, "").trim().toLowerCase();
/** The width and height a PNG's header gives. */
function pngSize(png: Buffer) {
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "a PNG signature");
  assert.equal(png.subarray(12, 16).toString("ascii"), "IHDR");
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

test("the share image's source uses the tokens' own colours and faces", () => {
  const html = read("scripts/og.html");
  const style = html.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? "";
  const own = declared(style);
  assert.ok(own.size >= 4, "og.html declares its colours as custom properties");
  for (const [name, value] of own) assert.equal(value, TOKENS.get(name), `${name} in og.html is ${TOKENS.get(name)}, as in tokens.css`);
  // Every colour on the page is one of those declarations: none is written straight into a rule or the drawing.
  const hexes = (html.replace(/<!--[\s\S]*?-->/g, "").match(/#[0-9a-f]{3,8}\b/gi) ?? []).map((hex) => hex.toLowerCase());
  assert.deepEqual(hexes.filter((hex) => ![...own.values()].includes(hex)), [], "no colour outside the declarations");
  assert.doesNotMatch(html, /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i, "no colour written as numbers, outside the declarations either");
  assert.ok(own.has("--bg") && own.has("--accent"), "the page and the accent");
  // The two faces are the site's serif and sans.
  const families = [...style.matchAll(/font-family\s*:\s*([^;]+);/g)].map((m) => m[1].split(",")[0].replace(/["']/g, "").trim().toLowerCase());
  assert.deepEqual([...new Set(families)].sort(), [firstFamily("--font-sans"), firstFamily("--font-serif")].sort());
  assert.match(html, /fonts\.googleapis\.com\/css2\?family=Inter:wght@400&family=Lora:wght@400/);
  // It is the end card: the wordmark and the line beneath it, at the film's size.
  assert.match(html, />Rabbithole<\/text>/);
  assert.match(html, />Accelerating scientific discovery\.<\/text>/);
});

test("the share image is 1200 by 630, as the head of index.html says, and described as it is", () => {
  const html = read(`${WEB}/index.html`);
  const { width, height } = pngSize(bytes(`${WEB}/public/og.png`));
  assert.deepEqual([width, height], [1200, 630]);
  assert.equal(meta(html, "og:image:width"), String(width));
  assert.equal(meta(html, "og:image:height"), String(height));
  assert.equal(meta(html, "og:image:type"), "image/png");
  const alt = meta(html, "og:image:alt");
  assert.equal(meta(html, "twitter:image:alt"), alt);
  assert.ok(alt?.startsWith("Rabbithole. Accelerating scientific discovery."), "the alt text reads the card's own words first");
  assert.doesNotMatch(alt ?? "", /rabbit leaps|soil/i, "the alt text describes the new image");
});

test("the icon is the Orbit mark on the page colour, and the rendered icons are their sizes", () => {
  const svg = read(`${WEB}/public/icon.svg`);
  const square = tags(svg, "rect")[0], arcs = tags(svg, "path"), dot = tags(svg, "circle")[0];
  assert.ok(square && dot, "a square and a centre dot");
  assert.equal(attr(square, "fill")?.toLowerCase(), TOKENS.get("--bg"));
  const side = Number(attr(square, "width"));
  assert.equal(Number(attr(square, "height")), side);
  // Only the page colour, the text colour and the accent appear in the icon.
  const used = new Set((svg.match(/#[0-9a-f]{6}/gi) ?? []).map((hex) => hex.toLowerCase()));
  assert.deepEqual([...used].sort(), [TOKENS.get("--bg"), TOKENS.get("--accent"), TOKENS.get("--text")].sort());

  // Two arcs drawn in the text colour around one accent dot at the centre: the owner's Orbit mark.
  assert.equal(arcs.length, 2, "two arcs");
  const group = /<g ([^>]*)>/.exec(svg)?.[0] ?? "";
  assert.equal(attr(group, "stroke")?.toLowerCase(), TOKENS.get("--text"));
  assert.equal(attr(group, "fill"), "none");
  assert.equal(attr(dot, "fill")?.toLowerCase(), TOKENS.get("--accent"));
  assert.equal(Number(attr(dot, "cx")), side / 2);
  assert.equal(Number(attr(dot, "cy")), side / 2);
  // The second arc is the first turned half way round the centre, so the mark has no up or down.
  const nums = (d: string) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const [a, b] = arcs.map((arc) => nums(attr(arc, "d") ?? ""));
  assert.deepEqual([a[0], a[1]], [side - b[0], side - b[1]], "the arcs start opposite each other");
  assert.ok(!/\swidth=|\sheight=/.test(svg.slice(0, svg.indexOf(">"))), "the root has no fixed size: the generator sets it");

  assert.deepEqual(pngSize(bytes(`${WEB}/public/apple-touch-icon.png`)), { width: 180, height: 180 });

  // favicon.ico: an ICO header, one directory entry for a 32 by 32 image, and that image as a PNG.
  const ico = bytes(`${WEB}/public/favicon.ico`);
  assert.deepEqual([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)], [0, 1, 1], "an icon file with one image");
  assert.deepEqual([ico.readUInt8(6), ico.readUInt8(7)], [32, 32]);
  const size = ico.readUInt32LE(14), offset = ico.readUInt32LE(18);
  assert.equal(offset, 22);
  assert.equal(offset + size, ico.length, "the image runs to the end of the file");
  assert.deepEqual(pngSize(ico.subarray(offset)), { width: 32, height: 32 });

  // Both pages point at all three, each address carrying the icon's version. Browsers keep a site's icon in a cache of
  // their own that ignores the server's headers, so a visitor who saw an earlier icon keeps it until the address
  // changes: change ICON_VERSION (here and in both pages) whenever the icon's artwork changes.
  const ICON_VERSION = "orbit";
  for (const page of [`${WEB}/index.html`, `${WEB}/404.html`]) {
    const links = tags(read(page), "link");
    const icon = (rel: string, href: string) => links.some((tag) => attr(tag, "rel") === rel && attr(tag, "href") === `${href}?v=${ICON_VERSION}`);
    assert.ok(icon("icon", "/favicon.ico"), `${page}: favicon.ico`);
    assert.ok(icon("icon", "/icon.svg"), `${page}: icon.svg`);
    assert.ok(icon("apple-touch-icon", "/apple-touch-icon.png"), `${page}: apple-touch-icon.png`);
  }
});

test("the 404 page runs no script and says what the app's not-found screen says", () => {
  const html = read(`${WEB}/404.html`);
  const app = read(`${WEB}/src/ui/NotFound.tsx`);
  assert.doesNotMatch(html, /<script\b/i);
  assert.equal(decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? ""), "Page not found | Rabbithole");
  assert.equal(meta(html, "robots"), "noindex");

  const text = (tag: string) => decode(html.match(new RegExp(`<${tag}\\b[^>]*>([^<]*)</${tag}>`))?.[1] ?? "").trim();
  // The app's title names the missing thing; for an address it is "page".
  assert.match(app, /This \{what\} does not exist\./);
  assert.equal(text("h1"), "This page does not exist.");
  const lead = text("p");
  assert.ok(lead && app.includes(`>${lead}<`), `the lead is the app's: "${lead}"`);

  const links = [...html.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map((m) => [m[1], decode(m[2]).trim()]);
  assert.deepEqual(links, [["/", "Rabbithole"], ["/about", "About"], ["/library", "Technical Library"], ["/talk", "Talk to us"], ["/sign-in", "Request lab access"], ["/", "Back to the homepage"], ["/library/encrypted-math", "Open the encrypted-math report"]]);
  // The bar's three links and its button are the app's bar's (ui/TopBar.tsx); the rest are the not-found screen's own.
  const bar = read(`${WEB}/src/ui/TopBar.tsx`);
  for (const [href, words] of links.slice(1, 5)) assert.match(bar, new RegExp(`href="${href}"[^>]*>${words}<`), `the app's bar has "${words}" too`);
  assert.doesNotMatch(html, />Connect</, "no bare \"Connect\": it is \"Connect your agent\" wherever it is named");
  for (const [href, words] of links.slice(5)) assert.ok(app.includes(`href="${href}">${words}<`), `the app's screen has "${words}" too`);
});

test("the 404 page's stylesheet is drawn from the tokens, in the site's look", () => {
  const css = read(`${WEB}/src/styles/notfound.css`).replace(/\/\*[\s\S]*?\*\//g, "");
  assert.match(css, /@import "\.\/tokens\.css";/);
  assert.ok(read(`${WEB}/404.html`).includes('href="/src/styles/notfound.css"'), "404.html links it");
  const widths = [...css.matchAll(/@media[^{]*\((?:min|max)-width:\s*(\d+)px\)/g)].map((m) => Number(m[1]));
  assert.ok(widths.length > 0);
  for (const width of widths) assert.ok([640, 1024].includes(width), `breakpoint ${width}px`);
  assert.doesNotMatch(css, /font-weight:\s*(?:[6-9]00|bold)/, "no bold");
  assert.doesNotMatch(css, /text-transform:\s*uppercase/, "no uppercase labels");
  assert.doesNotMatch(css, /gradient\(/, "no gradients");
  assert.doesNotMatch(css, /box-shadow/, "no shadows");
  assert.doesNotMatch(css, /var\(--accent\)/, "no orange: the page has no primary");
  // Every variable it reads is a token.
  for (const [, name] of css.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(TOKENS.has(name), `${name} is a token`);
});

test("the files that hand out addresses use the new ones", () => {
  for (const path of [`${WEB}/public/llms.txt`, "README.md"]) {
    const text = read(path);
    assert.doesNotMatch(text, /\?example=/, `${path} has no /?example= address`);
  }
  const llms = read(`${WEB}/public/llms.txt`);
  // llms.txt links the posts the library lists, at their /library addresses, and none it does not; and no moved address.
  for (const slug of REPORT_SLUGS) assert.equal(llms.includes(`https://rabbitholelabs.dev/library/${slug}`), (REPORTS.order as readonly string[]).includes(slug), `llms.txt and /library/${slug}`);
  for (const path of [`${WEB}/public/llms.txt`, `${WEB}/public/sitemap.xml`, `${WEB}/404.html`, "README.md"]) {
    assert.doesNotMatch(read(path), /rabbitholelabs\.dev\/reports|href="\/reports/, `${path} names no /reports address`);
  }
  for (const path of [`${WEB}/index.html`, `${WEB}/404.html`, "scripts/og.html", `${WEB}/public/robots.txt`, `${WEB}/public/sitemap.xml`, `${WEB}/public/llms.txt`]) {
    assert.doesNotMatch(read(path), /vercel\.app|supabase\.co/, `${path} names no old host`);
  }
});
