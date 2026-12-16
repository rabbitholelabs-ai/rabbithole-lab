// The replay under the hero: one investigation, from the goal to the result, drawn as a cross-section of the ground.
// Above ground is the agent's chat. Underground is Rabbithole's lab. Deeper is its own hardware.
// At rest, before JavaScript and under reduced motion, the whole cross-section is drawn finished. Playing it hides what
// has not happened yet and brings in each beat under its caption. Nothing moves until the visitor presses play.
import { useEffect, useRef, useState } from "react";
import { Icon } from "../brand/icons";
import { Rabbit } from "../Rabbit";
import { TOOLS } from "../tools";
import { COPY } from "./copy";
import { Ground } from "./Ground";
import { Instrument } from "./Instrument";
import { Call, Checks, Example, fill, History, historyLine, Methods, QuestionCard, ResultCard, RunItem, Say } from "./parts";
import { Chip, useAwake, useInView, usePrefersReducedMotion, Window } from "./primitives";
import { ENCRYPTED, reviewOf, studyUrl } from "./study";
import "./stage.css";

const S = COPY.stage, P = COPY.parts;
const study = ENCRYPTED, review = reviewOf(study);
const TICK = 500;
// How long each beat holds, in ticks of half a second: 38 seconds from the goal to the result.
const HOLD = [9, 12, 10, 10, 9, 16, 10] as const;
const START = HOLD.map((_, i) => HOLD.slice(0, i).reduce((sum, n) => sum + n, 0));
const END = START[HOLD.length - 1] + HOLD[HOLD.length - 1];
// The tick of the dig on which the surviving idea arrives. If the replay is playing, its rabbit leaps then, once.
const SURVIVES = 9;
export const REPLAY_SECONDS = (END * TICK) / 1000;
// Keys that scroll the page, unless the focused field or button uses them itself.
const SCROLL_KEYS = new Set(["PageUp", "PageDown", "ArrowUp", "ArrowDown", "Home", "End", " "]);
/** Scrolls beat `i` on screen, no further than it takes. */
const bring = (i: number, reduced: boolean) =>
  document.getElementById(`stage-${S.beats[i].id}`)?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });

const BlockHead = ({ i, place }: { i: number; place?: string }) => (
  <h3 className="sb-head">{place && <em>{place}</em>}<b>{i + 1}</b><span>{S.beats[i].name}</span></h3>
);
/** What travels between the chat and the lab, and which way. */
const Shaft = ({ id, carries, up, on, live, children }: { id: string; carries: string; up?: boolean; on: boolean; live: boolean; children?: React.ReactNode }) => (
  <p className={`shaft s-${id}`} data-up={up || undefined} data-on={on} data-live={live || undefined}><span>{carries}</span><i aria-hidden="true" />{children}</p>
);

/** `watch` counts presses of "Watch one investigation" in the hero: each one plays the replay from the start. */
export function Stage({ watch = 0 }: { watch?: number }) {
  const [tick, setTick] = useState<number | null>(null); // null is the finished cross-section
  const [playing, setPlaying] = useState(false);
  const [played, setPlayed] = useState(false);
  const root = useRef<HTMLElement>(null);
  const follow = useRef(false);
  const reduced = usePrefersReducedMotion(), awake = useAwake(), seen = useInView(root);

  useEffect(() => {
    if (!playing || !seen || !awake || reduced) return;
    const timer = setInterval(() => setTick((t) => (t ?? -1) + 1), TICK);
    return () => clearInterval(timer);
  }, [playing, seen, awake, reduced]);
  useEffect(() => {
    if (tick !== null && tick >= END) { setTick(null); setPlaying(false); setPlayed(true); }
  }, [tick]);
  useEffect(() => { if (reduced) setPlaying(false); }, [reduced]);
  useEffect(() => {
    if (!watch) return;
    follow.current = true;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) setTick(HOLD[0] - 1);
    else { setTick(0); setPlaying(true); }
  }, [watch]);

  const found = tick === null ? -1 : HOLD.findIndex((_, i) => tick < START[i] + HOLD[i]);
  const at = found < 0 ? null : found;
  const sub = at === null || tick === null ? 0 : tick - START[at];
  const state = (i: number) => (at === null ? "rest" : i < at ? "past" : i === at ? "now" : reduced ? "past" : "later");
  const on = (i: number, step = 0) => at === null || reduced || i < at || (i === at && sub >= step);
  const live = (i: number, step = 0) => playing && at === i && sub >= step;
  const launch = at === null || at >= 6 ? "done" : at > 3 || (at === 3 && sub >= 6) ? "running" : "ready";
  // The survivor's rabbit leaps when the replay plays up to it, once each time. Shown any other way (at rest, by a step
  // chosen by hand, or already there when play is pressed), it rests.
  const [leap, setLeap] = useState(false);
  const reached = at !== null && on(1, SURVIVES), leaping = live(1, SURVIVES), was = useRef(reached);
  useEffect(() => { if (!reached) setLeap(false); else if (leaping && !was.current) setLeap(true); was.current = reached; }, [reached, leaping]);
  // Paused by the visitor, it lands at once rather than hanging in the air while they choose another step.
  useEffect(() => { if (!playing) setLeap(false); }, [playing]);

  // While it plays, keep the beat on screen: the cross-section is taller than a phone, and often taller than a laptop.
  useEffect(() => {
    if (at === null || !follow.current) return;
    bring(at, reduced);
  }, [at, reduced]);
  // Once the visitor moves the page themselves (a touch that moves, the wheel or a scrolling key), the page is theirs:
  // the replay plays on but stops bringing its beat back on screen, until Watch, Play or a step is pressed again.
  useEffect(() => {
    const stop = () => { follow.current = false; };
    const key = (e: KeyboardEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (e.defaultPrevented || !SCROLL_KEYS.has(e.key) || el?.closest("input,textarea,select,[contenteditable]") || (e.key === " " && el?.closest("button,a,summary"))) return;
      stop();
    };
    addEventListener("touchmove", stop, { passive: true });
    addEventListener("wheel", stop, { passive: true });
    addEventListener("keydown", key);
    return () => { removeEventListener("touchmove", stop); removeEventListener("wheel", stop); removeEventListener("keydown", key); };
  }, []);

  const toggle = () => {
    follow.current = true;
    if (reduced) { setTick(at === null ? HOLD[0] - 1 : at === HOLD.length - 1 ? null : START[at + 1] + HOLD[at + 1] - 1); return; }
    if (playing) { setPlaying(false); return; }
    if (tick === null) setTick(0);
    setPlaying(true);
  };
  // A step's button brings its beat on screen. The beat already showing keeps `at` as it is, so the effect above
  // would not run for it: bring it here.
  const jump = (i: number) => { follow.current = true; if (i === at) bring(i, reduced); setTick(playing ? START[i] : START[i] + HOLD[i] - 1); };
  const label = reduced ? S.next : playing ? S.pause : tick === null && played ? S.again : S.play;
  // A phone has room for one word beside the seven steps.
  const short = label === S.play ? S.playShort : label === S.next ? S.nextShort : label;

  return (
    <section id="replay" ref={root} tabIndex={-1} className="sec stage" aria-label={S.label} data-moving={(playing && seen && awake && !reduced) || undefined}>
      <div className="in">
        <h2 className="sr">{S.label}</h2>
        <Window title={fill(S.window, { name: study.name })} state={study.field}>
          <div className="stage-map" data-playing={at !== null && !reduced}>
            <div className="band" data-band="surface" aria-hidden="true" />
            {/* A few grains keep changing: about as many a turn, for the band's size, as in the footer. */}
            <div className="band" data-band="soil" aria-hidden="true"><Ground rows={24} from={.2} to={.6} grains={[2, 5]} /></div>
            <div className="band" data-band="deep" aria-hidden="true"><Ground rows={36} from={.6} to={1} grains={[3, 7]} /></div>
            <p className="band-label tag" data-band="surface">{S.surface}</p>
            <p className="band-label tag on-soil" data-band="soil">{S.soil}</p>
            <p className="band-label tag on-soil" data-band="deep">{S.deep}</p>

            <div id="stage-goal" className="sb b-goal" data-state={state(0)}>
              <BlockHead i={0} place={S.surface} />
              <Say who="you"><p data-on={on(0, 1)}>{study.goal}</p></Say>
              <div data-on={on(0, 4)}><Say who="agent"><p>{P.calls}</p><Call carries={P.sends.goal} /></Say></div>
            </div>
            <Shaft id="goal" carries={P.sends.goal} on={on(0, 6)} live={live(0, 6)} />

            <div id="stage-dig" className="sb b-dig on-soil" data-state={state(1)}>
              <BlockHead i={1} place={S.soil} />
              <p className="dig-team" data-on={on(1, 1)}>
                <span className="diggers" aria-hidden="true">{TOOLS.slice(0, 3).map((t) => <span key={t.id}><Rabbit pose="digging" /><Instrument id={t.id} /></span>)}</span>
                <span>{study.searches === null ? fill(P.reviewedSources, { sources: study.sources }) : fill(P.reviewed, { sources: study.sources, searches: study.searches })}</span>
              </p>
              <ul className="dig-ideas">
                {review?.ideas.map((idea, k) => {
                  const survived = idea.status === "survived";
                  return [
                    <li key={idea.id} className={`idea ${survived ? "survived" : "struck"}`} data-on={on(1, survived ? SURVIVES : 3)} data-leap={(survived && leap) || undefined}>
                      <Rabbit pose={survived ? "leaping" : "asleep"} /><b>{idea.name}</b><Chip kind={survived ? "pass" : "fail"}>{survived ? P.survived : P.struck}</Chip>
                    </li>,
                    k === 0 && review.lessons[0] && <li key="lesson" className="lesson" data-on={on(1, 6)}><span className="tag">{P.lesson}</span><p>{review.lessons[0]}</p></li>,
                  ];
                })}
              </ul>
            </div>
            <Shaft id="question" carries={P.sends.question} up on={on(2)} live={live(2)} />

            <div id="stage-question" className="sb b-question" data-state={state(2)}>
              <BlockHead i={2} place={S.surface} />
              <QuestionCard study={study}>
                <div data-on={on(2, 3)}><Example study={study} /></div>
                <div data-on={on(2, 6)}><Checks study={study} /></div>
              </QuestionCard>
            </div>

            <div id="stage-launch" className="sb b-launch" data-state={state(3)}>
              <BlockHead i={3} />
              <div className="proposed"><p className="tag">{P.proposed}</p><p>{study.plan}</p></div>
              <ul className="caps" data-on={on(3, 2)}>
                <li><span>{P.budget}</span><b><Icon name="check" />{P.approved}</b></li>
                <li><span>{P.hours}</span><b><Icon name="check" />{P.approved}</b></li>
              </ul>
              <p className="launcher" data-on={on(3, 4)} data-launch={launch}>
                <span className="btn">{P.launch}</span>
                <span className="launcher-state" data-on={launch !== "ready"}>{launch === "running" ? <><i aria-hidden="true" />{P.running}</> : <><Icon name="check" />{P.launched}</>}</span>
              </p>
              <p className="one-click" data-on={on(3, 7)}>{P.oneClick}</p>
            </div>
            <Shaft id="launch" carries={P.sends.launch} on={on(3, 7)} live={live(3, 7)} />

            <div id="stage-methods" className="sb b-methods on-soil" data-state={state(4)}>
              <BlockHead i={4} place={S.deep} />
              <Methods study={study} on={(step) => on(4, 1 + step * 2)} />
            </div>

            <div id="stage-runs" className="sb b-runs on-soil" data-state={state(5)}>
              <BlockHead i={5} />
              <ol className="runs">
                {study.runs.map((run, k) => <RunItem key={run.n} run={run} study={study} head={on(5, 1 + k * 5)} slip={on(5, 3 + k * 5)} share={on(5, 1 + k * 5) ? 1 : 0} />)}
              </ol>
              <p className="stops" data-on={on(5, 15)}><Icon name="check" />{P.stops}</p>
            </div>
            <p className="stage-wait on-soil" data-on={on(5)}><Icon name="clock" /><span>{historyLine(study)}</span></p>
            <Shaft id="result" carries={P.sends.result} up on={on(6)} live={live(6)} />

            <div id="stage-return" className="sb b-result" data-state={state(6)}>
              <BlockHead i={6} place={S.surface} />
              <div data-on={on(6, 2)}><ResultCard study={study} checks={false} /></div>
              <div data-on={on(6, 5)}><History study={study} line={false} /></div>
              <a className="more" href={studyUrl(study)} data-on={on(6, 7)}>{P.report}<i aria-hidden="true">›</i></a>
            </div>
          </div>

          <div className="stage-bar" style={{ ["--done" as string]: tick === null ? 0 : (tick + 1) / END }}>
            <button type="button" className="stage-play" aria-label={label} onClick={toggle}>
              <svg viewBox="0 0 16 16" aria-hidden="true">{playing ? <path d="M4 3h3v10H4zM9 3h3v10H9z" /> : <path d="M4 2.500 13 8l-9 5.500z" />}</svg>
              <span className="stage-play-long">{label}</span><span className="stage-play-short">{short}</span>
            </button>
            <p className="stage-caption" aria-live="polite">
              <b className="tag">{at === null ? S.whole : fill(S.step, { n: at + 1, of: S.beats.length, name: S.beats[at].name })}</b>
              <span>{at === null ? S.rest : fill(S.beats[at].caption, { searches: study.searches ?? "", sources: study.sources })}</span>
            </p>
            <ol className="stage-beats" aria-label={S.beatsLabel}>
              {S.beats.map((beat, i) => (
                <li key={beat.id}><button type="button" aria-current={at === i ? "step" : undefined} aria-label={fill(S.beat, { n: i + 1, name: beat.name })} title={beat.name} onClick={() => jump(i)}><b>{i + 1}</b></button></li>
              ))}
            </ol>
          </div>
        </Window>
      </div>
    </section>
  );
}
