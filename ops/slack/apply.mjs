#!/usr/bin/env node
// Makes the Slack workspace match workspace.json. Safe to re-run: it only changes what differs.
// Token: SLACK_BOT_TOKEN, or the file ~/.config/rabbithole/slack-bot-token. Never commit it.
// `--dry-run` reads the workspace and prints what it would change.

import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const spec = JSON.parse(readFileSync(join(here, "workspace.json"), "utf8"));
const dry = process.argv.includes("--dry-run");
// `--skip=general,random` leaves those channels out of this run.
const skip = new Set((process.argv.find((a) => a.startsWith("--skip="))?.slice(7) ?? "").split(",").filter(Boolean));

function readToken() {
  if (process.env.SLACK_BOT_TOKEN) return process.env.SLACK_BOT_TOKEN.trim();
  try {
    return readFileSync(join(homedir(), ".config/rabbithole/slack-bot-token"), "utf8").trim();
  } catch {
    return "";
  }
}
const token = readToken();
if (!token.startsWith("xoxb-")) {
  console.error("No bot token. Set SLACK_BOT_TOKEN or write it to ~/.config/rabbithole/slack-bot-token.");
  process.exit(1);
}

// Slack returns links as <https://…> and escapes &, < and >; compare without that.
const plain = (text) =>
  text.replace(/<(https?:[^>|]+)(\|[^>]*)?>/g, "$1").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

const warnings = [];
const warn = (message) => {
  warnings.push(message);
  console.log(`  ! ${message}`);
};

async function slack(method, params = {}, { write = false } = {}) {
  if (write && dry) return { ok: true, dry: true };
  for (;;) {
    const response = await fetch(`https://slack.com/api/${method}`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify(params),
    });
    if (response.status === 429) {
      await new Promise((r) => setTimeout(r, (Number(response.headers.get("retry-after")) || 2) * 1000));
      continue;
    }
    return response.json();
  }
}
// Reads go as form fields: several read methods ignore a JSON body.
async function read(method, params = {}) {
  for (;;) {
    const response = await fetch(`https://slack.com/api/${method}`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(params),
    });
    if (response.status === 429) {
      await new Promise((r) => setTimeout(r, (Number(response.headers.get("retry-after")) || 2) * 1000));
      continue;
    }
    return response.json();
  }
}
async function readAll(method, params, key) {
  const out = [];
  let cursor = "";
  do {
    const page = await read(method, { ...params, limit: "200", ...(cursor ? { cursor } : {}) });
    if (!page.ok) throw new Error(`${method}: ${page.error}`);
    out.push(...page[key]);
    cursor = page.response_metadata?.next_cursor ?? "";
  } while (cursor);
  return out;
}

const auth = await read("auth.test");
if (!auth.ok) {
  console.error(`The token was refused: ${auth.error}`);
  process.exit(1);
}
console.log(`${dry ? "Dry run on" : "Applying to"} ${auth.team} (${auth.url})`);

const members = await readAll("users.list", {}, "members");
const owner = members.find((m) => m.is_primary_owner && !m.deleted);
const existing = await readAll(
  "conversations.list",
  { types: "public_channel,private_channel", exclude_archived: "false" },
  "channels",
);
const byName = new Map(existing.map((c) => [c.name, c]));
const wanted = new Set(spec.channels.map((c) => c.name));

for (const want of spec.channels) {
  if (skip.has(want.name)) {
    console.log(`#${want.name}\n  skipped`);
    continue;
  }
  let channel = byName.get(want.name);
  console.log(`#${want.name}`);
  if (channel?.is_archived) {
    warn(`#${want.name} exists but is archived. Unarchive it in Slack, then re-run.`);
    continue;
  }
  if (channel && Boolean(channel.is_private) !== Boolean(want.private)) {
    warn(`#${want.name} is ${channel.is_private ? "private" : "public"}, the file says otherwise. Left as it is.`);
  }
  if (!channel) {
    const made = await slack("conversations.create", { name: want.name, is_private: Boolean(want.private) }, { write: true });
    if (!made.ok) {
      warn(`could not create #${want.name}: ${made.error}`);
      continue;
    }
    console.log("  created");
    if (made.dry) continue;
    channel = made.channel;
  } else if (!channel.is_member && !channel.is_private) {
    const joined = await slack("conversations.join", { channel: channel.id }, { write: true });
    if (!joined.ok) warn(`could not join #${want.name}: ${joined.error}`);
  }

  if (want.topic && channel.topic?.value !== want.topic) {
    const r = await slack("conversations.setTopic", { channel: channel.id, topic: want.topic }, { write: true });
    r.ok ? console.log("  topic set") : warn(`topic for #${want.name}: ${r.error}`);
  }
  if (want.purpose && channel.purpose?.value !== want.purpose) {
    const r = await slack("conversations.setPurpose", { channel: channel.id, purpose: want.purpose }, { write: true });
    r.ok ? console.log("  description set") : warn(`description for #${want.name}: ${r.error}`);
  }

  if (owner) {
    const r = await slack("conversations.invite", { channel: channel.id, users: owner.id }, { write: true });
    if (!r.ok && r.error !== "already_in_channel") warn(`could not add the owner to #${want.name}: ${r.error}`);
  }

  if (want.pin) {
    const pins = await read("pins.list", { channel: channel.id });
    const mine = pins.ok ? pins.items.find((i) => i.message?.user === auth.user_id) : undefined;
    if (!mine) {
      const posted = await slack(
        "chat.postMessage",
        { channel: channel.id, text: want.pin, unfurl_links: false, unfurl_media: false },
        { write: true },
      );
      if (!posted.ok) warn(`pinned post for #${want.name}: ${posted.error}`);
      else {
        if (!posted.dry) await slack("pins.add", { channel: channel.id, timestamp: posted.ts }, { write: true });
        console.log("  pinned post added");
      }
    } else if (plain(mine.message.text) !== plain(want.pin)) {
      const r = await slack("chat.update", { channel: channel.id, ts: mine.message.ts, text: want.pin }, { write: true });
      r.ok ? console.log("  pinned post updated") : warn(`pinned post for #${want.name}: ${r.error}`);
    }
  }

  if (want.canvas) {
    const info = await read("conversations.info", { channel: channel.id });
    const props = info.channel?.properties;
    const hasCanvas = Boolean(props?.canvas) || (props?.tabs ?? []).some((t) => t.type === "canvas");
    if (info.ok && !hasCanvas) {
      const r = await slack(
        "conversations.canvases.create",
        { channel_id: channel.id, document_content: { type: "markdown", markdown: want.canvas } },
        { write: true },
      );
      r.ok ? console.log("  canvas created") : warn(`canvas for #${want.name}: ${r.error}`);
    }
  }
}

console.log("Groups");
const listed = await read("usergroups.list", { include_disabled: "true" });
if (!listed.ok) {
  warn(`could not read groups (${listed.error}). Groups need a paid plan.`);
} else {
  const fresh = await readAll("conversations.list", { types: "public_channel,private_channel" }, "channels");
  const ids = new Map(fresh.map((c) => [c.name, c.id]));
  for (const group of spec.groups) {
    const channels = group.channels.map((n) => ids.get(n)).filter(Boolean);
    const have = listed.usergroups.find((g) => g.handle === group.handle);
    const r = have
      ? await slack("usergroups.update", { usergroup: have.id, name: group.name, channels }, { write: true })
      : await slack("usergroups.create", { name: group.name, handle: group.handle, channels }, { write: true });
    r.ok ? console.log(`  @${group.handle} ${have ? "checked" : "created"}`) : warn(`@${group.handle}: ${r.error}`);
  }
}

const extra = existing.filter((c) => !wanted.has(c.name) && !c.is_archived).map((c) => `#${c.name}`);
if (extra.length) console.log(`\nIn Slack but not in the file (left alone): ${extra.join(", ")}`);
console.log(warnings.length ? `\nDone with ${warnings.length} warning(s).` : "\nDone.");
