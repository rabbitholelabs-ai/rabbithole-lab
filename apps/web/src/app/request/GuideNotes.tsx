// Beside the guided start: the request as it is being drafted, from the goal and the answers so far.
// A failed guide leaves the visitor's own notes, with no unfinished loading lines.
import type { Turn } from "../../api/supabase";

export type Draft = { crumbs: [topic: string, ...answers: Turn[]]; writing: boolean; interrupted?: boolean };

const PARTS = ["Question", "Scope", "Sources and evidence depth", "Spending cap and cycles"];

export function GuideNotes({ crumbs: [topic, ...answers], writing, interrupted }: Draft) {
  if (interrupted) return (
    <article className="guide-notes stack-4" aria-labelledby="guide-topic">
      <p className="muted small">Your goal</p>
      <h2 id="guide-topic" className="serif guide-topic">{topic}</h2>
      {answers.length > 0 && <dl className="rows">{answers.map(({ q, a }, i) => <div key={i}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>}
      <p className="muted">No dig has started. If you write the request yourself, the question field will include your goal{answers.length > 0 && " and answers"}.</p>
    </article>
  );
  return (
    <article className="guide-notes stack-4" aria-busy={writing} data-writing={writing || undefined}>
      <p className="muted small">Research request, draft</p>
      <h2 className="serif guide-topic">{topic}</h2>
      {answers.map(({ a }, i) => <p key={i}>{a}</p>)}
      <dl className="rows blanks">
        {PARTS.map((part, i) => <div key={part}><dt>{part}</dt><dd><i style={{ width: `${88 - i * 9}%` }} /></dd></div>)}
      </dl>
    </article>
  );
}
