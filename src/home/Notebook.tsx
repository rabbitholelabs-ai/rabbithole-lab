// The notebook: a real surviving idea as a dated page, signed with the visitor's own name.
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "../brand/icons";
import { EARWORM_EXAMPLE_URL } from "../example-route";
import { Rabbit } from "../Rabbit";
import { COPY } from "./copy";
import { ENTRIES, notebookMarkdown, reviewTally } from "./notebook-entry";
import { Head, More, Section, useInView, usePrefersReducedMotion } from "./primitives";
import type { Specimen } from "./specimens";
import "./notebook.css";

const C = COPY.notebook, F = C.fields;
const STORE = "rh-notebook-name", MAX = 60;
const DOWNLOADING = "Download started";
const longDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const stampLine = (e: Specimen) => {
  const { passed, total } = reviewTally(e);
  return C.stamp.checks.replace("{passed}", String(passed)).replace("{total}", String(total));
};

// Storage can be switched off or full. Then the name simply lasts for this visit.
const recall = () => { try { return (localStorage.getItem(STORE) ?? "").slice(0, MAX); } catch { return ""; } };
const remember = (name: string) => { try { if (name) localStorage.setItem(STORE, name); else localStorage.removeItem(STORE); } catch { /* nothing to do */ } };

function save(file: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: file });
  document.body.append(a);
  try { a.click(); } finally {
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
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
  const caret = typing && <i className="nb-caret" aria-hidden="true" />;
  return (
    <span className="nb-line" style={{ ["--n" as string]: Math.max(name.length, C.namePlaceholder.length) }}>
      <span ref={ink} className="nb-ink" dir="auto" data-empty={!name || undefined}>{name ? <>{name}{caret}</> : <>{caret}{C.namePlaceholder}</>}</span>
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
function Sheet({ entry, state, name, turns, typing, inputId }: {
  entry: Specimen; state: SheetState; name: string; turns: number; typing: boolean; inputId: string;
}) {
  const s = entry.survivor, shown = state === "on" || state === "in";
  return (
    <article className="nb-sheet" data-state={state} aria-label={shown ? "Notebook entry" : undefined} aria-hidden={!shown || undefined} inert={!shown}>
      <span className="nb-holes" aria-hidden="true"><i /><i /><i /></span>
      <div className="nb-intro">
        <dl className="nb-meta">
          <div><dt className="sr">Candidate</dt><dd>{s.id} · {s.name}</dd></div>
          <div><dt>Run</dt><dd><time dateTime={entry.ranOn}>{longDate(entry.ranOn)}</time></dd></div>
          <div><dt className="sr">{COPY.specimens.card.field}</dt><dd>{entry.field}</dd></div>
        </dl>
        <p className="nb-seal"><Icon name="survive" flat /><b>{C.stamp.title}</b><span>{stampLine(entry)}</span></p>
        <p className="nb-q"><span className="nb-h">{F.question}</span> {entry.question}</p>
      </div>
      <h3 className="nb-claim"><span className="nb-h">Hypothesis · Test not run</span>{s.claim}</h3>
      <div className="nb-pair">
        {s.closest && <div><h4 className="nb-h">{F.closest}</h4><p className="nb-prior"><Prior work={s.closest} /></p></div>}
        {s.adds && <div><h4 className="nb-h">{F.adds}</h4><p>{s.adds}</p></div>}
      </div>
      <details className="nb-wrong">
        <summary><Icon name="plus" />Proposed test</summary>
        {s.test && <p>{s.test}</p>}
        {s.proveWrong && <p><span className="nb-h">{F.falsify}</span> {s.proveWrong}</p>}
      </details>
      <div className="nb-sign">
        <label className="nb-by" htmlFor={shown ? inputId : undefined}>
          <span className="nb-h">Sample signature</span>
          <Signature name={name} on={shown} turns={turns} typing={typing} />
        </label>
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
  const uid = useId(), inputId = `${uid}-name`;
  const [name, setName] = useState(recall), [typing, setTyping] = useState(false);
  const [slug, setSlug] = useState(ENTRIES[0].slug), [gone, setGone] = useState<string | null>(null), [turns, setTurns] = useState(0);
  const [downloadStatus, setDownloadStatus] = useState("");
  const downloading = downloadStatus === DOWNLOADING;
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

  const pick = (next: string) => {
    if (next === slug) return;
    setDownloadStatus("");
    setGone(slug);
    setSlug(next);
    setTurns((n) => n + 1);
  };
  // Other sections can ask for a particular entry before they scroll here ("See its notebook entry").
  useEffect(() => {
    const on = (e: Event) => { const want = (e as CustomEvent<{ slug?: string }>).detail?.slug; if (want && ENTRIES.some((x) => x.slug === want)) pick(want); };
    addEventListener("rabbithole:entry", on);
    return () => removeEventListener("rabbithole:entry", on);
  });
  // The page that was turned stays for a moment while it lifts away.
  useEffect(() => { if (!gone) return; const t = setTimeout(() => setGone(null), 260); return () => clearTimeout(t); }, [gone, turns]);
  useEffect(() => {
    if (!downloadStatus) return;
    const t = setTimeout(() => setDownloadStatus(""), 3500);
    return () => clearTimeout(t);
  }, [downloadStatus]);

  // On the first stroke, bring the preview into view beside the field on shorter screens.
  const nudged = useRef(false);
  const write = (value: string) => {
    setName(value);
    remember(value.trim());
    setDownloadStatus("");
    if (nudged.current) return;
    nudged.current = true;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => desk.current?.querySelector(".nb-sheet:not([inert]) .nb-sign")?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" }));
  };
  const download = (event: React.FormEvent) => {
    event.preventDefault();
    try {
      save(`rabbithole-entry-${entry.slug}.md`, notebookMarkdown(entry, signed));
      setDownloadStatus(DOWNLOADING);
    } catch {
      setDownloadStatus("Couldn’t start the download. Try again.");
    }
  };

  return (
    <Section id="notebook" depth={3} label={C.label}>
      <div className="nb-layout">
        <div className="nb-side">
          <Head title={C.h2} lede={C.sub} id="get-title" align="left" />
          <EntryTabs uid={uid} on={slug} pick={pick} />
        </div>

        <div className="nb-stage" role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${slug}`}>
          <div ref={desk} className="nb-desk" data-seen={seen} data-live={live} data-turned={turns > 0} style={{ height: tall }}>
            {ENTRIES.map((e) => (
              <Sheet key={e.slug} entry={e} name={signed} turns={turns} typing={typing} inputId={inputId}
                state={e.slug === slug ? (turns ? "in" : "on") : e.slug === gone ? "out" : "off"} />
            ))}
          </div>
        </div>

        <div className="nb-below">
          <form className="nb-name" onSubmit={download}>
            <label id={`${uid}-label`} className="mono-label" htmlFor={inputId}>{C.namePlaceholder}</label>
            <div className="nb-input">
              <Icon name="pen" />
              <input
                id={inputId} type="text" autoComplete="name" autoCapitalize="words" spellCheck={false} maxLength={MAX} dir="auto"
                placeholder="Sign this page" aria-labelledby={`${uid}-label`} aria-describedby={`${uid}-help`} value={name}
                onChange={(e) => write(e.target.value)} onFocus={() => { setTyping(true); nudged.current = false; }} onBlur={() => setTyping(false)}
              />
              {name.length >= MAX - 12 && <span className="nb-count" aria-hidden="true">{name.length}/{MAX}</span>}
            </div>
            <p className="nb-help" id={`${uid}-help`}>{C.nameHelper}</p>
            <div className="nb-actions">
              <button type="submit" className="btn" aria-label={C.actions.download}>
                <Icon name={downloading ? "check" : "notebook"} flat />
                {downloading ? DOWNLOADING : C.actions.download}
              </button>
              <span className={downloading ? "sr" : "nb-result"} role="status">{downloadStatus}</span>
            </div>
          </form>
          <More href={EARWORM_EXAMPLE_URL}>{C.sampleLink}</More>
        </div>
      </div>
    </Section>
  );
}
