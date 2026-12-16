import { exampleRoute, fixturesEnabled } from "./example-route";

// The public report has no guest session, private run list or realtime subscriptions.
const example = exampleRoute(location.search, fixturesEnabled);
if (example) {
  void import("./PublicExample").then(({ renderExample }) => renderExample(example));
} else {
  void import("./main");
  // A screen past the homepage has code of its own. Ask for it now, alongside the app, rather than after it.
  const query = new URLSearchParams(location.search);
  if (query.has("run")) void import("./RunPage");
  else if (["dig", "ask", "start"].some((name) => query.has(name))) void import("./inside");
}
