// The record: what one investigation leaves behind. The report, with its run history, and the notebook page for the
// hypothesis that survived review, with the result of the experiment on it. The visitor signs the page on its own
// signature line and keeps a Markdown copy, which also holds what the page has no room for.
import { type FormEvent, useEffect, useId, useState } from "react";
import { Icon } from "../brand/icons";
import { EARWORM_EXAMPLE_URL } from "../example-route";
import { Rabbit } from "../Rabbit";
import { COPY } from "./copy";
import { notebookMarkdown, PAGE, reviewTally } from "./notebook-entry";
import { chipKind, fill, History } from "./parts";
import { Chip, Head, More, Section } from "./primitives";
import { save } from "./save";
import type { Specimen } from "./specimens";
import { studyUrl } from "./study";
import "./record.css";

const C = COPY.record, F = C.fields, A = C.actions;
const STORE = "rh-notebook-name", MAX = 60;
const longDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** A long name is written smaller, in steps of the type scale, so it stays on the line. */
const hand = (name: string) => (name.length > 54 ? 3 : name.length > 44 ? 4 : name.length > 32 ? 5 : name.length > 20 ? 6 : 7);

// Storage can be switched off or full. Then the name simply lasts for this visit.
const recall = () => { try { return (localStorage.getItem(STORE) ?? "").slice(0, MAX); } catch { return ""; } };
const remember = (name: string) => { try { if (name) localStorage.setItem(STORE, name); else localStorage.removeItem(STORE); } catch { /* nothing to do */ } };

// The signature line is the only thing set in Caveat (record.css). Its face is asked for once the line comes within a
// screen or two, so a visit that never reaches the record does not download it. Until it arrives, --hand's fallback writes.
const HAND = "https://fonts.googleapis.com/css2?family=Caveat:wght@500..700&display=swap";
function useHand(id: string) {
  useEffect(() => {
    const line = document.getElementById(id);
    if (!line || document.querySelector(`link[href="${HAND}"]`)) return;
    const near = new IntersectionObserver((seen) => {
      if (!seen.some((entry) => entry.isIntersecting)) return;
      near.disconnect();
      const face = document.createElement("link");
      face.rel = "stylesheet";
      face.href = HAND;
      document.head.append(face);
    }, { rootMargin: "1500px 0px" });
    near.observe(line);
    return () => near.disconnect();
  }, [id]);
}

/** The earlier paper: its title, linked when there is a link, and its year. The last word, the arrow and the year never part. */
function Prior({ work }: { work: NonNullable<Specimen["survivor"]["closest"]> }) {
  const cut = work.title.lastIndexOf(" ") + 1;
  const title = <>{work.title.slice(0, cut)}<span className="rec-tail">{work.title.slice(cut)}{work.url && <Icon name="external" />}{work.year && <span className="rec-year">{work.year}</span>}</span></>;
  return work.url ? <a href={work.url} target="_blank" rel="noreferrer">{title}</a> : title;
}

export function Record() {
  const { study, entry } = PAGE, s = entry.survivor, r = study.result;
  const uid = useId(), field = `${uid}-name`, help = `${uid}-help`, form = `${uid}-form`;
  useHand(field);
  const [name, setName] = useState(recall), [status, setStatus] = useState<"" | "started" | "failed">("");
  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => setStatus(""), 3500);
    return () => clearTimeout(t);
  }, [status]);
  const write = (value: string) => { setName(value); remember(value.trim()); setStatus(""); };
  const download = (event: FormEvent) => {
    event.preventDefault();
    try {
      save(`rabbithole-entry-${entry.slug}.md`, notebookMarkdown(PAGE, name));
      setStatus("started");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <Section id="record" depth={5} label={C.label} className="rec">
      <div className="rec-layout">
        <div className="rec-side">
          <Head title={C.h2} lede={C.sub} id="get-title" />
          <div className="rec-report">
            <h3>{C.reportTitle}</h3>
            <p className="rec-holds">{C.reportBody}</p>
            <History study={study} />
            <p className="rec-links"><More href={studyUrl(study)}>{C.reports.featured}</More><More href={EARWORM_EXAMPLE_URL}>{C.reports.sample}</More></p>
          </div>
        </div>

        <div className="rec-page">
          <div className="rec-desk">
            <article className="rec-sheet" aria-label={C.page}>
              <span className="rec-holes" aria-hidden="true"><i /><i /><i /></span>
              <div className="rec-top">
                <dl className="rec-meta">
                  <div><dt>{F.entry}</dt><dd>{s.id}</dd></div>
                  <div><dt className="sr">{F.field}</dt><dd>{entry.field}</dd></div>
                  <div><dt className="sr">{F.ran}</dt><dd><time dateTime={entry.ranOn}>{longDate(entry.ranOn)}</time></dd></div>
                </dl>
                <p className="rec-q"><span className="rec-h">{F.question}</span> {study.question ?? entry.question}</p>
                <p className="rec-seal"><Icon name="survive" flat /><b>{C.stamp.title}</b><span>{fill(C.stamp.checks, reviewTally(entry))}</span></p>
              </div>
              <h3 className="rec-claim"><span className="rec-h">{F.hypothesis} · {s.name}</span>{s.claim}</h3>
              {s.closest && <p className="rec-prior"><span className="rec-h">{F.closest}</span> <Prior work={s.closest} /></p>}
              <div className="rec-result" data-verdict={r.verdict}>
                <h4 className="rec-h">{F.result}</h4>
                <p className="rec-number">{r.number}</p>
                <p className="rec-measure"><b>{r.measure}</b><span>{r.target}</span></p>
                <Chip kind={chipKind(r.verdict)}>{r.word}</Chip>
              </div>
              <form id={form} className="rec-sign" onSubmit={download}>
                <label className="rec-by" htmlFor={field}>
                  <span className="rec-h">{C.sign}</span>
                  <span className="rec-line">
                    <Icon name="pen" />
                    <input
                      id={field} type="text" autoComplete="name" autoCapitalize="words" spellCheck={false} maxLength={MAX} dir="auto" enterKeyHint="done"
                      placeholder={C.namePlaceholder} aria-describedby={help} data-size={hand(name)} value={name} onChange={(e) => write(e.target.value)}
                      /* The keyboard's Done key (Enter) closes the keyboard; only the Download button saves the file. */
                      onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur(); } }}
                    />
                  </span>
                </label>
                <p className="rec-imprint" aria-hidden="true"><Rabbit />{COPY.nav.brand}</p>
              </form>
            </article>
          </div>
          <div className="rec-keep">
            <button type="submit" form={form} className="btn" aria-label={A.download}>
              <Icon name={status === "started" ? "check" : "notebook"} flat />
              {/* Both labels share one cell, so the button keeps its width when the label changes. */}
              <span className="swap"><span data-on={status !== "started"}>{A.download}</span><span data-on={status === "started"}>{A.started}</span></span>
            </button>
            <p className="rec-help" id={help}>{status === "failed" ? <b>{A.failed}</b> : C.nameHelper}</p>
            <span className="sr" role="status">{status === "started" ? A.started : status === "failed" ? A.failed : ""}</span>
          </div>
        </div>
      </div>
    </Section>
  );
}
