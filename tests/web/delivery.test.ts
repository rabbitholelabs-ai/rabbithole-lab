import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { LIMITS } from "../../packages/contracts/src/limits.ts";
import { MCP_TOOLS } from "../../packages/contracts/src/mcp.ts";
import { exampleRoute, STUDY_EXAMPLES } from "../../src/example-route.ts";
import { COPY } from "../../src/home/copy.ts";
import { SCREEN_PARAMS } from "../../src/screens.ts";

// What a crawler, a link preview, a browser tab and an unknown address get: the head of index.html, the homepage the
// build draws into it, the static 404 page, the files in public/ and the host's settings. Nothing else checks them.
const SITE = "https://rabbitholelabs.dev";
const EXAMPLES = ["earworms", ...STUDY_EXAMPLES];
/** Labels the site never puts on a step (AGENTS.md, "Decisions that are settled"). */
const HEDGES = ["preview", "illustration", "illustrative", "simulated", "coming", "not run"];
/** The address the site had before its own domain, and the raw address of the API behind `/api`. */
const OLD_HOSTS = ["vercel.app", "supabase.co"];

const bytes = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const read = (path: string) => bytes(path).toString("utf8");
const decode = (text: string) => text.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const tags = (html: string, name: string) => html.match(new RegExp(`<${name}\\b[^>]*>`, "g")) ?? [];
const attr = (tag: string, name: string) => { const found = tag.match(new RegExp(`\\s${name}="([^"]*)"`)); return found ? decode(found[1]) : null; };
/** The content of the <meta> with this `name` or `property`. */
const meta = (html: string, key: string) => { const tag = tags(html, "meta").find((t) => attr(t, "name") === key || attr(t, "property") === key); return tag ? attr(tag, "content") : null; };
const links = (html: string, rel: string) => tags(html, "link").filter((t) => attr(t, "rel") === rel).map((t) => attr(t, "href"));
const title = (html: string) => decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "");
/** The words inside an element, without the tags that style them. A line break counts as a space. */
const inner = (html: string) => decode(html.replace(/<br\b[^>]*>/g, " ").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
/** Every anchor as [words, address]. */
const anchors = (html: string) => [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => [inner(m[2]), attr(`<a${m[1]}>`, "href")] as const);
/** Everything a person or a link preview reads: the text, and the attributes that are shown or spoken. */
function words(html: string) {
  const page = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style)\b[\s\S]*?<\/\1>/g, " ");
  const spoken = [...page.matchAll(/\s(?:content|alt|title|aria-label|placeholder)="([^"]*)"/g)].map((m) => m[1]);
  return decode([page.replace(/<[^>]+>/g, " "), ...spoken].join(" ")).replace(/\s+/g, " ");
}
/** The example a site address opens, or null when it opens none. */
const example = (address: string) => exampleRoute(new URL(address, SITE).search, false);

test("the title and the description in index.html are the ones in the copy", () => {
  const html = read("index.html");
  assert.equal(title(html), COPY.meta.title);
  for (const key of ["og:title", "twitter:title"]) assert.equal(meta(html, key), COPY.meta.title, key);
  for (const key of ["description", "og:description", "twitter:description"]) assert.equal(meta(html, key), COPY.meta.description, key);
  // The app still mounts where it did.
  assert.match(html, /<div id="root">/);
  assert.match(html, /<script type="module" src="\/src\/entry\.ts"><\/script>/);
});

test("the site has one canonical address and its share image lives there", () => {
  const html = read("index.html");
  assert.deepEqual(links(html, "canonical"), [`${SITE}/`]);
  assert.equal(meta(html, "og:url"), `${SITE}/`);
  for (const key of ["og:image", "twitter:image"]) assert.equal(meta(html, key), `${SITE}/og.png`, key);
  assert.equal(meta(html, "twitter:card"), "summary_large_image");

  // The size the head promises is the size of the file.
  const png = bytes("public/og.png");
  assert.equal(png.subarray(1, 4).toString("latin1"), "PNG");
  assert.deepEqual([meta(html, "og:image:width"), meta(html, "og:image:height")], [String(png.readUInt32BE(16)), String(png.readUInt32BE(20))]);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);

  const alt = meta(html, "og:image:alt");
  assert.ok(alt?.includes(COPY.meta.tagline), "the share image is described with the tagline");
  assert.equal(meta(html, "twitter:image:alt"), alt);
  // The picture itself is drawn from this file, with the same words.
  const drawn = inner(read("scripts/og.html").replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ""));
  assert.ok(drawn.includes(COPY.meta.tagline) && drawn.includes("rabbitholelabs.dev"), "scripts/og.html carries the tagline and the host");
});

test("nothing a visitor or a crawler is handed names the old hosts", () => {
  for (const path of ["index.html", "404.html", "scripts/og.html", "public/robots.txt", "public/sitemap.xml", "public/llms.txt"]) {
    const file = read(path);
    for (const host of OLD_HOSTS) assert.ok(!file.includes(host), `${path} names ${host}`);
  }
});

test("index.html and the 404 page carry no hedging label", () => {
  for (const path of ["index.html", "404.html"]) {
    const said = words(read(path));
    for (const label of HEDGES) assert.doesNotMatch(said, new RegExp(`\\b${label}\\b`, "i"), `${path} says "${label}"`);
  }
});

test("the build draws the homepage into index.html with its headline, lead and replay", () => {
  const config = read("vite.config.ts");
  assert.match(config, /plugins: \[react\(\), staticFrame\(\)\]/);
  // The drawing is the homepage's own components at rest, and the build stops if one of the three is missing from it.
  assert.match(read("src/static.tsx"), /renderToStaticMarkup\(<Home typed=\{\{ text: "", note: "" \}\} labs=\{null\}/);
  const drawn: [string, string][] = [['id="hero-title"', "src/home/Hero.tsx"], ['class="lead"', "src/home/Hero.tsx"], ['id="replay"', "src/home/Stage.tsx"]];
  for (const [mark, source] of drawn) {
    assert.ok(config.includes(`'${mark}'`), `the build checks the drawing for ${mark}`);
    assert.ok(read(source).includes(mark.replace("class=", "className=")), `${source} draws ${mark}`);
  }
  // The live page takes the drawing's place whole, and says so once it has.
  const main = read("src/main.tsx");
  assert.match(main, /createRoot\(ROOT\)\.render\(/);
  assert.ok(main.includes('ROOT.hasAttribute("data-static")') && main.includes('ROOT.removeAttribute("data-static")'), "src/main.tsx hands the drawing over");
});

test("the drawn homepage works before the script arrives: the goal box opens the guided start and the fonts load", () => {
  const ask = read("src/home/Ask.tsx");
  assert.match(ask, /<form className="ask-card" action="\/" onSubmit=\{submit\}>/);
  assert.match(ask, /\sname="start"\s/);
  assert.ok(SCREEN_PARAMS.some((name) => name === "start"), "the guided start is a screen of its own");

  const html = read("index.html");
  const fonts = links(html, "stylesheet").filter((href) => href?.startsWith("https://fonts.googleapis.com/"));
  assert.equal(fonts.length, 2, "one link for a browser that runs the script and one for a browser that does not");
  assert.equal(fonts[0], fonts[1]);
  assert.match(html, /<noscript><link href="https:\/\/fonts\.googleapis\.com\/[^"]+" rel="stylesheet"><\/noscript>/);
});

test("the drawing is never shown for an address that opens another screen", () => {
  // Every query name a screen is chosen by, read where the choice is made.
  const named = (source: string, pattern: RegExp) => [...source.matchAll(pattern)].map((found) => found[1]);
  const routed = new Set([
    ...named(read("src/example-route.ts"), /\bparams\.(?:has|get|getAll)\("([a-z]+)"\)/g),
    ...named(read("src/main.tsx"), /\bparam\("([a-z]+)"\)/g),
  ]);
  assert.deepEqual([...routed].sort(), [...SCREEN_PARAMS].sort());
  // The entry asks for a screen's own code by the same names.
  const entry = read("src/entry.ts");
  const asked = named(entry.slice(entry.indexOf("new URLSearchParams")), /"([a-z]+)"/g);
  assert.deepEqual([...asked].sort(), SCREEN_PARAMS.filter((name) => name !== "example").sort());

  // The build marks those addresses before anything is painted, from the same list, and the stylesheet hides the drawing for them.
  const config = read("vite.config.ts");
  assert.match(config, /import \{ SCREEN_PARAMS \} from "\.\/src\/screens\.ts";/);
  assert.ok(config.includes("JSON.stringify(SCREEN_PARAMS)"), "vite.config.ts marks the screens in src/screens.ts");
  assert.match(read("src/style.css"), /html\[data-screen\] #root\[data-static\] \{ display:none; \}/);
});

test("the app's CSS ships in one stylesheet, and the 404 page keeps its own", () => {
  const sheets = (dir: string): string[] => readdirSync(new URL(`../../${dir}/`, import.meta.url), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? sheets(`${dir}/${entry.name}`) : entry.name.endsWith(".css") ? [`${dir}/${entry.name}`] : []);
  const all = sheets("src");
  assert.ok(all.length > 10 && all.includes("src/notfound.css") && all.includes("src/style.css"));

  // One group of the build takes every stylesheet of the app; a second stylesheet would arrive after the first frame
  // and put its rules after the homepage's, whatever the order in the source.
  const config = read("vite.config.ts");
  const group = config.match(/\{ name: "style", priority: 1, test: \/(.+)\/ \},\n/);
  assert.ok(group, "vite.config.ts groups the app's CSS under the name `style`");
  const takes = new RegExp(group[1]);
  // Wherever the repository is checked out, a folder named `src` above it included.
  for (const home of ["/work/rabbithole-lab", "/home/dev/src/rabbithole-lab", "C:\\src\\rabbithole-lab"]) {
    const at = (file: string) => (home.includes("\\") ? `${home}\\${file.replaceAll("/", "\\")}` : `${home}/${file}`);
    for (const file of all) assert.equal(takes.test(at(file)), file !== "src/notfound.css", `${at(file)} is in the wrong stylesheet`);
  }
  assert.ok(config.includes("output: { codeSplitting: { groups } }"));
  assert.doesNotMatch(config, /cssCodeSplit/);
  // The 404 page copies the tokens into its own stylesheet instead of linking the app's.
  assert.match(read("src/notfound.css"), /^@import "\.\/style\.css";$/m);
});

test("an unknown address gets a designed page that works without JavaScript", () => {
  const html = read("404.html");
  assert.equal(title(html), "Page not found | Rabbithole");
  assert.equal(meta(html, "robots"), "noindex");
  assert.doesNotMatch(html, /<script\b/i);
  assert.doesNotMatch(html, /\son[a-z]+="/i, "no inline handlers either");
  assert.equal(inner(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? ""), "This page does not exist.");

  const ways = new Map(anchors(html));
  assert.equal(ways.get("Rabbithole"), "/");
  assert.equal(ways.get("Back to the homepage"), "/");
  assert.equal(ways.get("Open the encrypted-math report"), "/?example=encrypted-math");
  // Every way out is on this site, and a report it offers is one the site can open.
  for (const [name, href] of ways) {
    assert.ok(href?.startsWith("/") && !href.startsWith("//"), `"${name}" leaves the site`);
    if (href.includes("example=")) assert.ok(STUDY_EXAMPLES.some((slug) => slug === example(href)), `"${name}" opens no report`);
  }

  // Vite builds it as a second page, with its own small stylesheet, and the host serves it for an address that matches nothing.
  assert.deepEqual(links(html, "stylesheet").filter((href) => href?.startsWith("/")), ["/src/notfound.css"]);
  const config = read("vite.config.ts");
  for (const page of ["index.html", "404.html"]) assert.ok(config.includes(`page("${page}")`), `vite.config.ts builds ${page}`);
});

test("robots.txt lets every crawler in and points at the sitemap", () => {
  const lines = read("public/robots.txt").split("\n").map((line) => line.trim()).filter(Boolean);
  assert.deepEqual(lines, ["User-agent: *", "Allow: /", `Sitemap: ${SITE}/sitemap.xml`]);
});

test("the sitemap lists the homepage and every public report", () => {
  const xml = read("public/sitemap.xml");
  assert.doesNotMatch(xml, /&(?!amp;|lt;|gt;|quot;|apos;)/, "a bare & is not XML");
  const listed = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => decode(m[1]));
  assert.deepEqual(listed, [`${SITE}/`, ...["encrypted-math", "scent-trails", "earworms"].map((name) => `${SITE}/?example=${name}`)]);
  // In step with the routes: every report the site can open is listed, and nothing listed is unknown to it.
  assert.deepEqual(listed.map(example).filter(Boolean).sort(), [...EXAMPLES].sort());
});

test("llms.txt tells an agent what Rabbithole is and where to call it", () => {
  const llms = read("public/llms.txt");
  assert.match(llms, /^# Rabbithole\n/);
  assert.ok(llms.includes(`> ${COPY.meta.tagline} ${COPY.meta.description}`), "it opens with the tagline and the description");
  for (const address of [`${SITE}/api`, `${SITE}/api/openapi.json`, `${SITE}/api/mcp`]) assert.ok(llms.includes(address), address);

  // The tools are the ones the contract defines: none missing, none made up.
  assert.deepEqual([...new Set(llms.match(/rabbithole_[a-z_]+/g))].sort(), MCP_TOOLS.map((tool) => tool.name).sort());
  // The limits are the contract's.
  const { max_cost_usd: cost, max_duration_seconds: time, max_cycles: cycles, max_searches: searches } = LIMITS;
  const range = (limit: { min: string | number; default: string | number; max: string | number }, unit: string) => `${limit.min} to ${limit.max} ${unit} (default ${limit.default})`;
  assert.ok(llms.includes(`${range(cost, "USD")}, ${range(time, "seconds")}, ${range(cycles, "cycles")} and ${range(searches, "searches")}`), "the limits differ from packages/contracts");

  // Every report it links is one the site can open, and every public report is linked.
  const reports = [...llms.matchAll(/\]\((https:\/\/rabbitholelabs\.dev\/\?[^)]*)\)/g)].map((m) => example(m[1]));
  assert.deepEqual([...reports].sort(), [...EXAMPLES].sort());

  // The repository is public: no key, no person.
  assert.doesNotMatch(llms, /rh_live_/);
  assert.doesNotMatch(llms, /[\w.+-]+@[\w-]+\.\w+|github\.com/i);
  assert.doesNotMatch(llms, /Rabbit Hole|RabbitHole/);
});

test("the favicon is the app icon at the two sizes a browser tab asks for", () => {
  const ico = bytes("public/favicon.ico");
  assert.deepEqual([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)], [0, 1, 2], "an .ico that holds two pictures");
  for (const [index, size] of [32, 16].entries()) {
    const entry = 6 + 16 * index;
    assert.deepEqual([ico[entry], ico[entry + 1]], [size, size]);
    const at = ico.readUInt32LE(entry + 12);
    assert.equal(ico.subarray(at + 1, at + 4).toString("latin1"), "PNG");
  }
  for (const path of ["index.html", "404.html"]) assert.ok(links(read(path), "icon").includes("/favicon.ico"), `${path} links the favicon`);
});

test("the host sends the security headers, proxies the API and leaves unknown addresses to the 404 page", () => {
  const vercel = JSON.parse(read("vercel.json")) as {
    rewrites: { source: string; destination: string }[];
    headers: { source: string; headers: { key: string; value: string }[] }[];
  };
  const sent = (source: string) => new Map(vercel.headers.filter((rule) => rule.source === source).flatMap((rule) => rule.headers.map((h) => [h.key, h.value] as const)));

  const everywhere = sent("/(.*)");
  assert.equal(everywhere.get("X-Content-Type-Options"), "nosniff");
  assert.equal(everywhere.get("Referrer-Policy"), "strict-origin-when-cross-origin");
  assert.equal(everywhere.get("X-Frame-Options"), "DENY");
  assert.equal(everywhere.get("Permissions-Policy"), "camera=(), microphone=(), geolocation=()");
  assert.match(sent("/assets/(.*)").get("Cache-Control") ?? "", /max-age=31536000, immutable/);

  const api = vercel.rewrites.filter((rule) => rule.source === "/api/:path*");
  assert.equal(api.length, 1);
  assert.match(api[0].destination, /\/research-api\/:path\*$/);
  // A rewrite that catches every address would answer 200 with the app where the 404 page belongs.
  for (const rule of vercel.rewrites) assert.doesNotMatch(rule.source, /^\/(\(\.\*\)|:\w+\*|:\w+\(\.\*\))$/, `${rule.source} catches every address`);
});
