// The dig: one real run told in five steps, inside one soil panel.
// Every name, query, check and count comes from the featured run (story.ts). Only the pacing is ours.
import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Icon } from "../brand/icons";
import { checkName } from "../data";
import { Rabbit } from "../Rabbit";
import { REPLAY_TOOLS } from "../tools";
import { COPY } from "./copy";
import { Instrument } from "./Instrument";
import { LiveStrata } from "./motion/LiveStrata";
import { Chip, CountUp, Head, Lede, Section, useInView, usePrefersReducedMotion } from "./primitives";
import { before, count, failing, finding, joined, lab, left, lesson, losers, papers, run, searches, sentences, sharedFail, teacher } from "./story";
import "./descent.css";

const C = COPY.how;
// Words this section needs that copy.ts does not have yet. Listed for the director in the hand-off.
const LOCAL_COPY = {
  steps: "The five steps of one dig",
  question: "The question",
  locked: "{n} checks, locked before the first idea",
  firstTeam: "First team",
  searches: "Searches", papers: "Papers found",
  search: "{n} search", searchesN: "{n} searches", unused: "Not used in this dig",
  cycle: "Cycle {n}", proposed: "{n} ideas proposed", struck: "{n} struck down",
  stoppedBy: "Stopped by", shared: "One check stopped all {n}",
  whyFell: "Why {name} fell", whyPassed: "Why {name} passed {check}",
  rule: "New rule {n}",
  team: "The team, revised", added: "Added", gone: "left the team",
  passed: "{n} of {m} passed",
  survivedOf: "1\u00a0of\u00a0{n} ideas survived",
  pass: "passed", fail: "failed", newTab: "opens in a new tab",
  notebook: "See its notebook entry",
  next: "Next: {step}", again: "Back to step one",
} as const;
const L = LOCAL_COPY;
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
const two = (n: number) => String(n).padStart(2, "0");
const nth = (i: number) => ({ "--n": i }) as CSSProperties; // a group arrives 60 ms apart
// Where each step sits on the ladder, as a share of its height: four steps down, then back up to the surface.
const RUNGS = [27, 46, 65, 84, 9];

// True on touch screens and narrow windows, where the panel sizes to each step and must not change by itself.
function useHandheld() {
  const query = "(pointer: coarse), (max-width: 899px)";
  const [handheld, setHandheld] = useState(() => typeof matchMedia === "function" && matchMedia(query).matches);
  useEffect(() => {
    const q = matchMedia(query), on = () => setHandheld(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return handheld;
}

function useAwake() {
  const [awake, setAwake] = useState(() => typeof document === "undefined" || !document.hidden);
  useEffect(() => {
    const on = () => setAwake(!document.hidden);
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  return awake;
}

const MARK = { pass: <path d="M2.6 6.4 5 8.8l4.4-5.4" />, fail: <path d="M3.2 3.2l5.6 5.6M8.8 3.2 3.2 8.8" /> };
const Mark = ({ pass }: { pass: boolean }) => <svg viewBox="0 0 12 12" className="descent-mark" data-pass={pass} aria-hidden="true">{pass ? MARK.pass : MARK.fail}</svg>;

// 01. The lab that formed around the question: its checks and its first team.
function Build() {
  return (
    <div className="descent-build">
      <figure className="descent-ask descent-in">
        <figcaption className="descent-cap">{L.question}</figcaption>
        <blockquote>{run.question}</blockquote>
        <p><b>{lab.name}.</b> {lab.mission}</p>
      </figure>
      <p className="descent-cap descent-in" style={nth(1)}><Icon name="shield" />{fill(L.locked, { n: count(lab.checks.length) })}</p>
      <ol className="descent-checks">
        {lab.checks.map((c, i) => <li key={c.name} className="descent-in" style={nth(2 + i)}><b>K{i + 1}</b><strong>{checkName(c.name)}</strong><p>{c.question}</p></li>)}
      </ol>
      <p className="descent-roster descent-in" style={nth(5)}><span className="descent-cap">{L.firstTeam}</span>{before.map((t) => <span key={t} className="descent-tag">{t}</span>)}</p>
    </div>
  );
}

// 02. Which paper indexes the specialists searched, how often, and with what words.
const USED = REPLAY_TOOLS.map((t) => ({ ...t, queries: searches.filter((s) => s.title === t.name).flatMap((s) => (s.brief ? [s.brief] : [])) }));
function Search({ on, live }: { on: boolean; live: boolean }) {
  // While the step is open, each index shows its real queries one after another.
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!on || !live) return;
    const timer = window.setInterval(() => setTurn((t) => t + 1), 2600);
    return () => clearInterval(timer);
  }, [on, live]);
  return (
    <div className="descent-search">
      <dl className="descent-totals" key={String(on)}>
        <div className="descent-in"><dt className="descent-cap">{L.searches}</dt><dd><CountUp to={searches.length} /></dd></div>
        <div className="descent-in" style={nth(1)}><dt className="descent-cap">{L.papers}</dt><dd><CountUp to={papers} /></dd></div>
      </dl>
      <ul className="descent-tools">
        {USED.map((u, i) => {
          const n = u.queries.length, query = u.queries[turn % Math.max(1, n)];
          return (
            <li key={u.id} className="descent-in" data-used={n > 0} style={nth(i)}>
              <span className="descent-tile" aria-hidden="true"><Instrument id={u.id} /></span>
              <b>{u.name}</b>
              <span className="descent-each" aria-hidden="true">{u.queries.map((q, k) => <i key={q} style={nth(k)} />)}</span>
              {n > 0 && <span className="descent-used">{fill(n === 1 ? L.search : L.searchesN, { n })}</span>}
              {n ? <span className="descent-query"><span key={query}>{query}</span></span> : <span className="descent-unused">{L.unused}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// 03. The first cycle's ideas, and the check that stopped them.
function Strike() {
  const stop = sharedFail ? lab.checks.findIndex((c) => c.name === sharedFail) : -1;
  const example = losers[0], reason = example && failing(example)?.note;
  return (
    <div className="descent-strike" data-shared={Boolean(sharedFail)}>
      <div>
        <p className="descent-cap descent-in">{fill(L.cycle, { n: 1 })}<i aria-hidden="true">·</i>{fill(L.proposed, { n: losers.length })}<i aria-hidden="true">·</i>{fill(L.struck, { n: losers.length })}</p>
        <ul className="descent-fallen">
          {losers.map((n, i) => {
            const f = failing(n);
            return (
              <li key={n.id} className="descent-in" style={nth(1 + i)}>
                <span className="descent-den" aria-hidden="true"><Rabbit pose="asleep" /></span>
                <b><span>{n.title}</span></b>
                <span className="descent-ticks">
                  {n.output?.checks?.map((c, k) => <span key={c.name} data-pass={c.pass} title={checkName(c.name)}><span aria-hidden="true">K{k + 1}</span><Mark pass={c.pass} /><span className="sr">K{k + 1}, {checkName(c.name)}: {c.pass ? L.pass : L.fail}.</span></span>)}
                </span>
                <p>{n.brief}</p>
                {f && !sharedFail && <p className="descent-why"><b>{L.stoppedBy}</b> {checkName(f.name)}</p>}
              </li>
            );
          })}
        </ul>
      </div>
      {sharedFail && (
        <div className="descent-shared descent-in" style={nth(4)}>
          <p className="descent-cap">{fill(L.shared, { n: count(losers.length).toLowerCase() })}</p>
          <p className="descent-shared-name"><b>K{stop + 1}</b>{checkName(sharedFail)}</p>
          <p className="descent-shared-q">{lab.checks[stop]?.question}</p>
          {reason && <p className="descent-reason"><b>{fill(L.whyFell, { name: example.title })}</b>{reason}</p>}
        </div>
      )}
    </div>
  );
}

// 04. What the lab wrote down, who it swapped, and what changed on the next cycle.
function Revise() {
  const rules = teacher?.output?.lessons ?? [];
  return (
    <div className="descent-revise">
      <ul className="descent-slips">
        {rules.map((rule, i) => <li key={rule} className="descent-in" style={nth(i)}><b>{fill(L.rule, { n: i + 1 })}</b>{rule}</li>)}
      </ul>
      <div className="descent-change">
        <div className="descent-in" style={nth(2)}>
          <p className="descent-cap">{L.team}</p>
          <p className="descent-roster">
            {before.map((t) => <span key={t} className="descent-tag" data-gone={left.includes(t)}>{t}{left.includes(t) && <span className="sr"> ({L.gone})</span>}</span>)}
            {joined.map((t) => <span key={t} className="descent-tag" data-new="true">{t}<small>{L.added}</small></span>)}
          </p>
        </div>
        {lesson && (
          <div className="descent-score descent-in" style={nth(3)}>
            <p className="descent-cap">{checkName(lesson.name)}</p>
            <p className="descent-shift">
              {[{ at: lesson.first, got: lesson.before }, { at: lesson.last, got: lesson.after }].map(({ at, got }, i) => (
                <span key={at} data-side={i ? "after" : "before"}>
                  <span className="descent-pips" aria-hidden="true">{Array.from({ length: got.of }, (_, k) => <Mark key={k} pass={k < got.pass} />)}</span>
                  <span><small>{fill(L.cycle, { n: at })}</small>{fill(L.passed, { n: got.pass, m: got.of })}</span>
                </span>
              ))}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// 05. The idea that came up alive, on paper.
function Surface() {
  const closest = finding.closest;
  // Close the loop on the very check that stopped the first cycle.
  const recovered = finding.checks?.find((c) => c.name === sharedFail && c.pass);
  const checkIndex = lab.checks.findIndex((c) => c.name === sharedFail);
  return (
    <article className="descent-card descent-in">
      <div className="descent-card-top">
        <span className="descent-leap" aria-hidden="true"><Rabbit pose="leaping" /></span>
        <p><b>{finding.name}</b><span>{finding.cycle && <>{fill(L.cycle, { n: finding.cycle })}<i aria-hidden="true">·</i></>}{finding.tried && fill(L.survivedOf, { n: finding.tried })}</span></p>
        <Chip kind="pass">{COPY.notebook.stamp.title}</Chip>
      </div>
      <p className="descent-claim">{finding.claim}</p>
      <ul className="descent-passes">
        {finding.checks?.map((c, i) => <li key={c.name}><Mark pass={c.pass} /><b>K{i + 1}</b>{checkName(c.name)}<span className="sr">: {c.pass ? L.pass : L.fail}.</span></li>)}
      </ul>
      {recovered?.note && checkIndex >= 0 && finding.name && (
        <p className="descent-reason"><b>{fill(L.whyPassed, { name: finding.name, check: `K${checkIndex + 1}` })}</b>{recovered.note}</p>
      )}
      <div className="descent-card-end">
        {closest && <p><span className="mono-label">{COPY.notebook.fields.closest}</span><a href={closest.url} target="_blank" rel="noreferrer">{closest.title}<Icon name="external" /><span className="sr"> ({L.newTab})</span></a>{closest.year && <small>{closest.year}</small>}</p>}
        <a className="more" href="#notebook" onClick={() => dispatchEvent(new CustomEvent("rabbithole:entry", { detail: { slug: "earworms" } }))}>{L.notebook}<i aria-hidden="true">›</i></a>
      </div>
    </article>
  );
}

export function Descent() {
  const uid = useId(), reduced = usePrefersReducedMotion(), awake = useAwake(), handheld = useHandheld();
  const [on, setOn] = useState(reduced ? C.steps.length - 1 : 0);
  const [auto, setAuto] = useState(!reduced);
  const box = useRef<HTMLDivElement>(null), tabs = useRef<HTMLDivElement>(null);
  const near = useInView(box), running = auto && !reduced && !handheld && on < C.steps.length - 1;
  const playing = running && near && awake;
  const stop = () => setAuto(false);
  const select = (i: number) => { stop(); setOn(i); };

  // On a phone the tabs scroll sideways: keep the open one in view without moving the page.
  useEffect(() => {
    const list = tabs.current, tab = list?.querySelector<HTMLElement>("[aria-selected=true]");
    if (list && tab && list.scrollWidth > list.clientWidth) list.scrollTo({ left: tab.offsetLeft - 20, behavior: reduced ? "auto" : "smooth" });
  }, [on, reduced, handheld]);

  const move = (e: KeyboardEvent) => {
    const by = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    const next = e.key === "Home" ? 0 : e.key === "End" ? C.steps.length - 1 : by ? (on + by + C.steps.length) % C.steps.length : -1;
    if (next < 0) return;
    e.preventDefault();
    select(next);
    tabs.current?.querySelectorAll<HTMLElement>("[role=tab]")[next]?.focus({ preventScroll: true });
  };
  const advance = () => {
    const next = (on + 1) % C.steps.length;
    select(next);
    const list = tabs.current;
    if (!list) return;
    // On a tall step the button is below the new explanation. Bring the selected tab back under the header.
    if (list.getBoundingClientRect().top < 64) {
      list.querySelectorAll<HTMLElement>("[role=tab]")[next]?.focus({ preventScroll: true });
      list.scrollIntoView({ block: "start" });
    }
  };
  const shows: ReactNode[] = [<Build />, <Search on={on === 1} live={playing} />, <Strike />, <Revise />, <Surface />];

  return (
    <Section id="how" depth={2} label={C.label} soil>
      <div className="descent-crust" aria-hidden="true"><LiveStrata rows={5} from={.02} to={.42} /></div>
      <Head align="left" title={C.h2} />
      <div className="descent-box bleed" ref={box} data-auto={running ? (playing ? "run" : "wait") : "off"} style={{ "--on": on, "--at": `${RUNGS[on]}%` } as CSSProperties}
        onPointerDown={stop} onKeyDown={stop} onPointerEnter={stop} onFocus={stop}>
        <div className="descent-steps" role="tablist" aria-label={L.steps} onKeyDown={move} ref={tabs}>
          <i className="descent-lit" aria-hidden="true"><i key={on} className="descent-fill" onAnimationEnd={() => { if (playing) setOn(on + 1); }} /></i>
          {C.steps.map((s, i) => (
            <button key={s.tab} type="button" role="tab" id={`${uid}-tab-${i}`} aria-selected={i === on} aria-controls={`${uid}-pane-${i}`} tabIndex={i === on ? 0 : -1} onClick={() => select(i)}>
              <span className="descent-num">{two(i + 1)}</span>{s.tab}
            </button>
          ))}
        </div>
        <p className="sr" role="status">{two(on + 1)} {C.steps[on].tab}. {C.steps[on].title.bold}</p>
        <div className="descent-stage">
          <div className="descent-ruler" aria-hidden="true">
            {C.steps.map((s, i) => <span key={s.tab} data-on={i === on} style={{ top: `${RUNGS[i]}%` }}>{two(i + 1)}</span>)}
            <i className="descent-digger" data-up={on === C.steps.length - 1}><Rabbit key={on === C.steps.length - 1 ? "up" : "down"} pose={on === C.steps.length - 1 ? "leaping" : "digging"} /></i>
          </div>
          {C.steps.map((s, i) => (
            <div key={s.tab} role="tabpanel" id={`${uid}-pane-${i}`} aria-labelledby={`${uid}-tab-${i}`} className="descent-pane" data-on={i === on} inert={i !== on}>
              <div className="descent-say">
                <p className="descent-label">[ <b>{two(i + 1)}</b> ]<span>{s.tab}</span></p>
                <Lede text={s.title} />
                <p className="descent-note">{sentences(s.note).map((line) => <span key={line}>{line} </span>)}</p>
              </div>
              <div className="descent-show">{shows[i]}</div>
            </div>
          ))}
          <p className="descent-nav">
            <button type="button" className="btn quiet" onClick={advance}>
              {on < C.steps.length - 1 ? fill(L.next, { step: C.steps[on + 1].tab }) : L.again}<Icon name={on < C.steps.length - 1 ? "arrow" : "repeat"} />
            </button>
          </p>
        </div>
      </div>
    </Section>
  );
}
