import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import react from "@vitejs/plugin-react";
import { build, defineConfig, loadEnv, type Plugin } from "vite";
import { STUDY_EXAMPLES } from "./src/example-route.ts";
import { SCREEN_PARAMS } from "./src/screens.ts";

const page = (name: string) => fileURLToPath(new URL(name, import.meta.url));

/** Draws the homepage into index.html, so the first frame is on screen before any script runs and stands without one.
    The page is drawn by the components themselves (src/static.tsx), built for Node and run once in its own process.
    The live page then takes its place (src/main.tsx). The other screens share this file: a line of script in the head
    marks them, so the drawing is never shown for them (src/style.css), and a second line takes it out of the document. */
function staticFrame(): Plugin {
  let root = "", mode = "", base = "/";
  return {
    name: "rabbithole:static-frame",
    apply: "build",
    configResolved(config) { root = config.root; mode = config.mode; base = config.base; },
    transformIndexHtml: {
      order: "post",
      async handler(html, { filename, bundle }) {
        if (!bundle || !filename.replaceAll("\\", "/").endsWith("/index.html")) return;
        const cache = join(root, "node_modules/.cache/static-frame"), drawn = join(cache, "frame.html");
        await build({
          configFile: false, root, mode, logLevel: "warn", publicDir: false, plugins: [react()],
          build: { ssr: "src/static.tsx", outDir: cache, emptyOutDir: true, minify: false, rolldownOptions: { output: { entryFileNames: "static.mjs" } } },
        });
        const draw = `import { writeFileSync } from "node:fs";
const { frame } = await import(${JSON.stringify(pathToFileURL(join(cache, "static.mjs")).href)});
writeFileSync(${JSON.stringify(drawn)}, frame());
process.exit(0);`;
        execFileSync(process.execPath, ["--input-type=module", "--eval", draw], { cwd: root, timeout: 60_000, stdio: ["ignore", "ignore", "inherit"] });
        const frame = readFileSync(drawn, "utf8");
        for (const mark of ['id="hero-title"', 'class="lead"', 'id="replay"']) if (!frame.includes(mark)) throw new Error(`The first frame was drawn without ${mark}.`);
        for (const [, file] of frame.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)) if (!bundle[file]) throw new Error(`The first frame names ${file}, which this build does not hold.`);

        // The stylesheet and the scripts of the live homepage, in the order its own loader asks for them.
        const main = Object.values(bundle).find((file) => file.type === "chunk" && file.facadeModuleId?.replaceAll("\\", "/").endsWith("/src/main.tsx"));
        if (!main) throw new Error("The homepage's script was not found in this build.");
        const sheets: string[] = [], scripts: string[] = [], seen = new Set<string>();
        const walk = (name: string) => {
          const file = bundle[name];
          if (seen.has(name) || !file || file.type !== "chunk") return;
          seen.add(name);
          if (!file.isEntry) scripts.push(base + name);
          file.imports.forEach(walk);
          for (const sheet of file.viteMetadata?.importedCss ?? []) if (!sheets.includes(base + sheet)) sheets.push(base + sheet);
        };
        walk(main.fileName);
        if (!sheets.length) throw new Error("The homepage's stylesheet was not found in this build.");
        // Every other screen's scripts too, so none waits for the one before it to arrive and run (src/entry.ts): a recorded
        // study's report, the earworm sample, the page for an unknown sample, the run report, and the request card, the guided
        // start and the lab (src/inside.ts).
        const holding = (path: string) => Object.values(bundle).find((file) => file.type === "chunk" && file.moduleIds.some((id) => id.replaceAll("\\", "/").endsWith(path)));
        const chain = (...paths: string[]) => {
          const list: string[] = [], met = new Set<string>();
          const follow = (name: string) => {
            const file = bundle[name];
            if (met.has(name) || !file || file.type !== "chunk") return;
            met.add(name);
            if (!file.isEntry) list.push(base + name);
            file.imports.forEach(follow);
          };
          for (const path of paths) {
            const file = holding(path);
            if (!file) throw new Error(`${path} was not found in this build.`);
            follow(file.fileName);
          }
          return list;
        };
        const and = (a: string[], b: string[]) => [...new Set([...a, ...b])];
        const unknown = chain("/src/PublicExample.tsx"), report = chain("/src/PublicExample.tsx", "/src/home/StudyReport.tsx", "/src/home/study.ts");
        const sample = chain("/src/PublicExample.tsx", "/src/RunPage.tsx", "/src/fixtures.ts");
        const run = and(scripts, chain("/src/RunPage.tsx")), inside = and(scripts, chain("/src/inside.ts"));

        const empty = '<div id="root"></div>';
        if (html.split(empty).length !== 2 || !html.includes("</head>")) throw new Error("index.html no longer has the empty root this build fills.");
        const links = sheets.map((href) => `<link rel="stylesheet" crossorigin href="${href}">`).join("\n");
        // In the head, ahead of the stylesheet, so nothing holds it up. A screen other than the homepage is marked. Each
        // screen's scripts are asked for together rather than one after another, in the order src/entry.ts picks the screen.
        const ahead = `(function(){var q=new URLSearchParams(location.search),n=q.getAll("example"),e=n.length===1&&!q.has("run")&&!q.has("dig")?n[0]:"",`
          + `s=${JSON.stringify(SCREEN_PARAMS)}.some(function(k){return q.has(k)}),`
          + `l=!s?${JSON.stringify(scripts)}:q.has("example")?(${JSON.stringify(STUDY_EXAMPLES)}.indexOf(e)>=0?${JSON.stringify(report)}:e==="earworms"?${JSON.stringify(sample)}:${JSON.stringify(unknown)})`
          + `:q.has("run")?${JSON.stringify(run)}:${JSON.stringify(inside)};`
          + `if(s)document.documentElement.setAttribute("data-screen","");`
          + `l.forEach(function(h){var k=document.createElement("link");k.rel="modulepreload";k.crossOrigin="";k.href=h;document.head.appendChild(k)})})()`;
        // After the drawing: a marked screen starts from an empty root.
        const clear = `if(document.documentElement.hasAttribute("data-screen")){var r=document.getElementById("root");r.textContent="";r.removeAttribute("data-static")}`;
        return html.replace("</head>", () => `<script>${ahead}</script>\n${links}\n</head>`).replace(empty, () => `<div id="root" data-static>${frame}</div><script>${clear}</script>`);
      },
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), "VITE_"), ...process.env };
  // A build without these deploys a blank page, so refuse to make one.
  for (const k of ["VITE_SUPABASE_URL", "VITE_SUPABASE_KEY"]) if (command === "build" && !env[k]) throw new Error(`${k} is missing`);
  // Two pages: the app, and the static page the host serves, with status 404, for an address that does not exist.
  // All the app's CSS ships in one stylesheet, so every screen has every rule and their order never depends on which
  // screen opened first. The 404 page is not the app and keeps its own (src/notfound.css).
  // What several screens share is kept in two scripts rather than many small ones: `base` is what every screen stands
  // on (React, the bar, the rabbit, the icons), `study` is the recorded studies and the parts that draw them.
  const groups = [
    { name: "style", priority: 1, test: /[\\/]src[\\/](?:[^\\/?]+[\\/])*(?!notfound\.css$)[^\\/?]+\.css$/ },
    { name: "base", test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]|[\\/]src[\\/](shell|brand)[\\/]|[\\/]src[\\/]Rabbit\.tsx$|rolldown[\\/]runtime/ },
    { name: "study", test: /[\\/]src[\\/]home[\\/](specimens|study|copy|words|primitives|parts|study-markdown|save)\.tsx?$/ },
  ];
  return { plugins: [react(), staticFrame()], build: { rolldownOptions: { input: { index: page("index.html"), notfound: page("404.html") }, output: { codeSplitting: { groups } } } } };
});
