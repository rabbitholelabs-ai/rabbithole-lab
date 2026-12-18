// The recorded reports as a list: each one's question in the serif, and one quiet line with its kind, its field and
// how it came out, in words. The reports index shows all three; a report shows the others under "More from the record".
import { REPORTS } from "../content/copy.docs";
import { SPECIMENS } from "../content/specimens";
import { DOC, ideaTally } from "../content/study-markdown";
import { STUDIES, studyUrl } from "../content/study";
import { A } from "../nav";
import type { ReportSlug } from "../route";

type Entry = { slug: ReportSlug; href: string; question: string; line: string };

/** The earworm sample: a review with no experiment, shown by the run page. */
const SAMPLE = SPECIMENS.find((s) => s.slug === "earworms");

/** `numbers` adds each study's result number after its verdict word, as the old "More from the record" did. */
function entries(numbers: boolean): Entry[] {
  const all: Entry[] = STUDIES.map((study) => ({
    slug: study.slug,
    href: studyUrl(study),
    question: study.question ?? study.goal,
    line: `${DOC.kind} · ${study.field} · ${study.result.word}${numbers ? ` · ${study.result.number}` : ""}`,
  }));
  if (SAMPLE) all.push({ slug: "earworms", href: "/reports/earworms", question: SAMPLE.question, line: `${REPORTS.sample} · ${SAMPLE.field} · ${ideaTally(SAMPLE)}` });
  return REPORTS.order.flatMap((slug) => all.filter((entry) => entry.slug === slug));
}

/** `except` leaves out the report already open. */
export function ReportList({ except, label, numbers = false }: { except?: string; label: string; numbers?: boolean }) {
  return (
    <ul className="doc-entries" aria-label={label}>
      {entries(numbers).filter((entry) => entry.slug !== except).map((entry) => (
        <li key={entry.slug}>
          <A className="doc-entry" href={entry.href}>
            <span className="doc-entry-q">{entry.question}</span>
            <span className="doc-entry-line">{entry.line}</span>
          </A>
        </li>
      ))}
    </ul>
  );
}
