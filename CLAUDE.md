@AGENTS.md

## Frontend work

Read the current brief before front-end work: [`docs/superpowers/specs/2026-12-13-story-and-polish-brief.md`](docs/superpowers/specs/2026-12-13-story-and-polish-brief.md). The website is the investor-ready prototype of the complete product: it shows the experiment running and the results returning to the agent, without hedging labels.

Use the existing React components and CSS first. The homepage shell is `src/Home.tsx`; each of its sections lives in `src/home/` with its own stylesheet (the question box is `src/home/Ask.tsx`, shared building blocks are `src/home/primitives.tsx`, every word is in `src/home/copy.ts`, real run extracts are in `src/home/specimens.ts`, ambient motion is in `src/home/motion/`). The connection flow is `src/Connect.tsx`, request validation `src/Request.tsx`, and the evidence report `src/RunPage.tsx`. The brand kit is `docs/brand.md`: Bricolage Grotesque, Instrument Sans and Geist Mono, the soil and carrot tokens in `src/style.css`, native form controls, and the rabbit in its four poses. Carry those conventions into new screens.

Homepage rules: every selector in `src/home/**/*.css` starts with `.cross`; demos are built from recorded studies and no measurement is invented; all motion stops under reduced motion and pauses off screen; there are no scroll-triggered entrance animations.

Check the changed journey on a phone and desktop. Exercise keyboard input, a failed request and the next available action. Use the development report fixtures or mocked services for launch-related QA. The deployed pre-launch check validates a request and discovers agent tools without starting research.

Keep each product change in a reversible commit. The release plan includes the acceptance checks and restore procedure. [Prototype release plan](docs/superpowers/plans/2026-12-11-prototype-release.md)
