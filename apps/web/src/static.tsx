// The homepage as it stands before any script runs: the same components, drawn once to HTML when the site is built.
// vite.config.ts writes this into index.html, and src/main.tsx puts the live page in its place.
import { renderToStaticMarkup } from "react-dom/server";
import { Home } from "./routes/Home";

/** The first frame: the finished page at rest, with an empty goal box. */
export const frame = () => renderToStaticMarkup(<Home />);
