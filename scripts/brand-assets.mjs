// Renders the share image and the icons from their sources (docs/brand.md, "The share image and the icons").
//
//   node scripts/brand-assets.mjs                         writes apps/web/public/og.png, apple-touch-icon.png and favicon.ico
//   node scripts/brand-assets.mjs --shot <url> <w>x<h> <file>
//                                                         saves a picture of any page at that size (a phone width
//                                                         included), and writes nothing else
//
// Sources: scripts/og.html (1200 × 630, the film's end card) and apps/web/public/icon.svg (the hero's pixel rabbit on the page
// colour). The pictures are taken by headless Chrome, driven over its DevTools protocol with Node's own WebSocket, so
// the script needs no package. Set CHROME_PATH to use a particular Chrome. Without Chrome it says so and writes nothing.
// The share image waits until Lora and Inter have loaded (from Google Fonts, so it needs the network) and refuses to
// write a picture drawn in a fallback face.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = join(root, "apps/web/public");

/** The page colour, read from the tokens, so the touch icon's corners match the page. */
const BG = readFileSync(join(root, "apps/web/src/styles/tokens.css"), "utf8").match(/--bg\s*:\s*(#[0-9a-f]{6})\s*;/i)?.[1];
if (!BG) throw new Error("--bg was not found in tokens.css");

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  ];
  return candidates.find((path) => path && existsSync(path)) ?? null;
}

/** Starts headless Chrome and connects to it. `page(width, height)` opens a tab of exactly that size. */
async function launch(path) {
  const profile = mkdtempSync(join(tmpdir(), "rabbithole-brand-"));
  const chrome = spawn(path, [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run",
    "--no-default-browser-check", "--hide-scrollbars", "--force-color-profile=srgb", "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  const address = await new Promise((done, fail) => {
    let said = "";
    const timer = setTimeout(() => fail(new Error(`Chrome did not start:\n${said}`)), 15000);
    chrome.stderr.on("data", (chunk) => {
      said += chunk;
      const found = said.match(/DevTools listening on (ws:\/\/\S+)/);
      if (found) { clearTimeout(timer); done(found[1]); }
    });
    chrome.on("exit", () => { clearTimeout(timer); fail(new Error(`Chrome exited:\n${said}`)); });
  });

  const socket = new WebSocket(address);
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = () => fail(new Error("could not reach Chrome")); });
  let next = 0;
  const waiting = new Map(), listeners = new Set();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id !== undefined) {
      const { done, fail, method } = waiting.get(message.id);
      waiting.delete(message.id);
      message.error ? fail(new Error(`${method}: ${message.error.message}`)) : done(message.result);
    } else for (const listen of listeners) listen(message);
  };
  const send = (method, params = {}, sessionId) => new Promise((done, fail) => {
    const id = ++next;
    waiting.set(id, { done, fail, method });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const once = (method, sessionId) => new Promise((done) => {
    const listen = (message) => { if (message.method === method && message.sessionId === sessionId) { listeners.delete(listen); done(message.params); } };
    listeners.add(listen);
  });

  async function page(width, height, { transparent = false } = {}) {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const call = (method, params) => send(method, params, sessionId);
    await call("Page.enable");
    await call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    if (transparent) await call("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
    return {
      async open(url) {
        const loaded = once("Page.loadEventFired", sessionId);
        const { errorText } = await call("Page.navigate", { url });
        if (errorText) throw new Error(`${url}: ${errorText}`);
        await loaded;
      },
      async evaluate(expression) {
        const { result, exceptionDetails } = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
      },
      async png() {
        // Two frames, so everything laid out after the last load has been painted.
        await this.evaluate("new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))");
        const { data } = await call("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width, height, scale: 1 } });
        return Buffer.from(data, "base64");
      },
      close: () => send("Target.closeTarget", { targetId }),
    };
  }

  async function close() {
    socket.close();
    chrome.kill();
    await new Promise((done) => (chrome.exitCode !== null ? done() : chrome.on("exit", done)));
    rmSync(profile, { recursive: true, force: true });
  }
  return { page, close };
}

/** One PNG in an ICO container: a 6-byte header, one 16-byte directory entry, then the PNG as it is. */
function ico(png, size) {
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0); // reserved
  head.writeUInt16LE(1, 2); // type: icon
  head.writeUInt16LE(1, 4); // one image
  head.writeUInt8(size % 256, 6); // width (0 means 256)
  head.writeUInt8(size % 256, 7); // height
  head.writeUInt8(0, 8); // no palette
  head.writeUInt8(0, 9); // reserved
  head.writeUInt16LE(1, 10); // colour planes
  head.writeUInt16LE(32, 12); // bits per pixel
  head.writeUInt32LE(png.length, 14); // size of the image
  head.writeUInt32LE(22, 18); // where the image starts
  return Buffer.concat([head, png]);
}

/** A page that draws the icon at `size` pixels, on the page colour or on nothing. */
const iconPage = (size, background) => {
  const svg = readFileSync(join(PUBLIC, "icon.svg"), "utf8").trim().replace("<svg ", `<svg width="${size}" height="${size}" `);
  const html = `<!doctype html><html><body style="margin:0;background:${background}">${svg}</body></html>`;
  return `data:text/html;base64,${Buffer.from(html).toString("base64")}`;
};

const chromePath = findChrome();
if (!chromePath) {
  console.log("No Chrome was found (set CHROME_PATH), so og.png, apple-touch-icon.png and favicon.ico were not rendered.");
  process.exit(0);
}

const chrome = await launch(chromePath);
try {
  const shot = process.argv.indexOf("--shot");
  if (shot >= 0) {
    const [url, size, file] = process.argv.slice(shot + 1);
    const [width, height] = (size ?? "").split("x").map(Number);
    if (!url || !width || !height || !file) throw new Error("usage: --shot <url> <width>x<height> <file>");
    const tab = await chrome.page(width, height);
    await tab.open(url);
    await tab.evaluate("document.fonts.ready.then(() => true)");
    writeFileSync(resolve(file), await tab.png());
    console.log(`wrote ${resolve(file)}`);
  } else {
    // The share image, once its two faces have loaded.
    const og = await chrome.page(1200, 630);
    await og.open(pathToFileURL(join(root, "scripts/og.html")).href);
    const faces = await og.evaluate(`(async () => {
      await Promise.all([document.fonts.load('400 78px "Lora"', "Rabbithole"), document.fonts.load('400 30px "Inter"', "Accelerating scientific discovery.")]);
      await document.fonts.ready;
      return [...document.fonts].filter((face) => face.status === "loaded").map((face) => face.family.replace(/"/g, ""));
    })()`);
    for (const family of ["Lora", "Inter"]) {
      if (!faces.includes(family)) throw new Error(`${family} did not load (is the network there?), so og.png was not written`);
    }
    writeFileSync(join(PUBLIC, "og.png"), await og.png());
    console.log("wrote apps/web/public/og.png (1200 × 630)");

    // The touch icon fills its square with the page colour: the phone rounds the corners itself.
    const apple = await chrome.page(180, 180);
    await apple.open(iconPage(180, BG));
    writeFileSync(join(PUBLIC, "apple-touch-icon.png"), await apple.png());
    console.log("wrote apps/web/public/apple-touch-icon.png (180 × 180)");

    // The favicon keeps the rounded square's transparent corners.
    const fav = await chrome.page(32, 32, { transparent: true });
    await fav.open(iconPage(32, "transparent"));
    writeFileSync(join(PUBLIC, "favicon.ico"), ico(await fav.png(), 32));
    console.log("wrote apps/web/public/favicon.ico (32 × 32)");
  }
} finally {
  await chrome.close();
}
