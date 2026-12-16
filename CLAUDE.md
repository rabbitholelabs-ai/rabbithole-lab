@AGENTS.md

## Frontend work

Read the current brief before front-end work: [`docs/superpowers/specs/2026-12-13-story-and-polish-brief.md`](docs/superpowers/specs/2026-12-13-story-and-polish-brief.md). The website is the investor-ready prototype of the complete product: it shows the experiment running and the results returning to the agent, without hedging labels.

Use the existing React components and CSS first. The homepage shell is `src/Home.tsx`; each of its sections lives in `src/home/` with its own stylesheet (the question box is `src/home/Ask.tsx`, shared building blocks are `src/home/primitives.tsx`, every word is in `src/home/copy.ts`, real run extracts are in `src/home/specimens.ts`, the two recorded studies are in `src/home/study.ts`, the study parts every section shares are in `src/home/parts.tsx`, and the replay is `src/home/Stage.tsx`). The connection flow is `src/Connect.tsx`, request validation `src/Request.tsx`, the evidence report `src/RunPage.tsx`, and a recorded study's own report page `src/home/StudyReport.tsx`. The build draws the homepage into `index.html` (`src/static.tsx`, through the `staticFrame` plugin in `vite.config.ts`), so the headline, the lead and the finished first frame are there before any script runs: whatever the homepage shows at rest has to render without a browser. The brand kit is `docs/brand.md`: Bricolage Grotesque, Instrument Sans and Geist Mono, the soil and carrot tokens in `src/style.css`, native form controls, and the rabbit in its four poses. Carry those conventions into new screens. Every CSS value comes from those tokens: `node scripts/lint-tokens.mjs` reports any that does not.

Homepage rules: every selector in `src/home/**/*.css` starts with `.cross`; demos are built from recorded studies and no measurement is invented; all motion stops under reduced motion and pauses off screen; there are no scroll-triggered entrance animations.

Check the changed journey on a phone and desktop. Exercise keyboard input, a failed request and the next available action. Use the development report fixtures or mocked services for launch-related QA. The deployed pre-launch check validates a request and discovers agent tools without starting research.

Keep each product change in a reversible commit. The release plan includes the acceptance checks and restore procedure. [Prototype release plan](docs/superpowers/plans/2026-12-11-prototype-release.md)
