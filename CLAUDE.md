@AGENTS.md

## Frontend work

Read the current design before front-end work: [`docs/superpowers/specs/2026-12-18-film-look-redesign-design.md`](docs/superpowers/specs/2026-12-18-film-look-redesign-design.md). The look is the launch film's: one dark page, one serif voice, one orange accent, thin lines, a lot of space and very few words. The brand kit is [`docs/brand.md`](docs/brand.md). The website is the investor-ready prototype of the complete product: it shows the experiment running and the results returning to the agent, without hedging labels.

The front end is `apps/web/` (Vite, React, hand-written CSS). Nothing outside it imports from it except the tests in `tests/web/` and the scripts in `scripts/` that read it (the browser journeys, `make-specimens.mjs`). Where things live, under `apps/web/src/`:

- **Screens:** one file per address in `routes/` (`Home`, `Investigation`, `Reports`, `Report`, `Start`, `Request`, `Run`, `Connect`, `Digs`, `Lab`, `SignIn`, `About`, `Talk`). Their larger parts sit beside them: the homepage's four sections in `home/` (`Hero` with `Ask`, `Lab` with `LabFigure` and its drawing in `home/lab/`, `Clients`, `EndCard`), the product screens' parts (request card, run page, connect and keys) in `app/`, the report and document parts in `docs/`.
- **Router:** `route.ts` says what an address names (`parse`), which paths the host sends to the app (`APP_PATHS`, mirrored in `vercel.json`) and where each old address goes (`legacy()`). `nav.tsx` moves between screens without a reload (`A`, `go`, `useRoute`). `main.tsx` picks the screen and its title. An address the app holds but cannot fill shows `ui/NotFound.tsx`; any other unknown address gets the static `404.html`, with status 404.
- **Look:** `styles/tokens.css` (the palette, the three families, sizes, space, motion), `styles/base.css` (the page and the shared class kit: `.page`, `.read`, `.display`, `.title`, `.lead`, `.rows`, `.btn`, `.btn-quiet`, `.link`, `.field`), then one stylesheet per screen, plus `ui/ui.css` (the shared chrome), `app/app.css` (the product screens' shared parts) and `motion/motion.css` (the animations). Shared chrome is `ui/` (`TopBar`, `Footer`, `Wordmark`, `NotFound`).
- **Animations:** `motion/` (`Burrow` behind the hero, `Ground` behind the end card, and the tools in `Drift`); the end card itself is `home/EndCard.tsx`, the lab figure `home/LabFigure.tsx`, drawn from the pure `home/lab/` (`forms.ts`, `scene.ts`, `render.ts`: a port of the art director's fractal discovery figure, six growth forms on curated seeds), as inline SVG (one fixed still) for the static frame and on a canvas when live. Its review hook (`window.__lab`, `data-form`) is development-only; nothing of it may ship.
- **Words:** `content/copy.home.ts`, `content/copy.app.ts` and `content/copy.docs.ts`. Recorded content: `content/study.ts` (the recorded studies), `content/specimens.ts` (generated extracts of real runs, `scripts/make-specimens.mjs`) and `content/study-markdown.ts` (a report's Markdown copy). Development fixtures are in `packages/fixtures`.
- **Helpers:** `lib/` (the screen-load guard `screen-code.ts` and `ScreenGuard.tsx`, which say so and offer a reload when a screen's code does not arrive; the shared hooks in `hooks.ts`; `focus.ts`).
- **API:** `api/` (the Supabase client, the research API client, run logic, agent connection).
- **Placeholders:** what is designed but not built or connected (accounts behind the access list at `/sign-in`, About, Talk to us and its `CONTACT_EMAIL`, ChatGPT in the agents row) is listed in [`docs/placeholders.md`](docs/placeholders.md); mark any new one there and in a comment at the code.
- **The static homepage:** the build draws the homepage into `index.html` (`static.tsx`, through the `rabbithole:static-frame` plugin in `vite.config.ts`), so the headline, the lead and the goal box are there before any script runs. Whatever the homepage shows at rest has to render without a browser; anything that needs one starts in an effect.

Rules:

- Colours and font families appear only in `styles/tokens.css`; everything else uses `var(--…)` (`tests/web/tokens.test.ts`). Lora 400 for headlines, Inter 400/500 for body and controls, IBM Plex Mono for numbers. No bold serif, no uppercase tracked labels.
- Two breakpoints, `640px` and `1024px`. Controls are at least 44px tall on touch widths; nothing scrolls sideways at 360px.
- One orange primary per screen. Orange otherwise only on results and the survivor.
- No cards, badges, pills, glows, shadows or gradients on panels. Groups are separated by space and one hairline. At most one small label per graphic, and no explanatory sub-lines.
- All motion stops under reduced motion and pauses off screen or in a hidden tab. Nothing is hidden waiting for an animation.
- Demos are built only from recorded studies; no measurement is invented.

Check the changed journey on a phone and desktop. Exercise keyboard input, a failed request and the next available action. Use the development report fixtures or mocked services for launch-related QA. The deployed pre-launch check validates a request and discovers agent tools without starting research.

Keep each product change in a reversible commit. The release plan includes the acceptance checks and restore procedure; its journey addresses predate the redesign (the current journeys are `scripts/check-browser.py`). [Prototype release plan](docs/superpowers/plans/2026-12-11-prototype-release.md)
