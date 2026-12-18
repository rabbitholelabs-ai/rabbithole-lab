// Where a run comes from (the research API, or the local fixture data in development and private QA builds), and the
// polling that follows it: the run and its events while it is active, the report once it is terminal, then nothing.
import { useCallback, useEffect, useRef, useState } from "react";
import { type EventPage, isTerminal, type Report, type RunEvent, type RunView, type UsageSnapshot } from "../../../../../packages/contracts/src/index.ts";
import { RabbitholeError as ApiFailure } from "../../../../../packages/sdk-typescript/src/errors.ts";
import type { Result } from "../../api/client";
import { isActive, mergeEvents } from "../../api/runlogic";

export type Source = { getRun(): Promise<RunView>; events(after: number): Promise<EventPage>; result(): Promise<Result>; cancel(): Promise<RunView>; fixture: boolean };

// Private QA builds can explicitly enable the development fixtures.
export const fixturesEnabled = Boolean(import.meta.env?.DEV || import.meta.env?.VITE_RH_FIXTURES === "1");

async function apiSource(id: string): Promise<Source> {
  const { api } = await import("../../api/client");
  return { getRun: () => api.getRun(id), events: (a) => api.events(id, a), result: () => api.result(id), cancel: () => api.cancel(id), fixture: false };
}

async function fixtureSource(id: string, sample = false): Promise<Source> {
  const { fixture, isFixture } = await import("../../../../../packages/fixtures/src/fixtures.ts");
  if (!isFixture(id)) throw new ApiFailure({ code: "not_found", message: "No such fixture.", status: 404 });
  let cur = fixture(id), cancelling = false;
  if (sample && cur.report) {
    cur.run = { ...cur.run, run_id: "example-earworms" };
    cur.report = { ...cur.report, run_id: cur.run.run_id };
  }
  const wait = <T,>(x: T) => new Promise<T>((done) => setTimeout(done, 120, x));
  return {
    fixture: true,
    getRun: () => {
      if (cancelling) { cancelling = false; cur = fixture("fixture-cancelled"); cur.run = { ...cur.run, run_id: id }; }
      return wait(cur.run);
    },
    events: (after) => wait({ events: cur.events.filter((e) => e.id > after), next_cursor: Math.max(after, ...cur.events.map((e) => e.id)), done: isTerminal(cur.run.status) }),
    result: () => wait(cur.report ? { ready: true as const, report: cur.report, current_usage: cur.run.usage } : { ready: false as const, poll_after_seconds: 3 }),
    cancel: () => { if (!isActive(cur.run.status)) return wait(cur.run); cancelling = true; return wait({ ...cur.run, status: "cancelling" as const, poll_after_seconds: 1 }); },
  };
}

const wantsFixture = (id: string) => fixturesEnabled && id.startsWith("fixture");

type Data = { run: RunView | null; report: Report | null; usage: UsageSnapshot | null; events: RunEvent[]; missing: boolean; noReport: boolean; trouble: string };

// Poll the run and its events while it is active; fetch the report once it is terminal; then stop.
export function useRun(id: string, sample: boolean) {
  const empty: Data = { run: null, report: null, usage: null, events: [], missing: false, noReport: false, trouble: "" };
  const [d, setD] = useState<Data>(empty);
  const [src, setSrc] = useState<Source | null>(null);
  const kick = useRef<() => void>(() => {});
  useEffect(() => {
    let off = false, timer = 0, cursor = 0, haveReport = false, fails = 0;
    setD(empty);
    const later = (s: number) => { clearTimeout(timer); if (!off) timer = window.setTimeout(tick, Math.max(1, s) * 1000 * (document.hidden ? 3 : 1)); };
    let source: Source;
    async function tick() {
      try {
        const run = await source.getRun();
        if (off) return;
        setD((x) => ({ ...x, run, trouble: "" }));
        for (let pages = 0; pages < 5; pages++) {
          const page = await source.events(cursor);
          if (off) return;
          cursor = Math.max(cursor, page.next_cursor);
          if (page.events.length) setD((x) => ({ ...x, events: mergeEvents(x.events, page.events) }));
          if (!page.events.length || page.done) break;
        }
        fails = 0;
        if (!isTerminal(run.status)) return later(run.poll_after_seconds ?? 3);
        if (run.report_completeness !== "none" && !haveReport) {
          const r = await source.result();
          if (off) return;
          if (!r.ready) return r.poll_after_seconds === null ? setD((x) => ({ ...x, noReport: true })) : later(r.poll_after_seconds);
          haveReport = true;
          setD((x) => ({ ...x, report: r.report, usage: r.current_usage }));
        }
      } catch (e) {
        if (off) return;
        const f = e instanceof ApiFailure ? e : null;
        if (f && (f.code === "not_found" || f.code === "unauthorized")) return setD((x) => ({ ...x, missing: true }));
        fails++;
        setD((x) => ({ ...x, trouble: f?.message ?? "Lost touch with the lab. Retrying." }));
        later(Math.min(60, 5 * 2 ** Math.min(fails, 4)));
      }
    }
    const load = sample ? fixtureSource("fixture", true) : wantsFixture(id) ? fixtureSource(id) : apiSource(id);
    load.then((s) => { if (off) return; source = s; setSrc(s); kick.current = () => later(0.3); tick(); })
      .catch(() => { if (!off) setD((x) => ({ ...x, missing: true })); });
    return () => { off = true; clearTimeout(timer); };
  }, [id, sample]);
  return { ...d, source: src, kick: useCallback(() => {
    setD((x) => x.run ? x : { ...x, trouble: "" });
    kick.current();
  }, []) };
}
