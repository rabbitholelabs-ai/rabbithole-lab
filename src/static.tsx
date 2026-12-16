// The homepage as it stands before any script runs: the same components, drawn once to HTML when the site is built.
// vite.config.ts writes this into index.html, and src/main.tsx puts the live page in its place.
import { renderToStaticMarkup } from "react-dom/server";
import { Home } from "./Home";

const later = () => {};

/** The first frame: the finished page at rest, with an empty goal box and none of the visitor's own digs. */
export const frame = () => renderToStaticMarkup(<Home typed={{ text: "", note: "" }} labs={null} onStart={later} onDirect={later} />);
