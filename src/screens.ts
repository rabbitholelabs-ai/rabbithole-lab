/** The query names that open a screen other than the homepage: a report (`example`, `run`), a lab (`dig`),
    the request card (`ask`) and the guided start (`start`). index.html arrives with the homepage already drawn,
    and the build (vite.config.ts) clears it for these before anything is painted. tests/web/delivery.test.ts keeps
    this list in step with the routes in src/entry.ts and src/main.tsx. */
export const SCREEN_PARAMS = ["example", "run", "dig", "ask", "start"] as const;
