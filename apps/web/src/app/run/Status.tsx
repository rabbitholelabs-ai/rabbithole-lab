// The run's phases as words, and cancelling a dig. Ported from the old src/RunPage.tsx.
import { useEffect, useRef, useState } from "react";
import type { RunEvent, RunView } from "../../../../../packages/contracts/src/index.ts";
import { lastWorkingPhase, progress } from "../../api/runlogic";
import type { Source } from "./useRun";

/** One word per phase. The one in progress carries the breathing dot; one the run stopped at reads in coral. */
export function Steps({ run, events }: { run: RunView; events: RunEvent[] }) {
  const steps = progress(run, lastWorkingPhase(events));
  const word = { done: "done", now: "in progress", todo: "not started", skipped: "not needed", halted: "stopped here" };
  return (
    <div className="steps-wrap">
      <ol className="steps" aria-label="Research phases">
        {steps.map((s) => <li key={s.phase} data-state={s.state}>{s.state === "now" && <span className="working-dot" aria-hidden="true" />}{s.label}<span className="sr">, {word[s.state]}</span></li>)}
      </ol>
      <p className="muted mono">Cycle {run.cycle} of {run.limits.max_cycles}</p>
    </div>
  );
}

export function Cancel({ run, source, onDone }: { run: RunView; source: Source; onDone: (r: RunView) => void }) {
  const [asking, setAsking] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const yes = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (asking) yes.current?.focus(); }, [asking]);
  if (run.status === "cancelling") return <p className="muted">Cancelling. No new paid work will start.</p>;
  if (!asking) return <button type="button" className="btn-quiet" onClick={() => setAsking(true)}>Cancel dig</button>;
  const go = async () => {
    setBusy(true); setErr("");
    try { onDone(await source.cancel()); setAsking(false); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="confirm stack-3" role="group" aria-label="Confirm cancellation">
      <p>Stop this dig? No new paid work starts after this; calls already in flight may still be charged. A partial report is kept if there is useful evidence.</p>
      <div className="actions">
        <button ref={yes} type="button" className="btn-quiet danger" onClick={go} disabled={busy}>{busy ? "Cancelling" : "Yes, cancel the dig"}</button>
        <button type="button" className="btn-quiet" onClick={() => setAsking(false)}>Keep it running</button>
      </div>
      {err && <p className="problem" role="alert">{err}</p>}
    </div>
  );
}
