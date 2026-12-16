import { exampleRoute, fixturesEnabled } from "./example-route";
import { screenFailed } from "./screen-code";

// The public report has no guest session, private run list or realtime subscriptions.
// If the app's own code does not arrive, a screen says so rather than staying blank (src/screen-code.ts).
const example = exampleRoute(location.search, fixturesEnabled);
if (example) {
  import("./PublicExample").then(({ renderExample }) => renderExample(example), screenFailed);
} else {
  import("./main").catch(screenFailed);
  // A screen past the homepage has code of its own. Ask for it now, alongside the app, rather than after it.
  // A failure here stays quiet: the screen reports it when it opens.
  const quiet = () => {};
  const query = new URLSearchParams(location.search);
  if (query.has("run")) import("./RunPage").catch(quiet);
  else if (["dig", "ask", "start"].some((name) => query.has(name))) import("./inside").catch(quiet);
}
