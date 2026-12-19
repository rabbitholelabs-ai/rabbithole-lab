# Rabbithole brand kit

The look is the launch film's ("The Freedom to Experiment"): a near-black page, one serif voice, one orange accent,
thin construction lines, a lot of empty space and very few words. The film says its piece in about twenty words; the
site should feel the same. The reasoning and the screens are in the design,
[`docs/superpowers/specs/2026-12-18-film-look-redesign-design.md`](superpowers/specs/2026-12-18-film-look-redesign-design.md).

## Palette

Every value lives in `apps/web/src/styles/tokens.css` and nowhere else in the app (`tests/web/tokens.test.ts`).

| Token | Value | Use |
|---|---|---|
| `--bg` | `#111111` | the page |
| `--lift` | `#1c1b1a` | a surface one step above the page, for the rare case that needs one |
| `--text` | `#f6f4ef` | serif type, body, construction lines at low alpha |
| `--muted` | `#86817d` | secondary text, mono labels |
| `--line-1` | `#313131` | the default hairline |
| `--line-2` | `#454241` | a hairline that must be seen |
| `--line-3` | `#55504c` | the strongest hairline: link underlines |
| `--line-4` | `#6f6a65` | a control's edge: fields, selects, check boxes, quiet buttons (3.6:1 on `--bg`, WCAG 1.4.11) |
| `--accent` | `#e5763b` | results, the survivor, the one primary button |
| `--dot` | `#de8a5a` | terracotta dots |
| `--coral` | `#ea856b` | errors and "fell short" |
| `--rib-top` | `#e89556` | the end-card ribbon's warm top |
| `--rib-end` | `#df6267` | the end-card ribbon's rose end (not `--coral`) |

Secondary text such as a lead is `--text` at 74% over `--bg`, as the film's tagline is; `--muted` is
for labels and small print.

## Type

- **Lora 400**: headlines, questions, the wordmark. Never bold, never italic. Tracking about -0.025em, line height 1.12.
- **Inter 400 and 500**: body and controls.
- **IBM Plex Mono 400**: numbers in tables, and the rare small label.
- No other family, no uppercase tracked labels.
- Sizes are tokens: two display sizes (`--fs-wordmark`, `--fs-display`), a statement and a title close to display
  size (the film's serif never drops below 0.85 of its largest line), a lead, then four text sizes.
- Serif type is thinned with `-webkit-font-smoothing: antialiased`, never with opacity.

## Colour discipline

Orange appears on results, on the survivor, and on the one primary button per screen. The top bar's "Sign in" is a
hairline button so that each screen keeps its own primary. In the hero, the goal box answers the pointer and the caret
with one thin orange line that slips out from under it, the button's own colour. Nothing else is coloured. State is carried by words, not by
coloured pills.

## Surfaces

- No cards. Groups are separated by space and one hairline, 1px, full opacity, the darkest token that still reads.
- Inputs are a hairline box on the page colour. Radius is 4px and only on controls.
- No gradients on panels, no glows, no drop shadows. The only gradient is the end-card ribbon.
- Space comes from the scale 4, 8, 16, 24, 40, 64, 104, 168. Breakpoints are 640px and 1024px, nothing else.
  Controls are at least 44px tall on touch widths.

## Words

- Headline words, and at most one small label per graphic. No section counters, no badges, no explanatory sub-lines
  or unit tags under a graphic.
- One sentence per screenful where it can be done.
- The honesty rules in `AGENTS.md` hold everywhere: present tense; no "preview", "illustration", "simulated",
  "coming" or "not run"; every measurement from a recorded study; a survivor cleared AI review and is never called
  proven, a discovery or a breakthrough.
- The name is "Rabbithole": one word, capital R. Sentence case. No exclamation marks.

## Wordmark and icon

- **Wordmark:** the word "Rabbithole" in Lora 400 (`apps/web/src/ui/Wordmark.tsx`).
  On the end card it is 78 film units with -0.026em tracking, between the two ribbons.
- **Icon:** the hero animation's own pixel rabbit (the first glyph in `apps/web/src/motion/Drift.tsx`) in the text
  colour on a `--bg` rounded square, its nose the one `--accent` pixel, drawn on a whole-unit grid so it stays
  crisp at 16 and 32 pixels (`apps/web/public/icon.svg`; a test keeps the two rabbits the same). The apple-touch icon fills its square with the page colour; the phone rounds it.
- **Share image:** the end card on the page colour, 1200 × 630 (`apps/web/public/og.png`).

## Motion

- Slow and sparse. Easing and three durations are tokens: `--ease`, `--t-fast` (150ms), `--t` (400ms),
  `--t-slow` (1200ms). No bounce, spring or overshoot.
- Text is there on first paint: no fade-in on load or on scroll, nothing hidden waiting for an animation.
- All motion stops under `prefers-reduced-motion: reduce` and pauses off screen or in a hidden tab.

### The animations

- **Burrow** (`motion/Burrow.tsx`): the hero's living background. A cell grid where small pixel figures build and
  clear, tunnels dig down like roots, dust drifts. Drawn in the hairline greys and never across a word or a control;
  its one orange is the thin line that answers the goal box.
- **Ground** (`motion/Ground.tsx`): soil written as monospace type, a few grains changing while on screen. It lies
  faintly behind the end card.

- **The lab** (`home/LabFigure.tsx`, `home/lab-scene.ts`): the homepage's research lab drawn to the art director's
  spec (`reviews/figure-spec/`): a time axis from your agent down to a vanishing point, one ring per cycle of the lab
  in true perspective, the team of agents on each ring grouping by specialisation, and one orange thread spiralling
  through each cycle's chosen question. A 12-second cycle: questions proposed and one chosen, the team sleeps and
  reconfigures, the camera falls one cycle down the axis. Nothing rotates or drifts. Hairlines, dots and one orange;
  its still is drawn into the HTML and is what reduced motion shows.

The end card (`home/EndCard.tsx`) is complete on first paint; its one motion is the film's last: each ribbon's free
end creeps its final 11 degrees, once, linear, over 2 seconds, when the card is first seen.

## Do

- Leave most of the frame empty around a line of type.
- Set questions in Lora at display size.
- Use one orange thing per view.
- Draw the end card from its exact geometry (`apps/web/src/home/EndCard.tsx`).
- Use the darker hairline token, not opacity, to make a line fainter.

## Don't

- No small mono text explaining the parts of a graphic.
- No serif set far below the display size beside it.
- No cards, boxes or pills around text.
- No thick or glowing strokes, except the end-card ribbons.
- Don't use `--coral` for the ribbon's rose end: coral means "fell short".
- Don't draw the end-card ribbons from nothing or animate type into place.
- No drift, parallax or wobble on type.

## The share image and the icons

`node scripts/brand-assets.mjs` renders `apps/web/public/og.png` from `scripts/og.html`, and
`apple-touch-icon.png` (180 × 180) and `favicon.ico` (one 32 × 32 PNG in an ICO container) from
`apps/web/public/icon.svg`. It drives headless Chrome over its DevTools protocol, so it needs Chrome (set
`CHROME_PATH` if it is not found) and, for the share image's two faces, the network; it needs no package.
`og.html` writes its colours out; `tests/web/brand-assets.test.ts` keeps them equal to the tokens. Run it after
changing either source and commit the three files. `node scripts/brand-assets.mjs --shot <url> <w>x<h> <file>`
takes a picture of any page at a given size, a phone width included.
