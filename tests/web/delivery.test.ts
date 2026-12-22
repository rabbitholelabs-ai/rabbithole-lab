import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { HOME } from "../../apps/web/src/content/copy.home.ts";
import { parse, REPORT_SLUGS } from "../../apps/web/src/route.ts";
import { REPORTS } from "../../apps/web/src/content/copy.docs.ts";

// What a crawler, a link preview, a browser tab and an unknown address get: the head of index.html, the homepage the
// build draws into it, the static 404 page, the files in public/ and the host's settings.
const SITE = "https://rabbitholelabs.dev";
const WEB = "apps/web";
/** Labels the site never puts on anything it shows (AGENTS.md). */
const HEDGES = ["preview", "illustration", "illustrative", "simulated", "coming", "not run"];

const url = (path: string) => new URL(`../../${path}`, import.meta.url);
const read = (path: string) => readFileSync(url(path), "utf8");
const decode = (text: string) => text.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const tags = (html: string, name: string) => html.match(new RegExp(`<${name}\\b[^>]*>`, "g")) ?? [];
const attr = (tag: string, name: string) => { const found = tag.match(new RegExp(`\\s${name}="([^"]*)"`, "i")); return found ? decode(found[1]) : null; };
/** The content of the <meta> with this `name` or `property`. */
const meta = (html: string, key: string) => { const tag = tags(html, "meta").find((t) => attr(t, "name") === key || attr(t, "property") === key); return tag ? attr(tag, "content") : null; };
const title = (html: string) => decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "");
/** Everything a person or a link preview reads: the text, and the attributes that are shown or spoken. */
function words(html: string) {
  const page = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style)\b[\s\S]*?<\/\1>/g, " ");
  const spoken = [...page.matchAll(/\s(?:content|alt|title|aria-label|placeholder)="([^"]*)"/g)].map((m) => m[1]);
  return decode([page.replace(/<[^>]+>/g, " "), ...spoken].join(" ")).replace(/\s+/g, " ");
}

test("the title and the descriptions in index.html are the homepage's own", () => {
  const html = read(`${WEB}/index.html`);
  assert.equal(title(html), HOME.meta.title);
  for (const key of ["og:title", "twitter:title"]) assert.equal(meta(html, key), HOME.meta.title, key);
  for (const key of ["description", "og:description", "twitter:description"]) assert.equal(meta(html, key), HOME.meta.description, key);
  assert.equal(meta(html, "theme-color"), "#111111");
  assert.match(html, /<div id="root"><\/div>/);
});

test("index.html and the 404 page carry no hedging label", () => {
  for (const path of [`${WEB}/index.html`, `${WEB}/404.html`]) {
    const said = words(read(path));
    for (const label of HEDGES) assert.doesNotMatch(said, new RegExp(`\\b${label}\\b`, "i"), `${path} says "${label}"`);
  }
});

/** The built page: apps/web/dist/index.html, or another build's when DIST_INDEX names one. */
const BUILT = process.env.DIST_INDEX ? new URL(`file://${process.env.DIST_INDEX}`) : url(`${WEB}/dist/index.html`);

test("the built homepage stands before its script: headline, lead, the lab and a goal box that works", { skip: !existsSync(BUILT) && "no build in apps/web/dist" }, () => {
  const html = readFileSync(BUILT, "utf8");
  const drawn = html.match(/<div id="root" data-static>([\s\S]*?)<\/div><script>/)?.[1] ?? "";
  assert.ok(drawn, "the build draws the homepage into the root");
  for (const mark of ['id="hero-title"', 'class="lead"', 'id="lab"']) assert.ok(drawn.includes(mark), `the drawing holds ${mark}`);

  // Without script the goal box is a plain GET form to the guided start, and the browser keeps a goal under three
  // characters from starting a dig.
  const form = tags(drawn, "form").find((tag) => attr(tag, "action") === "/start");
  assert.ok(form, 'a <form action="/start">');
  assert.equal(attr(form, "method"), "get");
  const box = tags(drawn, "input").find((tag) => attr(tag, "name") === "goal");
  assert.ok(box, 'an <input name="goal">');
  assert.equal(attr(box, "minlength"), "3");
  assert.ok(/\srequired(?:=""|\s|>|\/)/.test(box), "the goal is required");
  // Spaces alone do not count: the browser asks for three characters that are not spaces, as the live page does.
  const pattern = attr(box, "pattern");
  assert.ok(pattern, "the goal box has a pattern");
  const whole = new RegExp(`^(?:${pattern})$`, "v");
  for (const goal of ["   ", " a b ", ""]) assert.ok(!whole.test(goal), `"${goal}" is refused`);
  for (const goal of ["abc", "  a b c  ", "Find a way"]) assert.ok(whole.test(goal), `"${goal}" is accepted`);
  // The box shows no label and no example: it is named for screen readers, and a drawn caret (CSS only) stands in it.
  assert.equal(attr(box, "aria-label"), HOME.ask.label);
  assert.ok(!decode(drawn.replace(/<[^>]+>/g, " ")).includes(HOME.ask.label), "the box's name is not shown as text");
  assert.equal((attr(box, "placeholder") ?? "").trim(), "", "no placeholder text");
  assert.ok(/class="ask-caret" aria-hidden="true"/.test(drawn), "the drawn caret, hidden from screen readers");
  // Under the box, a plain anchor down to the agents section, which carries its id in the drawing too.
  const down = tags(drawn, "a").find((tag) => attr(tag, "class") === "ask-agents");
  assert.equal(down && attr(down, "href"), "#your-agent");
  assert.ok(drawn.includes('id="your-agent"'), "the agents section is drawn with its id");

  // Exactly one stylesheet of the app's own, ahead of the drawing.
  const sheets = tags(html, "link").filter((tag) => attr(tag, "rel") === "stylesheet" && attr(tag, "href")?.startsWith("/assets/"));
  assert.equal(sheets.length, 1, "one app stylesheet");
  for (const label of HEDGES) assert.doesNotMatch(words(drawn), new RegExp(`\\b${label}\\b`, "i"), `the drawn homepage says "${label}"`);
});

test("the 404 page, robots.txt and the sitemap are there", () => {
  for (const path of [`${WEB}/404.html`, `${WEB}/public/robots.txt`, `${WEB}/public/sitemap.xml`]) assert.ok(existsSync(url(path)), path);
  const lines = read(`${WEB}/public/robots.txt`).split("\n").map((line) => line.trim()).filter(Boolean);
  assert.deepEqual(lines, ["User-agent: *", "Allow: /", `Sitemap: ${SITE}/sitemap.xml`]);
});

test("the sitemap lists the homepage, the investigation, the Technical Library and its listed posts, the connect page, About and Talk to us, at their own addresses", () => {
  const xml = read(`${WEB}/public/sitemap.xml`);
  assert.doesNotMatch(xml, /&(?!amp;|lt;|gt;|quot;|apos;)/, "a bare & is not XML");
  const listed = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => decode(m[1]));
  const want = ["/", "/investigation", "/library", ...REPORTS.order.map((slug) => `/library/${slug}`), "/connect", "/about", "/talk"];
  assert.deepEqual(listed, want.map((path) => `${SITE}${path}`));
  // Each one is an address the app opens, not its not-found screen.
  for (const address of listed) assert.notEqual(parse(new URL(address).pathname, "").name, "notfound", address);
});

test("the host keeps the four security headers", () => {
  const vercel = JSON.parse(read("vercel.json")) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
  const everywhere = new Map(vercel.headers.filter((rule) => rule.source === "/(.*)").flatMap((rule) => rule.headers.map((h) => [h.key, h.value] as const)));
  assert.equal(everywhere.get("X-Content-Type-Options"), "nosniff");
  assert.equal(everywhere.get("Referrer-Policy"), "strict-origin-when-cross-origin");
  assert.equal(everywhere.get("X-Frame-Options"), "DENY");
  assert.equal(everywhere.get("Permissions-Policy"), "camera=(), microphone=(), geolocation=()");
});

test("a link preview names the homepage and the share image at the site's own address", () => {
  const html = read(`${WEB}/index.html`);
  const canonical = tags(html, "link").find((tag) => attr(tag, "rel") === "canonical");
  assert.equal(canonical && attr(canonical, "href"), `${SITE}/`);
  assert.equal(meta(html, "og:url"), `${SITE}/`);
  for (const key of ["og:image", "twitter:image"]) assert.equal(meta(html, key), `${SITE}/og.png`, key);
  assert.equal(meta(html, "twitter:card"), "summary_large_image");
});

test("the host proxies the API once, caches built files for good and drops a trailing slash", () => {
  const vercel = JSON.parse(read("vercel.json")) as {
    trailingSlash?: boolean;
    rewrites: { source: string; destination: string }[];
    headers: { source: string; headers: { key: string; value: string }[] }[];
  };
  const api = vercel.rewrites.filter((rule) => rule.source === "/api/:path*");
  assert.equal(api.length, 1, "one /api rewrite");
  assert.ok(api[0].destination.endsWith("/research-api/:path*"), api[0].destination);
  const assets = vercel.headers.filter((rule) => rule.source === "/assets/(.*)").flatMap((rule) => rule.headers);
  assert.deepEqual(assets, [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }]);
  // route.ts forgives one trailing slash, but the host's rewrites are exact: it redirects `/connect/` to `/connect`.
  assert.equal(vercel.trailingSlash, false);
});
