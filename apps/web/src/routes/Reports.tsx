// /library: the Technical Library. The newest post leads the page as its second statement (its title in the large
// serif, its result as the one orange, its counts in one mono line); older posts hang below it as rows. One thin line,
// the film's, enters from the left edge, bends down beside the posts and ends in a dot at the newest one's result, with
// one dot per older post. It draws itself once on arrival, and is simply there under reduced motion.
// The line is drawn in CSS around the posts (styles/library.css); the arrival is two covers that withdraw.
import { useState } from "react";
import { REPORTS } from "../content/copy.docs";
import { type Post, POSTS } from "../content/library";
import { Counts } from "../docs/Counts";
import { A } from "../nav";
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";
import "../styles/docs.css";
import "../styles/library.css";

/** "Study · Cryptography". */
const Kind = ({ post }: { post: Post }) => (
  <p className="lib-kind">{REPORTS.kinds[post.kind]}<span className="lib-dot" aria-hidden="true">·</span><span className="sr">, </span>{post.field}</p>
);

function Lead({ post, more }: { post: Post; more: boolean }) {
  return (
    <article className="lib-lead" data-more={more || undefined} aria-labelledby={`post-${post.slug}`}>
      <Kind post={post} />
      <h2 id={`post-${post.slug}`} className="lib-lead-title"><A href={post.href}>{post.title}</A></h2>
      {post.outcome && (
        <p className="lib-outcome">
          <span className="lib-number">{post.outcome.number}</span>{" "}
          <span className="lib-measure">{post.outcome.measure} <span className="muted">· {post.outcome.word}</span></span>
        </p>
      )}
      {post.counts && <p className="lib-counts"><Counts pieces={post.counts} /></p>}
      <p className="lib-read"><A className="link" href={post.href}>{REPORTS.read[post.kind]}</A></p>
    </article>
  );
}

function Row({ post }: { post: Post }) {
  return (
    <li className="lib-row">
      <A className="lib-row-link" href={post.href}>
        <Kind post={post} />
        <span className="lib-row-title">{post.title}</span>
        {post.outcome && <span className="lib-row-outcome"><span className="lib-row-number">{post.outcome.number}</span> {post.outcome.measure} · {post.outcome.word}</span>}
      </A>
    </li>
  );
}

const stillByChoice = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Reports() {
  const [lead, ...rest] = POSTS;
  // The covers that draw the line are there only for the first arrival, and never under reduced motion.
  const [drawing, setDrawing] = useState(() => !stillByChoice());
  return (
    <>
      <TopBar />
      <main id="main" className="page lib">
        <div className="lib-col">
          <header className="lib-head">
            <h1 className="display">{REPORTS.title}</h1>
            <p className="lead">{REPORTS.lead}</p>
          </header>
          {lead && (
            <section className="lib-posts" aria-label={REPORTS.listLabel}>
              <span className="lib-in" aria-hidden="true" />
              <span className="lib-turn" aria-hidden="true" />
              <Lead post={lead} more={rest.length > 0} />
              {rest.length > 0 && <ol className="lib-rows">{rest.map((post) => <Row key={post.slug} post={post} />)}</ol>}
              {drawing && (
                <>
                  <span className="lib-cover lib-cover-in" aria-hidden="true" />
                  <span className="lib-cover lib-cover-down" aria-hidden="true" onAnimationEnd={() => setDrawing(false)} />
                </>
              )}
            </section>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
