# Rabbithole brand kit

This is how Rabbithole looks, moves and speaks. It turns the creative brief, [The Notebook Underground](superpowers/specs/2026-12-11-notebook-underground-design.md), into rules you can build from. If the two disagree, the brief wins and this file is wrong.

- **See it:** open `scripts/brand-preview.html` in a browser. It shows every colour, ratio, pose and icon on one page.
- **Use it:** the tokens live in `src/style.css` under `:root`. The rabbit is `src/Rabbit.tsx`. The icons are `src/brand/icons.tsx`.
- **Extend it:** tokens this kit adds to the brief are listed once, under [Additions](#additions), ready to copy.

## 1. Story and promise

1. You bring a curiosity. You leave with something new, with your name on it.
2. Rabbithole generates competing ideas for your question.
3. It strikes down the ones that are already known or do not hold. Most die. That is the point.
4. It launches the experiment that tests the survivor, on its own compute, for as long as it takes.
5. A person does this by hand on the website. An agent does it through the API, SDK or MCP, a hundred digs at a time.

The headline is always **Put your name on something new.** with "something new" in carrot. The three verbs are always in this order: **generate, strike down, launch.** The feeling is the quiet thrill of a lab notebook at 2 a.m.: confident and plain.

## 2. Mark and wordmark

The mark is the rabbit's face followed by the word **Rabbithole**.

| Part | Rule |
| --- | --- |
| The rabbit | The idle pose from `src/Rabbit.tsx`. No other pose appears in the mark. |
| The word | "Rabbithole", one word, capital R, in Bricolage Grotesque 700, tracking −0.01em. |
| Proportion | With the word at size S, the rabbit's drawing is 1.16 × S wide and the gap to the word is 0.47 × S. At 19px type that is a 22px rabbit and a 9px gap. They are centred on each other. |
| On paper and card | Carrot rabbit, with eyes and nose cut out in the colour behind it. Ink word. |
| On soil | Cream rabbit, eyes cut out in the soil colour, carrot nose. Cream word. |
| One colour only | All ink on paper, or all cream on soil. |
| Clear space | Call the width of the rabbit's drawing x. Keep x clear on every side. In the top bar, half of x is the minimum. |
| Smallest size | Word at 16px. Rabbit alone at 14px wide. Below that, use the favicon. |

**Favicon and app icon.** `public/icon.svg` is a cream rabbit looking out of a burrow on a soil tile (`--s3`, burrow `--s6`). It is drawn larger than the mark's rabbit, with bigger eyes, so both eyes survive at 16px. `public/apple-touch-icon.png` is the same picture on a full square, because phones round the corners themselves.

**What not to do**

- Do not set the word in carrot, in another weight or in another typeface.
- Do not stretch, tilt, outline or add a shadow to the rabbit.
- Do not swap in another pose. Asleep means a failed idea, so a sleeping rabbit beside our name says the wrong thing.
- Do not place the mark on a photograph, a gradient, or any colour other than paper, card or soil.
- Do not write "Rabbit Hole", "RabbitHole" or "rabbithole" in a sentence.

## 3. The rabbit's poses

The rabbit is the cursor of the story. It has four poses, and each means one thing.

| Pose | Meaning | Where it appears | Drawing box |
| --- | --- | --- | --- |
| **Idle** | Nothing to report. Calm and waiting. | The mark. The question box. Empty states. | 40 × 44 |
| **Digging** | Work is happening: a run is searching or reviewing. | Next to a running step, in loaders, in the launch console. | 48 × 44 |
| **Asleep** | An idea that failed review. | Next to a struck-down idea, and nowhere else. | 40 × 44 |
| **Leaping** | An idea that survived. | Next to a surviving idea, and on the share image. | 56 × 44 |

In code: `<Rabbit pose="digging" />`. The older `<Rabbit asleep />` still works. With no props you get idle.

**Rules**

- One meaning per pose. Asleep is never used for errors, empty pages, loading or "offline". Leaping is never used as decoration.
- Colour never carries the meaning alone. A pose always sits beside words: the idea's title, "struck down", "survived".
- On soil the rabbit is cream. On paper it is ink. A carrot rabbit is the mark and only the mark. The nose stays carrot. The eye takes the colour of the ground behind the rabbit.
- The rabbit faces right, the way we read. Do not mirror it.
- All four drawings are 44 units tall. Set the height, not the width, when poses sit in a row, so they line up.
- Smallest sizes: idle and asleep at 14px wide, digging and leaping at 24px tall.
- Asleep may be dimmed to 60% and ringed in `--struck`. Leaping may be ringed in `--leaf`.
- Movement: digging may rock gently for as long as the work lasts. Leaping moves once, then rests. Idle and asleep stay still.
- No new poses, costumes, speech bubbles or expressions without adding them here first.
- The role tints already used inside the run view (a pink reviewer, a yellow note-taker) are left as they are. Do not add more.

**Parts you can style.** The site colours these by class name:

| Class | Part | Default |
| --- | --- | --- |
| `rabbit` | The whole drawing | The body colour |
| `eye`, `nose`, `lid` | Face parts. `lid` is the closed eye of the asleep pose. | Set by the site |
| `dirt` | Soil kicked up behind the digging pose | Same as the body. Suggested: `--s1` on paper, `--tan` on soil. |
| `shade` | The ground shadow under the leaping pose | The body colour at 22%. Hide it when the rabbit leaps over something real, as on the share image. |

Each drawing also carries `data-pose`, so CSS can target one pose without a new class.

## 4. Colour

Paper above, soil below. Most of the site is warm notebook paper. Soil appears as deliberate dark bands.

### Tokens from the brief

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#f8f5ec` | The page. |
| `--card` | `#fffdf7` | Raised surfaces: cards, the question box, panels on paper. |
| `--hair` | `#e7e0cd` | Rules and quiet borders: the frame, the rails, table lines. |
| `--hair-strong` | `#d3c9b1` | Borders that need to show: inputs, unfilled buttons, the `+` marks. |
| `--ink` | `#24170f` | Text and headings. The rabbit on paper. |
| `--soft` | `#6d5c4c` | Secondary text: captions, the soft half of a two-tone sentence. |
| `--label` | `#7a6b59` | Monospace labels on paper and card. |
| `--carrot` | `#f05e1b` | The one accent: one phrase per heading, and the main action. |
| `--carrot-ink` | `#a93a05` | Carrot for small text on light: links, the number inside a label. |
| `--carrot-soft` | `#fde8dc` | Carrot tint, for a highlighted row or tag. |
| `--leaf` | `#a9d86a` | Survived: fills, rings and ticks. |
| `--leaf-ink` | `#2f4d0c` | Survived, as text on light. |
| `--leaf-soft` | `#e3f2c9` | Survived tint, for the "survived review" tag. |
| `--struck` | `#e2573a` | Struck down: marks, rings and the strike line. |
| `--struck-soft` | `#ffe0d6` | Struck tint. |
| `--sun` | `#ffd166` | A note the lab wrote to itself. Always a fill with ink text on it. |
| `--s0` to `--s6` | `#5f3f2c` `#523526` `#452b1e` `#382217` `#2b1910` `#1f120b` `#140b07` | Soil, shallow to deep. |
| `--cream` | `#fff6e6` | Text and headings on soil. The rabbit on soil. |
| `--tan` | `#e6d2ba` | Secondary text on soil. |
| `--rule` | `#ffffff17` | Hairlines on soil: white at 9%. |

### Rules of use

- **One accent.** Carrot marks exactly one phrase per heading and the one main action on a screen. If two things compete in carrot, one of them is wrong. The mark, the single carrot stroke in an icon and the number in a label do not count.
- **Three signals.** Leaf means survived. Struck means struck down. Sun is a note the lab wrote to itself. They are never decoration and never mean anything else. A form error uses `--carrot-ink` text, not struck.
- **Soil goes one way.** A soil band may get darker as you scroll down, never lighter.
- **Never colour alone.** Survived and struck down always come with the word, a pose or an icon.

### Contrast

Every ratio here is computed with the WCAG 2 formula by `node scripts/brand-assets.mjs --contrast`. Numbers are cut to two decimals, never rounded up. Text under 24px needs **4.5**. Text of 24px and up, icons and focus rings need **3**. Anything lower is decoration only.

**On paper and card**

| Text | Ground | Ratio | Verdict | Used for |
| --- | --- | --- | --- | --- |
| `--ink` | `--paper` | 15.99 | Passes for all text | Body text and headings |
| `--ink` | `--card` | 17.14 | Passes for all text | Body text on raised surfaces |
| `--soft` | `--paper` | 5.86 | Passes for all text | Secondary text |
| `--soft` | `--card` | 6.28 | Passes for all text | Secondary text on raised surfaces |
| `--label` | `--paper` | 4.72 | Passes for all text | Monospace labels, 12px |
| `--label` | `--card` | 5.06 | Passes for all text | Monospace labels and placeholders on cards |
| `--carrot-ink` | `--paper` | 5.84 | Passes for all text | Links and small accent text |
| `--carrot-ink` | `--card` | 6.26 | Passes for all text | Links and small accent text on cards |
| `--carrot-ink` | `--carrot-soft` | 5.38 | Passes for all text | Text on the carrot tint |
| `--carrot` | `--paper` | 3.04 | Large text and graphics only | The carrot phrase in a heading; the focus ring |
| `--carrot` | `--card` | 3.26 | Large text and graphics only | The carrot phrase in a heading on a card |
| `--on-carrot` | `--carrot` | 5.32 | Passes for all text | Button text on carrot |
| `--on-carrot` | `--carrot-hover` | 6.12 | Passes for all text | Button text on carrot, under the pointer |
| `#ffffff` | `--carrot` | 3.32 | Large text and graphics only | White on carrot: not used |
| `--leaf-ink` | `--leaf-soft` | 8.14 | Passes for all text | The survived tag |
| `--leaf-ink` | `--leaf` | 5.81 | Passes for all text | Text on a leaf fill |
| `--leaf-ink` | `--paper` | 8.80 | Passes for all text | Survived text on paper |
| `--leaf` | `--paper` | 1.51 | Decoration only | Leaf as a fill or mark on paper |
| `--struck` | `--paper` | 3.40 | Large text and graphics only | Struck as a mark or large type on paper |
| `--struck` | `--card` | 3.64 | Large text and graphics only | Struck as a mark or large type on a card |
| `--struck` | `--struck-soft` | **2.98** | **Decoration only** | Struck on its own tint |
| `--struck-ink` | `--paper` | 6.20 | Passes for all text | Struck-down text on paper |
| `--struck-ink` | `--card` | 6.64 | Passes for all text | Struck-down text on a card |
| `--struck-ink` | `--struck-soft` | 5.43 | Passes for all text | The struck-down tag |
| `--ink` | `--sun` | 12.09 | Passes for all text | A lab note |
| `--sun` | `--paper` | 1.32 | Decoration only | Sun as a fill on paper |
| `--ink` | `--carrot-soft` | 14.73 | Passes for all text | Body text on the carrot tint |
| `--ink` | `--leaf-soft` | 14.78 | Passes for all text | Body text on the leaf tint |
| `--ink` | `--struck-soft` | 14.01 | Passes for all text | Body text on the struck tint |
| `--soft` | `--carrot-soft` | 5.40 | Passes for all text | Secondary text on the carrot tint |
| `--soft` | `--leaf-soft` | 5.42 | Passes for all text | Secondary text on the leaf tint |
| `--soft` | `--struck-soft` | 5.13 | Passes for all text | Secondary text on the struck tint |
| `--label` | `--carrot-soft` | 4.35 | Large text and graphics only | A label on the carrot tint |
| `--label` | `--leaf-soft` | 4.37 | Large text and graphics only | A label on the leaf tint |
| `--label` | `--struck-soft` | 4.14 | Large text and graphics only | A label on the struck tint |
| `--hair` | `--paper` | 1.20 | Decoration only | Rules |
| `--hair-strong` | `--paper` | 1.50 | Decoration only | Stronger borders and the + marks |
| `--hair-strong` | `--card` | 1.61 | Decoration only | The edge of an input or card |

`--on-carrot` and `--struck-ink` are additions. See below.

**On soil**

| On soil | `--s0` | `--s1` | `--s2` | `--s3` | `--s4` | `--s5` | `--s6` | Lowest | Used for |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `--cream` | 8.76 | 10.32 | 12.10 | 13.89 | 15.67 | 17.02 | 18.11 | Passes for all text | Text and headings |
| `--tan` | 6.39 | 7.53 | 8.83 | 10.14 | 11.44 | 12.43 | 13.22 | Passes for all text | Secondary text |
| `--label-soil` | 4.62 | 5.44 | 6.38 | 7.32 | 8.26 | 8.98 | 9.55 | Passes for all text | Monospace labels |
| `--label` | 1.82 | 2.14 | 2.51 | 2.89 | 3.26 | 3.54 | 3.77 | Decoration only | The paper label colour: not for soil |
| `--carrot-lit` | 4.59 | 5.41 | 6.35 | 7.29 | 8.22 | 8.93 | 9.50 | Passes for all text | Accent text and icon strokes |
| `--carrot` | 2.82 | 3.33 | 3.90 | 4.48 | 5.06 | 5.49 | 5.84 | Decoration only | The carrot phrase in a heading, fills |
| `--leaf` | 5.69 | 6.70 | 7.86 | 9.02 | 10.18 | 11.06 | 11.76 | Passes for all text | Survived |
| `--struck-lit` | 4.62 | 5.44 | 6.38 | 7.32 | 8.26 | 8.98 | 9.55 | Passes for all text | Struck-down text |
| `--struck` | 2.53 | 2.98 | 3.49 | 4.01 | 4.52 | 4.92 | 5.23 | Decoration only | Struck as a mark or ring |
| `--sun` | 6.51 | 7.68 | 9.00 | 10.33 | 11.65 | 12.66 | 13.47 | Passes for all text | A lab note |
| `--rule` | 1.28 | 1.30 | 1.31 | 1.31 | 1.29 | 1.26 | 1.23 | Decoration only | Hairlines |

`--label-soil`, `--carrot-lit` and `--struck-lit` are additions.

### What failed, and what to do

1. **Carrot was nudged so headings pass.** The first value, `#f2601d`, was 2.97 on paper against the 3 that large text needs. The accent is now `#f05e1b`: 3.04 on paper and 3.26 on card. The eye cannot tell the two apart. It is still for large text, graphics and fills only.
2. **Carrot is never small text.** Under 24px, use `--carrot-ink` on light and `--carrot-lit` on soil. This includes the number inside a bracketed label, which the current site sets in `--carrot` at 12px.
3. **The focus ring.** A 3px carrot ring is 3.04 on paper and 3.26 on card, which passes for a control outline. On soil it is 2.82 on topsoil, so use `--carrot-lit` there.
4. **Struck has no text colour in the brief.** `--struck` is 3.40 on paper and 2.98 on its own tint. Add `--struck-ink` `#a5341a` for struck-down text on light. Keep `--struck` for rings, strike lines and type of 24px and up on paper or card.
5. **On shallow soil, carrot and struck are too dark.** `--carrot` only reaches 4.5 from `--s3` down and fails even for large text on `--s0`. `--struck` only reaches 4.5 from `--s4` down. Use `--carrot-lit` `#ff9d68` and `--struck-lit` `#ff9c82` for text and thin strokes on soil. The current site uses `#ff9a62` for this, which is 4.49 on `--s0`.
6. **The paper label colour fails on every soil step.** Use `--label-soil` `#c9b29b`. The current site uses `#b89f88`, which is 3.73 on `--s0` and 4.40 on `--s1`.
7. **Labels on tints.** `--label` is 4.14 to 4.37 on the three tints. A monospace label on a tint takes that tint's ink: `--carrot-ink`, `--leaf-ink` or `--struck-ink`.
8. **Hairlines are decoration.** An input must not depend on its border to be found. Give it the card fill, a visible label and the focus ring.

## 5. Type

Four faces, four jobs.

| Face | Job | Weights |
| --- | --- | --- |
| **Bricolage Grotesque** | Headings and the wordmark. | 600 for headings, 500 for the smallest heading and for pull quotes, 700 for the wordmark only. Never 800. |
| **Instrument Sans** | Everything you read. | 400 for text, 500 for navigation and tags, 600 for emphasis and buttons. |
| **Geist Mono** | Labels in square brackets, numbers in counters, code, and the soil specks. | 400. 500 for the number inside a label. |
| **Caveat** | One place only: a name signed in the notebook. | 600. |

### The scale

Sizes are in pixels, written as size / line height. Phone means a screen under 600px wide. Between the two, headings scale smoothly.

| Style | Face and weight | Desktop | Phone | Tracking |
| --- | --- | --- | --- | --- |
| Heading 1 | Bricolage 600 | 52 / 54 | 36 / 40 | −0.03em |
| Heading 2 | Bricolage 600 | 40 / 44 | 30 / 34 | −0.03em |
| Heading 3 | Bricolage 600 | 28 / 32 | 23 / 28 | −0.02em |
| Heading 4 | Bricolage 500 | 21 / 26 | 19 / 24 | −0.01em |
| Lead | Instrument Sans 400 | 17 / 26 | 16 / 24 | 0 |
| Body | Instrument Sans 400 | 16 / 24 | 16 / 24 | 0 |
| Small | Instrument Sans 400 | 14 / 20 | 14 / 20 | 0 |
| Label | Geist Mono 400, capitals | 12 / 12 | 12 / 12 | +0.06em |
| Code | Geist Mono 400 | 13.5 / 21 | 13 / 20 | 0 |
| Signature | Caveat 600 | 34 / 34 | 30 / 30 | 0 |
| Wordmark | Bricolage 700 | 19 | 19 | −0.01em |

```css
h1 { font-size: clamp(36px, 28.7px + 1.88vw, 52px); line-height: 1.04; }
h2 { font-size: clamp(30px, 25.4px + 1.18vw, 40px); line-height: 1.1; }
h3 { font-size: clamp(23px, 20.7px + .59vw, 28px); line-height: 1.15; }
h4 { font-size: clamp(19px, 18.1px + .24vw, 21px); line-height: 1.24; }
```

**Details**

- The brief sets heading tracking at −0.03em. The kit keeps that at 40px and up and loosens it to −0.02em at 28px and −0.01em at 21px, because tight letters get hard to read when small.
- Headings are sentence case and balanced across lines (`text-wrap: balance`). Paragraphs are at most 74 characters wide.
- No italics. Emphasis is weight 600, or the one carrot phrase in a heading.
- Nothing under 12px, except the specks.
- Numbers that change (counters, costs, times) use `font-variant-numeric: tabular-nums` so they do not jump.

### The two-tone sentence

The standard sub-heading. One paragraph at Lead size: a short claim in ink at weight 600, then its continuation in `--soft` at weight 400.

> **Most ideas die.** Each one is checked against published work and fixed review criteria, and the ones that are already known or do not hold are struck down.

- The claim is one complete sentence of about eight words or fewer.
- One claim per paragraph. The claim is never carrot.
- On soil the claim is `--cream` and the continuation is `--tan`.

### The bracketed label

```
[ −03 M ] · THE NOTEBOOK
[ −04 M ] · LAUNCH  [ PREVIEW ]
[ 02 ] STRIKE DOWN
```

- Geist Mono 12px, capitals, tracking +0.06em, in `--label` on paper and `--label-soil` on soil.
- One space inside each bracket. A middle dot with a space on each side before the name.
- Depth uses a real minus sign (−, not a hyphen), two digits, and M for metres. The surface is `[ 00 M ]`.
- The number is weight 500, in `--carrot-ink` on paper and `--carrot-lit` on soil.
- A label names a place or a state. It is never a sentence.

### The signature

Caveat appears once: the name a visitor signs under "Proposed by" in the notebook entry. It sits on a `--hair-strong` line, in ink, at 34px. Nothing else on the site is handwritten.

## 6. Space, radius, line, shadow

### Space

Everything is a multiple of 4px. Pick from the scale. If a design calls for 13px or 22px, use the nearest step.

| Token | Value | Typical use |
| --- | --- | --- |
| `--sp-1` | 4px | Between an icon and its label inside a tag |
| `--sp-2` | 8px | Padding inside tags. Between an icon and the text in a button |
| `--sp-3` | 12px | Between a label and what it labels. Padding inside small buttons |
| `--sp-4` | 16px | Gap between items in a row or grid. Padding inside inputs |
| `--sp-5` | 24px | Padding inside cards. Between a heading and its paragraph |
| `--sp-6` | 32px | Between blocks inside a section |
| `--sp-7` | 48px | Between groups. Padding inside large panels |
| `--sp-8` | 64px | Top and bottom of a section on a phone |
| `--sp-9` | 96px | Top and bottom of a section on desktop |
| `--sp-10` | 128px | Above the hero headline on desktop |

The page is one framed column, at most 1240px wide, with 52px of side padding on desktop and 20px on a phone.

### Radius

| Token | Value | Use |
| --- | --- | --- |
| `--r-1` | 8px | Tags, inputs, small buttons, code chips |
| `--r-2` | 12px | Buttons, cards, code panels |
| `--r-3` | 20px | The question box, the notebook page, soil panels |

Full circles are for things that are round by nature: a burrow, a status dot. Nothing else gets a pill shape.

### Line

- Rules and frames are 1px `--hair`. Things you press or type in get 1px `--hair-strong`.
- On soil, lines are 1px `--rule`.
- Where the side rails meet a rule there is a `+` in Geist Mono 15px, `--hair-strong`.
- A dashed 1px line means "not dug yet": a planned step, an empty slot.
- A 2px carrot line down the left marks "How to prove it wrong".
- No double lines, and no lines thicker than 2px apart from the focus ring (3px, 3px away from the element).

### Shadow

Two, both tinted with ink so they stay warm, both for paper only.

```css
--lift-1: 0 1px 2px #24170f0f, 0 4px 12px -6px #24170f24;   /* cards and menus that rest just above the page */
--lift-2: 0 1px 2px #24170f0f, 0 28px 56px -30px #24170f47; /* the question box, windows, the notebook page */
```

Most cards need no shadow at all: a hairline border is enough. Use `--lift-2` for at most one thing per screen. On soil there are no shadows: separate surfaces with a `--rule` line and a step of soil.

## 7. Motion

| What | Time | Notes |
| --- | --- | --- |
| Hover, focus, press | 150 ms | Colour, border and background only. Nothing changes size. |
| Things arriving: cards, rows, panels, tab changes | 350 ms | Fade in and rise at most 16px. A group arrives 60 ms apart, five items at most. |
| The leap | 900 ms | The rabbit leaves the ground once when an idea survives, then rests. |
| Easing | `cubic-bezier(.2,.8,.2,1)` | The same curve for everything: quick start, soft landing. |

**What may loop.** Only things that are truly ongoing:

- the digging rabbit, while a run is working;
- a live dot or a typing caret, while something is live;
- the slow ground behind the hero (tunnels and drifting specks), at 30 frames a second or fewer, paused when off screen or when the tab is hidden.

Demos that advance by themselves stop when the pointer or the keyboard is on them, and always have buttons to step through by hand. Nothing loops to get attention: no pulsing buttons, no bouncing arrows, no shimmer.

**No.** Parallax, scroll hijacking, text that types itself more than once, and movement of more than 24px (the leap aside).

**Reduced motion.** Under `prefers-reduced-motion: reduce` every animation and transition is off, and the page still makes sense:

- everything is shown in its final state, with nothing hidden waiting to arrive;
- the digging rabbit is still, because the pose says "working" by itself;
- the leaping rabbit is shown already in the air;
- self-advancing demos rest on their last step and are worked by their buttons;
- canvases draw one still frame.

## 8. Texture

Type carries the texture. There are two, one for each ground.

**Soil is drawn in monospace specks.**

- Characters, light to heavy: `. · : ° ; o + * x % #`. Sparse near the surface, packed further down.
- Geist Mono 11px on a 13px line, tracking 0.2em (0.1em on a phone), white.
- Opacity **0.085**. The range is 0.06 to 0.12. Only the share image uses 0.12, so the specks survive being shrunk.
- Only on soil (`--s0` to `--s6`), behind everything else, and never on paper or card.
- The pattern is fixed, so it does not change between visits. It may drift slowly behind the hero and nowhere else.
- It is hidden from screen readers (`aria-hidden`) and cannot be selected or clicked.

**Paper has the hairline cell grid.** Cells of about 100px in `--hair`, with a small dot where lines cross. It fades out behind headings so no line runs through a word. It appears in the hero and on the share image, not behind body text. The share image draws it in `--hair-strong`, so the grid survives being shrunk.

No other textures: no paper grain, no noise, no photographs.

## 9. Iconography

The icons are drawn like the dig instruments in the replay.

- **Grid:** 48 × 48 units, with the drawing kept inside 4 to 44.
- **Stroke:** 3 units, with round ends and round corners. No fills.
- **Corners:** every join is round. Solid boxes (a book, a rack, a sheet being copied) also get a 3-unit corner.
- **One carrot stroke:** each icon has exactly one path in carrot, and it is the part that carries the meaning: the spark, the hand of the clock, the tick.
- **Colour:** strokes take the text colour (ink on paper, `--tan` or `--cream` on soil). The carrot stroke is `--carrot` on paper and card, and `--carrot-lit` on soil.
- **Size:** 24px by default, which makes the stroke 1.5px. 16px is the smallest. Above 40px you may thin the stroke to 2.5 units.
- **With words:** an icon sits beside a label and is hidden from screen readers. An icon that stands alone gets a `title`.

```tsx
import { Icon } from "./brand/icons";

<Icon name="launch" />                  // decorative, beside a label
<Icon name="copy" title="Copy" />       // alone, so it needs a name
<Icon name="arrow" flat />              // on a carrot button: the carrot stroke takes the text colour
```

On soil, set `--icon-glow: var(--carrot-lit)` on the section.

| Name | Picture | Use for |
| --- | --- | --- |
| `idea` | A spark rising from the soil | An idea proposed |
| `strike` | A spark with a line through it | An idea struck down |
| `survive` | A sprout | An idea that survived |
| `notebook` | A ring-bound book, signed | The notebook entry, the report |
| `pen` | A pen and its line | Signing your name |
| `launch` | A carrot lifting off | Launching the experiment |
| `compute` | A rack with three lights | Rabbithole's own compute |
| `queue` | Three holes in a row, the first lit | Queued experiments |
| `clock` | A clock | Time taken, days elapsed |
| `coin` | A coin | Cost |
| `search` | A magnifying glass | Searching published work |
| `papers` | Stacked pages | Papers and sources |
| `dataset` | A drum of data | Datasets |
| `key` | A key | API keys |
| `agent` | A burrow with an antenna and a prompt | Agents |
| `hundred` | A grid of holes, one lit | A hundred digs at once |
| `privacy` | A closed burrow with a keyhole | Private runs |
| `shield` | A shield with a tick | Fixed review criteria, stop rules |
| `repeat` | Two arrows in a loop | Revising the strategy and going again |
| `arrow` | An arrow | Go, next |
| `external` | An arrow leaving a box | Opens somewhere else |
| `copy` | Two sheets | Copy |
| `check` | A tick in a circle | Done, passed a check |
| `plus` | A plus | Add, expand |

To add an icon, draw it in `src/brand/icons.tsx` to the rules above and add a row here. Brand logos of other products (the apps we work in, the indexes we search) are shown as their owners draw them and are not redrawn in this style.

## 10. Voice

Confident, plain, never hype. We say what happened and let the visitor feel the thrill.

- **"You" is the visitor.** "Rabbithole" or "the lab" does the work.
- **Aspirational lines are about the visitor, never about a result.** "Put your name on something new" is fine. "This is a new result" is not.
- **Failure is said plainly.** Most ideas die, and we say so.
- **Short sentences, everyday words.** If a sentence needs a term from the field, explain it in the same breath.
- **Sentence case** everywhere, except the monospace labels, which are capitals.

| Do | Don't |
| --- | --- |
| Put your name on something new. | Revolutionize your research with AI! |
| Generate, strike down, launch. | Ideate, validate, ship. |
| Most ideas die. That is the point. | Never waste time on a bad idea again. |
| This idea survived review. | Rabbithole made a discovery. |
| Six ideas proposed. Five struck down. One survived. | Our breakthrough engine finds winning ideas. |
| A hypothesis worth testing, not a proven result. | Proven by AI. |
| How to prove it wrong | Why this is right |
| Closest earlier work | Never been done before |
| The lab revises its strategy. | Recursive self-improvement |
| It reads abstracts, not full texts. | It has read everything ever published. |
| Then Rabbithole runs the experiment. You never touch a GPU or a queue. | Seamlessly leverage our cutting-edge compute. |
| One agent can dig a hundred holes. | Infinitely scalable research at the speed of thought. |
| Launch is in preview. | Fully autonomous experiments, available now! |
| Start digging | Get started for free today! |
| Enter at least three characters to start. | Oops! Something went wrong. |

**Words we avoid**

- "revolutionary", "breakthrough", "game-changing", "cutting-edge", "magic", "supercharge", "unlock", "seamless", "AI-powered".
- "discovery" or "discovered" as a claim about a specific result. An idea "survived review".
- "proven", "validated", "guaranteed", "globally novel". A search that finds no match is not a certificate.
- "recursive". The lab "revises its strategy".
- Exclamation marks.

**Words we like:** curiosity, idea, dig, hole, burrow, surface, lab, notebook, struck down, survived, launch.

## 11. Do not

- No gradients on paper. The only gradient is soil getting deeper.
- No second accent. No blue links, no purple, no new brand colour.
- No emoji.
- No drop shadows on soil.
- No carrot text under 24px, and no white text on carrot.
- No pure white or pure black surfaces. Paper and card are the lights. `--s6` is the darkest.
- No radius other than 8, 12 and 20.
- No handwriting apart from the signature. No italics. No Bricolage at 800.
- No photographs, stock illustration, 3D, glass or glow. The pictures are the rabbit, the icons and the two textures.
- No pose used for anything but its own meaning.
- No motion that loops to get attention.
- No exclamation marks, and none of the words in the avoid list.
- Never say a specific idea is proven or is a discovery.

## Exceptions

- The status pill above the headline is fully round. It is the only round control; everything else uses 8, 12 or 20.
- The hero headline and the closing headline may be set at 64px. Every other heading stays on the 52 / 40 / 28 / 21 scale.
- The proof strip under the replay rolls continuously: its two rows, the sources and the apps, are tickers with no buttons, and a pointer on them does not stop them. The owner asked for this on 13 December 2026. The rows still rest off screen, in a hidden tab, under reduced motion and while keyboard focus is on them. Section 7 holds everywhere else: nothing else loops to get attention, and other self-advancing demos keep their buttons.

## Additions

The brief fixes the paper, soil and accent tokens. Everything below is added by this kit. Copy it into `:root` in `src/style.css`.

```css
/* Colour: partners the brief's tokens need to pass contrast */
--on-carrot: #2a1204;      /* text on a carrot fill; names the value the brief already gives for buttons */
--carrot-hover: #f76f2e;   /* carrot fill under the pointer; already used on the site */
--carrot-lit: #ff9d68;     /* carrot for text and thin strokes on soil */
--struck-ink: #a5341a;     /* struck-down text on paper, card and the struck tint */
--struck-lit: #ff9c82;     /* struck-down text on soil */
--label-soil: #c9b29b;     /* monospace labels on soil */

/* Type */
--display: "Bricolage Grotesque", sans-serif;
--text: "Instrument Sans", system-ui, sans-serif;
--hand: "Caveat", cursive;  /* --mono already exists */

/* Space, 4px base */
--sp-1: 4px; --sp-2: 8px; --sp-3: 12px; --sp-4: 16px; --sp-5: 24px;
--sp-6: 32px; --sp-7: 48px; --sp-8: 64px; --sp-9: 96px; --sp-10: 128px;

/* Radius */
--r-1: 8px; --r-2: 12px; --r-3: 20px;

/* Shadow, paper only */
--lift-1: 0 1px 2px #24170f0f, 0 4px 12px -6px #24170f24;
--lift-2: 0 1px 2px #24170f0f, 0 28px 56px -30px #24170f47;

/* Motion */
--t-fast: 150ms; --t-reveal: 350ms; --t-leap: 900ms;
--ease: cubic-bezier(.2,.8,.2,1);

/* Texture */
--speck: .085;              /* opacity of the soil specks */
```

Three rules that are not tokens, written here with a made-up `.soil` class for whatever the soil sections are called:

```css
.rabbit .dirt { fill: var(--s1); }               /* soil kicked up by the digging rabbit, on paper */
.soil .rabbit .dirt { fill: var(--tan); }        /* the same, on soil */
.soil { --icon-glow: var(--carrot-lit); }        /* the carrot stroke of icons, on soil */
```

Applied by the director: `--carrot` moved from `#f2601d` to `#f05e1b` so the carrot phrase in a heading passes on paper. See "What failed" in section 4. The value lives in `src/style.css`, `scripts/brand-assets.mjs` and `scripts/og.html`; change all three together.

## Regenerating the assets

One script rebuilds everything the kit renders:

```sh
npm install --no-save playwright-core    # once; it also needs Google Chrome and a network connection for the fonts
node scripts/brand-assets.mjs
```

It writes:

| File | Made from | Size |
| --- | --- | --- |
| `public/og.png` | `scripts/og.html` | 1200 × 630 |
| `public/apple-touch-icon.png` | `public/icon.svg`, on a full square of its tile colour | 180 × 180 |
| `scripts/brand-preview.html` | `src/Rabbit.tsx`, `src/brand/icons.tsx` and the token table at the top of the script | a web page |

Other ways to run it:

- `node scripts/brand-assets.mjs --contrast` prints the two contrast tables of section 4 and writes nothing.
- `node scripts/brand-assets.mjs --shot preview.png` also saves a picture of the whole preview page.
- Without `playwright-core` the script still rebuilds the preview page and tells you which pictures it skipped.

**To change the share image,** edit `scripts/og.html`, open it in a browser at 1200 × 630 to check it, then run the script. The file holds its own copy of the leaping rabbit and the mark, so if those drawings change in `src/Rabbit.tsx`, paste the new shapes in.

**To change a token,** change it in `src/style.css` and in the table at the top of `scripts/brand-assets.mjs`, run the script with `--contrast`, and paste the new tables into section 4.
