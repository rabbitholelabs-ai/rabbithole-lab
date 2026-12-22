// The Technical Library's posts, newest first, as the index and a post's end show them. Every fact comes from the
// recorded study (study.ts); the words around them come from copy.docs.ts (REPORTS). No post carries a date or a
// byline: the record holds neither. Plain TypeScript, so node can read it in a test.
import { REPORTS } from "./copy.docs.ts";
import { STUDIES, type Study, studyUrl, totalHours } from "./study.ts";

/** What kind of work a post is. Only studies are published so far; the other kinds have their words ready. */
export type Kind = keyof typeof REPORTS.kinds;

export type Post = {
  slug: string;
  kind: Kind;
  href: string;
  title: string;
  field: string;
  /** A study's result: its number, what it measures, and the verdict in words. */
  outcome: { number: string; measure: string; word: string } | null;
  /** A study's counts, one piece each, where its record holds them. */
  counts: readonly string[] | null;
};

const fill = (text: string, n: number | string) => text.replace("{n}", String(n));

/** A study's counts, for one line: sources, searches, runs and compute, then what it was tested across. Only what its
    record holds. */
export function countsPieces(study: Study): string[] {
  const ran = study.runs.length > 0;
  return [
    fill(REPORTS.counts.sources, study.sources),
    study.searches !== null && fill(REPORTS.counts.searches, study.searches),
    ran && fill(REPORTS.counts.runs, study.runs.length),
    ran && totalHours(study),
    study.sample !== null && fill(REPORTS.counts.sample, study.sample),
  ].filter((piece): piece is string => Boolean(piece));
}

/** The same counts as one line of text: "61 sources · 12 searches · 3 runs · 19 to 20 hours". */
export const countsLine = (study: Study) => countsPieces(study).join(" · ");

export const studyPost = (study: Study): Post => ({
  slug: study.slug,
  kind: "study",
  href: studyUrl(study),
  title: study.question ?? study.goal,
  field: study.field,
  outcome: { number: study.result.number, measure: study.result.measure, word: study.result.word },
  counts: countsPieces(study),
});

/** The listed posts, newest first (REPORTS.order). */
export const POSTS: readonly Post[] = REPORTS.order.flatMap((slug) => {
  const study = STUDIES.find((s) => s.slug === slug);
  return study ? [studyPost(study)] : [];
});

/** The post a reader goes on to from `slug`: the next older listed post, or, from a post that is not listed, the newest
    one. Null when there is none. */
export function nextPost(slug: string): Post | null {
  const at = POSTS.findIndex((post) => post.slug === slug);
  if (at < 0) return POSTS[0] ?? null;
  return POSTS[at + 1] ?? null;
}
