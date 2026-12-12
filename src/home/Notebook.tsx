// The notebook: a real surviving idea as a dated page, signed with the visitor's own name.
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "../brand/icons";
import { EARWORM_EXAMPLE_URL } from "../example-route";
import { Rabbit } from "../Rabbit";
import { focusAsk } from "./Ask";
import { COPY } from "./copy";
import { CopyButton, Head, More, Section, useInView, usePrefersReducedMotion } from "./primitives";
import { SPECIMENS, type Specimen } from "./specimens";
import "./notebook.css";

const C = COPY.notebook, F = C.fields;
// Lines this section needs that copy.ts does not hold yet.
const LOCAL_COPY = {
  saved: "Saved",
  sampleNote: "Sample entry. The idea comes from a real Rabbithole dig. The name shows how your own entry will be signed.",
};
const STORE = "rh-notebook-name", MAX = 60;
const ENTRIES = ["ckks", "perovskite", "earworms"].flatMap((slug) => SPECIMENS.filter((s) => s.slug === slug));

// A stable six-digit page number made from the slug. It names the page; it counts nothing.
const entryNo = (slug: string) => { let h = 2166136261; for (const ch of slug) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return String((h >>> 0) % 1e6).padStart(6, "0"); };
const longDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const tally = (e: Specimen) => { const checks = e.ideas.find((i) => i.id === e.survivor.id)?.checks ?? []; return { passed: checks.filter((c) => c.result === "pass").length, total: checks.length }; };
const stampLine = (e: Specimen) => { const t = tally(e); return C.stamp.checks.replace("{passed}", String(t.passed)).replace("{total}", String(t.total)); };
const cite = (e: Specimen, name: string) => C.citation.replace("{name}", () => name || C.namePlaceholder).replace("{year}", e.ranOn.slice(0, 4));

// Storage can be switched off or full. Then the name simply lasts for this visit.
const recall = () => { try { return (localStorage.getItem(STORE) ?? "").slice(0, MAX); } catch { return ""; } };
const remember = (name: string) => { try { if (name) localStorage.setItem(STORE, name); else localStorage.removeItem(STORE); } catch { /* nothing to do */ } };

/** True while the page is one column wide. There the name field moves under the sheet, beside the signature it writes. */
function useOneColumn() {
  const query = "(max-width: 1023px)"; // the same width as the one-column rule in notebook.css
  const [hit, setHit] = useState(() => typeof matchMedia === "function" && matchMedia(query).matches);
  useEffect(() => { const q = matchMedia(query), on = () => setHit(q.matches); on(); q.addEventListener("change", on); return () => q.removeEventListener("change", on); }, []);
  return hit;
}

/** The shown entry as Markdown: the sheet's fields in the sheet's order, plus what the earlier work shows, which the sheet has no room for. */
function markdown(e: Specimen, name: string) {
  const s = e.survivor, prior = s.closest;
  const block = (title: string, body: string | null | undefined) => body ? [`## ${title}`, body] : [];
  return [
    `# ${F.entry} Nº ${entryNo(e.slug)}`,
    [`- ${F.date}: ${e.ranOn}`, `- ${COPY.specimens.card.field}: ${e.field}`, `- ${C.stamp.title}: ${stampLine(e)}`].join("\n"),
    ...block(F.question, e.question),
    ...block(F.claim, s.claim),
    ...block(F.closest, prior && [prior.url ? `[${prior.title}](${prior.url})` : prior.title, prior.year && ` (${prior.year})`, s.shows && `\n\n${s.shows}`].filter(Boolean).join("")),
    ...block(F.adds, s.adds),
    ...block(F.falsify, s.proveWrong),
    ...block(F.proposedBy, name || "____________________"),
    "---",
    cite(e, name),
    C.footnote,
    LOCAL_COPY.sampleNote,
  ].join("\n\n") + "\n";
}
function save(file: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: file });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The name on the line, in the script face. New letters are written on from the left. Nothing is announced. */
function Signature({ name, on, turns, typing }: { name: string; on: boolean; turns: number; typing: boolean }) {
  const ink = useRef<HTMLSpanElement>(null), was = useRef({ name, turns }), reduced = usePrefersReducedMotion();
  useLayoutEffect(() => {
    const el = ink.current, before = was.current;
    was.current = { name, turns };
    if (!el || !on || reduced || !name || typeof el.animate !== "function") return;
    const fresh = turns !== before.turns; // a new page is signed from the first letter
    if (!fresh && (name === before.name || before.name.startsWith(name))) return; // unchanged, or letters rubbed out
    const width = el.offsetWidth;
    let from = 0;
    if (!fresh && before.name && name.startsWith(before.name) && el.firstChild) {
      const r = document.createRange(); r.setStart(el.firstChild, 0); r.setEnd(el.firstChild, before.name.length);
      from = Math.min(width, r.getBoundingClientRect().width);
    }
    const anim = el.animate(
      [{ clipPath: `inset(-40% ${width - from}px -40% -12px)` }, { clipPath: "inset(-40% -12px -40% -12px)" }],
      { duration: Math.max(140, Math.min(500, (width - from) * 3)), delay: fresh ? 240 : 0, fill: "backwards", easing: "linear" },
    );
    return () => anim.cancel();
  }, [name, on, turns, reduced]);
  const caret = (typing || !name) && <i className="nb-caret" data-typing={typing || undefined} aria-hidden="true" />;
  return (
    <span className="nb-line" style={{ ["--n" as string]: Math.max(name.length, C.namePlaceholder.length) }}>
      <span ref={ink} className="nb-ink" data-empty={!name || undefined}>{name ? <>{name}{caret}</> : <>{caret}{C.namePlaceholder}</>}</span>
    </span>
  );
}

/** The earlier paper: its title, linked when there is a link, and its year. The last word, the arrow and the year never part. */
function Prior({ work }: { work: NonNullable<Specimen["survivor"]["closest"]> }) {
  const cut = work.title.lastIndexOf(" ") + 1;
  const title = <>{work.title.slice(0, cut)}<span className="nb-tail">{work.title.slice(cut)}{work.url && <Icon name="external" />}{work.year && <span className="nb-year">{work.year}</span>}</span></>;
  return work.url ? <a href={work.url} target="_blank" rel="noreferrer">{title}</a> : title;
}

type SheetState = "on" | "in" | "out" | "off";
function Sheet({ entry, state, name, turns, typing, onSign }: { entry: Specimen; state: SheetState; name: string; turns: number; typing: boolean; onSign: () => void }) {
  const s = entry.survivor, shown = state === "on" || state === "in";
  return (
    <article className="nb-sheet" data-state={state} aria-label={shown ? "Notebook entry" : undefined} aria-hidden={shown ? undefined : true} inert={!shown}>
      <span className="nb-holes" aria-hidden="true"><i /><i /><i /></span>
      <dl className="nb-meta">
        <div><dt>{F.entry} Nº</dt><dd>{entryNo(entry.slug)}</dd></div>
        <div><dt>{F.date}</dt><dd><time dateTime={entry.ranOn}>{longDate(entry.ranOn)}</time></dd></div>
        <div><dt>{COPY.specimens.card.field}</dt><dd>{entry.field}</dd></div>
      </dl>
      <p className="nb-seal"><Icon name="survive" flat /><b>{C.stamp.title}</b><span>{stampLine(entry)}</span></p>
      <p className="nb-q"><span className="nb-h">{F.question}</span> {entry.question}</p>
      <h3 className="nb-claim">{s.claim}</h3>
      <div className="nb-ruled">
        <div className="nb-pair">
          {s.closest && <div><h4 className="nb-h">{F.closest}</h4><p className="nb-prior"><Prior work={s.closest} /></p></div>}
          {s.adds && <div><h4 className="nb-h">{F.adds}</h4><p>{s.adds}</p></div>}
        </div>
        {s.proveWrong && <p className="nb-wrong"><span className="nb-h">{F.falsify}</span> {s.proveWrong}</p>}
        <div className="nb-sign">
          {/* A click on the line goes to the name field: a shortcut for the mouse. The field itself is the control. */}
          <p className="nb-by" onClick={onSign}><span className="nb-h">{F.proposedBy}</span><Signature name={name} on={shown} turns={turns} typing={typing} /></p>
          <p className="nb-on"><span className="nb-h">{F.date}</span><time dateTime={entry.ranOn}>{longDate(entry.ranOn)}</time></p>
        </div>
        <p className="nb-imprint" aria-hidden="true"><Rabbit />{COPY.nav.brand}</p>
      </div>
    </article>
  );
}

/** Three small tabs. The raised pill travels to the chosen one. Where room is short a tab shows the first word of its field. */
function EntryTabs({ uid, on, pick }: { uid: string; on: string; pick: (slug: string) => void }) {
  const list = useRef<HTMLDivElement>(null), [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const place = () => { const tab = el.querySelector<HTMLElement>("[aria-selected=true]"); if (tab) setPill({ x: tab.offsetLeft, w: tab.offsetWidth }); };
    place();
    if (typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(place); // late fonts change the tab widths
    el.querySelectorAll("[role=tab]").forEach((t) => ro.observe(t));
    return () => ro.disconnect();
  }, [on]);
  const move = (e: React.KeyboardEvent) => {
    const i = ENTRIES.findIndex((x) => x.slug === on), n = ENTRIES.length;
    const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = ENTRIES[(to + n) % n];
    pick(next.slug);
    document.getElementById(`${uid}-tab-${next.slug}`)?.focus();
  };
  return (
    <div className="nb-pick">
      <span className="mono-label" id={`${uid}-pick`}>{F.entry}</span>
      <div ref={list} className="nb-tabs" role="tablist" aria-labelledby={`${uid}-pick`} onKeyDown={move}>
        {pill && <span className="nb-pill" aria-hidden="true" style={{ width: pill.w, transform: `translateX(${pill.x}px)` }} />}
        {ENTRIES.map((e) => <button key={e.slug} id={`${uid}-tab-${e.slug}`} role="tab" type="button" aria-selected={e.slug === on} aria-controls={`${uid}-panel`} tabIndex={e.slug === on ? 0 : -1} onClick={() => pick(e.slug)} aria-label={e.field}>{e.field.split(" ")[0]}<span className="nb-tab-rest">{e.field.slice(e.field.split(" ")[0].length)}</span></button>)}
      </div>
    </div>
  );
}

export function Notebook() {
  const uid = useId(), oneColumn = useOneColumn();
  const [name, setName] = useState(recall), [typing, setTyping] = useState(false);
  const [slug, setSlug] = useState(ENTRIES[0].slug), [gone, setGone] = useState<string | null>(null), [turns, setTurns] = useState(0);
  const [saved, setSaved] = useState(false);
  const desk = useRef<HTMLDivElement>(null), seen = useInView(desk, { once: true, margin: "0px 0px -35% 0px" }), live = useInView(desk);
  const entry = ENTRIES.find((e) => e.slug === slug) ?? ENTRIES[0], signed = name.trim();
  // The desk is as tall as the shown sheet. Holding that height as a number lets it glide when the page is turned.
  const [tall, setTall] = useState<number>();
  useLayoutEffect(() => {
    const sheet = desk.current?.querySelector<HTMLElement>(".nb-sheet:not([inert])");
    if (!sheet || typeof ResizeObserver !== "function") return;
    const fit = () => setTall(sheet.offsetHeight);
    fit();
    const ro = new ResizeObserver(fit); ro.observe(sheet);
    return () => ro.disconnect();
  }, [slug]);

  const pick = (next: string) => { if (next === slug) return; setGone(slug); setSlug(next); setTurns((n) => n + 1); };
  // Other sections can ask for a particular entry before they scroll here ("See its notebook entry").
  useEffect(() => {
    const on = (e: Event) => { const want = (e as CustomEvent<{ slug?: string }>).detail?.slug; if (want && ENTRIES.some((x) => x.slug === want)) pick(want); };
    addEventListener("rabbithole:entry", on);
    return () => removeEventListener("rabbithole:entry", on);
  });
  // The page that was turned stays for a moment while it lifts away.
  useEffect(() => { if (!gone) return; const t = setTimeout(() => setGone(null), 260); return () => clearTimeout(t); }, [gone, turns]);
  useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(false), 2000); return () => clearTimeout(t); }, [saved]);
  // The first letter typed after the field takes focus brings the signature line into view, if it is not there already.
  const nudged = useRef(false);
  const showSignature = () => {
    if (nudged.current) return;
    nudged.current = true;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => desk.current?.querySelector(".nb-sheet:not([inert]) .nb-sign")?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" }));
  };
  const write = (next: string) => { const v = next.slice(0, MAX); setName(v); remember(v.trim()); showSignature(); };
  const download = () => { save(`rabbithole-entry-${entry.slug}.md`, markdown(entry, signed)); setSaved(true); };
  const citation = cite(entry, signed), [citeHead, citeTail = ""] = cite(entry, "\u0000").split("\u0000");

  const nameField = (
    <div className="nb-name">
      {/* Under the sheet the field sits right below the page's own "Proposed by", so there it is labelled with what to type. */}
      <label className="mono-label" htmlFor={`${uid}-name`}>{oneColumn ? C.namePlaceholder : F.proposedBy}</label>
      <div className="nb-input">
        <Icon name="pen" />
        <input
          id={`${uid}-name`} name="notebook-name" type="text" autoComplete="name" autoCapitalize="words" spellCheck={false} maxLength={MAX}
          placeholder={oneColumn ? undefined : C.namePlaceholder} aria-describedby={`${uid}-help`} value={name}
          onChange={(e) => write(e.target.value)} onFocus={() => { setTyping(true); nudged.current = false; }} onBlur={() => setTyping(false)}
        />
        {name.length >= MAX - 12 && <span className="nb-count" aria-hidden="true">{name.length}/{MAX}</span>}
      </div>
      <p className="nb-help" id={`${uid}-help`}>{C.nameHelper}</p>
    </div>
  );
  const actions = (
    <>
      <div className="nb-actions">
        <button type="button" className="btn" onClick={focusAsk}>{C.actions.start}<Icon name="arrow" flat /></button>
        <button type="button" className="btn quiet nb-save" data-done={saved} onClick={download}><Icon name={saved ? "check" : "notebook"} flat /><span aria-live="polite">{saved ? LOCAL_COPY.saved : C.actions.download}</span></button>
      </div>
      <More href={EARWORM_EXAMPLE_URL}>{C.sampleLink}</More>
    </>
  );

  return (
    <Section id="notebook" depth={3} label={C.label}>
      <div className="nb-layout">
        <div className="nb-side">
          <Head title={C.h2} lede={C.sub} id="get-title" align="left" />
          {!oneColumn && nameField}
          <EntryTabs uid={uid} on={slug} pick={pick} />
          {!oneColumn && actions}
        </div>

        <div className="nb-stage" role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${slug}`}>
          <div ref={desk} className="nb-desk" data-seen={seen} data-live={live} data-turned={turns > 0} style={{ height: tall }}>
            {ENTRIES.map((e) => <Sheet key={e.slug} entry={e} name={signed} turns={turns} typing={typing} onSign={() => document.getElementById(`${uid}-name`)?.focus()} state={e.slug === slug ? (turns ? "in" : "on") : e.slug === gone ? "out" : "off"} />)}
          </div>
        </div>

        {oneColumn && <div className="nb-below">{nameField}{actions}</div>}
      </div>

      <div className="nb-cite bleed">
        <p className="nb-cite-line"><Icon name="notebook" />{citeHead}<b>{signed || C.namePlaceholder}</b>{citeTail}</p>
        <CopyButton text={citation} label="Copy the citation" />
      </div>
      <p className="nb-foot">{C.footnote}</p>
    </Section>
  );
}
