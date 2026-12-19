// The proposed test is something to launch: two caps and one button. A launch is accepted and queued, and the block
// holds only that: its caps and when it joined the queue. A full run with results is watched on a recorded study.
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import { dollars, type Launch, type LaunchForm, launchForm, launchKey, LAUNCH_HINT, LAUNCH_MAX, LAUNCH_STUDY, type LaunchProblem, parseLaunch, queueLaunch, validateLaunch } from "../../api/runlogic";
import { A } from "../../nav";
import { when } from "./parts";

// A launch is kept in this browser, one per run, so a reload shows the same block. Where storage is refused it lasts for the visit.
const storedLaunch = (runId: string): Launch | null => { try { return parseLaunch(localStorage.getItem(launchKey(runId))); } catch { return null; } };
const keepLaunch = (runId: string, launch: Launch | null) => {
  try { if (launch) localStorage.setItem(launchKey(runId), JSON.stringify(launch)); else localStorage.removeItem(launchKey(runId)); } catch { /* kept for this visit only */ }
};

export function LaunchCard({ runId }: { runId: string }) {
  const [queued, setQueued] = useState<Launch | null>(() => storedLaunch(runId));
  const [form, setForm] = useState<LaunchForm>(() => launchForm(queued));
  const [problem, setProblem] = useState<LaunchProblem | null>(null);
  const budget = useRef<HTMLInputElement>(null), hours = useRef<HTMLInputElement>(null), title = useRef<HTMLHeadingElement>(null);
  // After Launch or Withdraw the keyboard lands on what took the button's place: the queued block's title, or the first field.
  const moved = useRef(false);
  useEffect(() => { if (!moved.current) return; moved.current = false; (queued ? title : budget).current?.focus(); }, [queued]);

  // A number field holding text that is not a number reports an empty value. It is checked as what it is: not a number.
  const typed = (el: HTMLInputElement | null, value: string) => el?.validity.badInput ? "?" : value;
  const check = (f: LaunchForm) => validateLaunch({ budget: typed(budget.current, f.budget), hours: typed(hours.current, f.hours) });
  const edit = (field: keyof LaunchForm) => (e: ChangeEvent<HTMLInputElement>) => {
    const next = { ...form, [field]: e.target.value };
    setForm(next);
    if (problem) { const again = check(next); setProblem(again.ok ? null : again); }
  };
  const launch = (e: FormEvent) => {
    e.preventDefault();
    const caps = check(form);
    if (!caps.ok) { setProblem(caps); (caps.budget ? budget : hours).current?.focus(); return; }
    const next = queueLaunch(caps, new Date());
    keepLaunch(runId, next); moved.current = true; setProblem(null); setQueued(next);
  };
  const withdraw = () => { keepLaunch(runId, null); moved.current = true; setForm(launchForm(queued)); setQueued(null); };

  if (queued) return (
    <div className="launch stack-4" role="group" aria-labelledby="rp-launch">
      <h3 id="rp-launch" className="serif launch-title" ref={title} tabIndex={-1}>Queued</h3>
      <p>This test is queued with the caps you approved.</p>
      <dl className="rows">
        <div><dt>Budget</dt><dd className="mono">{dollars(queued.budget_usd)}</dd></div>
        <div><dt>Compute hours</dt><dd className="mono">{queued.compute_hours.toLocaleString("en-US")}</dd></div>
        <div><dt>Since</dt><dd><time dateTime={queued.queued_at}>{when(queued.queued_at)}</time></dd></div>
      </dl>
      <div className="actions">
        <A className="link" href={LAUNCH_STUDY.href}>{LAUNCH_STUDY.label}</A>
        <button type="button" className="btn-quiet" onClick={withdraw}>Withdraw</button>
      </div>
    </div>
  );
  const says = problem ? "rp-launch-problem" : "rp-launch-hint";
  return (
    <div className="launch" role="group" aria-labelledby="rp-launch">
      <form className="stack-4" noValidate onSubmit={launch}>
        <div className="stack-2">
          <h3 id="rp-launch" className="serif launch-title">Launch this test</h3>
          <p>You approve a budget and compute hours. That is all Rabbithole asks.</p>
        </div>
        <div className="launch-fields">
          <label className="launch-field">
            <span>Budget<span className="sr"> in US dollars</span></span>
            <span className="launch-input">
              <i aria-hidden="true">$</i>
              <input ref={budget} className="field mono" name="budget" type="number" inputMode="decimal" min="0.01" max={LAUNCH_MAX.budget_usd} step="any" autoComplete="off"
                value={form.budget} onChange={edit("budget")} aria-invalid={problem?.budget || undefined} aria-describedby={says} />
            </span>
          </label>
          <label className="launch-field">
            <span>Compute hours<span className="sr">, in whole hours</span></span>
            <span className="launch-input">
              <input ref={hours} className="field mono" name="hours" type="number" inputMode="numeric" min="1" max={LAUNCH_MAX.compute_hours} step="1" autoComplete="off"
                value={form.hours} onChange={edit("hours")} aria-invalid={problem?.hours || undefined} aria-describedby={says} />
              <i aria-hidden="true">hours</i>
            </span>
          </label>
        </div>
        {/* The hint and a problem share one place, so the block keeps its height when one replaces the other. */}
        <div className="launch-says">
          <p id="rp-launch-hint" className="hint" data-off={problem ? true : undefined}>{LAUNCH_HINT}</p>
          <p id="rp-launch-problem" className="problem" role="alert">{problem?.message}</p>
        </div>
        <div><button type="submit" className="btn">Launch</button></div>
      </form>
    </div>
  );
}
