---
name: Black Hole Census
description: An uncertainty-first field guide to every black hole we have evidence for.
colors:
  ink-void: "oklch(10% 0.012 82)"
  ink-case: "oklch(12.5% 0.012 82)"
  ink-panel: "oklch(15% 0.013 78)"
  ink-raised: "oklch(19% 0.014 76)"
  bone-bright: "oklch(93% 0.021 83)"
  bone-primary: "oklch(84% 0.021 82)"
  bone-secondary: "oklch(74% 0.02 80)"
  bone-muted: "oklch(65% 0.018 78)"
  bone-dim: "oklch(58% 0.015 76)"
  gold-voice: "oklch(78% 0.105 78)"
  gold-deep: "oklch(68% 0.115 71)"
  rust: "oklch(60% 0.13 38)"
  sage: "oklch(68% 0.075 151)"
  violet: "oklch(64% 0.075 303)"
  danger: "oklch(65% 0.16 25)"
  info: "oklch(62% 0.06 250)"
  sage-text: "oklch(82% 0.075 151)"
  sage-line: "oklch(62% 0.07 151 / 0.6)"
  danger-text: "oklch(81% 0.085 25)"
  violet-text: "oklch(76% 0.08 303)"
  rust-text: "oklch(75% 0.1 38)"
  rust-line: "oklch(60% 0.1 38 / 0.45)"
  info-text: "oklch(74% 0.06 250)"
  info-line: "oklch(62% 0.06 250 / 0.6)"
  line: "oklch(63% 0.025 78 / 0.17)"
  line-strong: "oklch(72% 0.035 78 / 0.32)"
  method-reverb: "oklch(58% 0.13 18)"
  method-waves: "oklch(64% 0.14 300)"
  method-maser: "oklch(70% 0.11 195)"
  method-astrometry: "oklch(75.5% 0.12 155)"
  method-xray: "oklch(81% 0.134 62)"
  method-galaxy: "oklch(86.5% 0.068 250)"
  method-cluster: "oklch(91.5% 0.022 85)"
  method-eht: "oklch(96% 0.064 95)"
typography:
  display:
    fontFamily: "Iowan Old Style, Palatino Linotype, Palatino, Book Antiqua, Georgia, serif"
    fontSize: "clamp(2.2rem, 4.2vw, 4.35rem)"
    fontWeight: 400
    lineHeight: 0.98
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Iowan Old Style, Palatino Linotype, Palatino, Book Antiqua, Georgia, serif"
    fontSize: "clamp(1.55rem, 2.15vw, 2.2rem)"
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Iowan Old Style, Palatino Linotype, Palatino, Book Antiqua, Georgia, serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Avenir Next, Avenir, Segoe UI, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 400
    lineHeight: 1.58
    letterSpacing: "normal"
  label:
    fontFamily: "Avenir Next, Avenir, Segoe UI, sans-serif"
    fontSize: "0.58rem"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.1em"
  data:
    fontFamily: "SFMono-Regular, Cascadia Mono, Liberation Mono, monospace"
    fontSize: "0.72rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tabular-nums"
rounded:
  none: "0"
  field: "4px"
  sheet: "1rem"
components:
  mode-tab:
    backgroundColor: "transparent"
    textColor: "{colors.bone-muted}"
    rounded: "{rounded.none}"
    padding: "0.55rem 0.85rem"
    height: "2.4rem"
  mode-tab-active:
    backgroundColor: "{colors.bone-bright}"
    textColor: "{colors.ink-void}"
    rounded: "{rounded.none}"
  filter-chip:
    backgroundColor: "{colors.ink-case}"
    textColor: "{colors.bone-secondary}"
    rounded: "{rounded.none}"
    padding: "0.4rem 0.6rem"
    height: "2.35rem"
  filter-chip-active:
    backgroundColor: "{colors.bone-bright}"
    textColor: "{colors.ink-void}"
  button-primary:
    backgroundColor: "{colors.bone-bright}"
    textColor: "{colors.ink-void}"
    rounded: "{rounded.none}"
    padding: "0.8rem 1rem"
    height: "3.25rem"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.gold-voice}"
    rounded: "{rounded.none}"
    padding: "0.45rem 0.65rem"
    height: "2.75rem"
  input-search:
    backgroundColor: "{colors.ink-case}"
    textColor: "{colors.bone-bright}"
    rounded: "{rounded.field}"
    padding: "0.65rem 0.8rem 0.65rem 2.35rem"
    height: "2.75rem"
---

# Design System: Black Hole Census

## Overview

**Creative North Star: "The Lit Vitrine"**

The hall is dark so the case can be bright. Ink carries roughly ninety percent of every screen, and light is spent only where there is evidence to look at. The subject sits in the middle of its own case while archival panels slide in around it; the interface recedes so the object does not have to compete with its own chrome. Gold is the single voice that says "this is the thing", and it is rationed hard enough that it still means something on the tenth screen.

The register is a science museum after hours rather than a dashboard or a game. It is quiet, exacting, and warm. Warmth comes from the ink itself: every neutral in the system carries a low chroma at a warm hue (76 to 83), so the darks read as aged paper and lamplight rather than as cold slate. Nothing here is neon, and nothing is playful for its own sake, because the subject is genuinely strange and the design does not need to add strangeness to it.

The system is built to show uncertainty rather than hide it. Every number keeps its interval, its provenance, and its evidence tier, and the visual language has to carry that: a mark that is a limit must not look like a mark that is a measurement. This is the constraint that most often decides a design question here, and it outranks elegance when the two disagree.

**Key Characteristics:**
- Near-black warm ground with light used as emphasis, not as surface
- One accent voice (gold) with a strict rarity budget
- Squared geometry throughout; radius is reserved for text fields and the mobile sheet
- Three type roles with distinct jobs: serif for names, sans for prose, mono for measurement
- Uncertainty is drawn, never rounded away
- Depth from hairline borders and tonal layering, not from shadow

## Colors

A warm near-monochrome ground, one gold voice, and a categorical scale that is allowed to be colourful only because it is doing real work.

### Primary
- **Lamplight Gold** (`{colors.gold-voice}`): the single accent. It marks the current selection, links, focus rings, the coverage readout, and the one editorial emphasis in a block of prose. It is never used for decoration, never for a large fill, and never for two competing things on the same screen.
- **Deep Gold** (`{colors.gold-deep}`): the pressed and bordered variant, used where gold must sit against gold or carry a border rather than text.

### Secondary
- **Kiln Rust** (`{colors.rust}`): the second warm, used sparingly in the stage's lower atmospheric wash. It is atmosphere, not signal.

### Tertiary
- **Verified Sage** (`{colors.sage}`) and **Inference Violet** (`{colors.violet}`): provenance and status markers. Sage means something was measured, violet means it was inferred. These are semantic and must not be borrowed for decoration.
- **Alarm Red** (`{colors.danger}`): incorrect answers and destructive states only.
- **Calibrated Blue** (`{colors.info}`): evidence tier B, where something real was measured but converting it to a mass needed a population-calibrated factor.

### Status families
Each status colour comes in up to three registers, because the same meaning has to work as a fill, as text on ink, and as a border. Only the base was ever named; the tints were written inline at the point of use and drifted off their own hue (rust text at 28 against a base of 38, violet at 300 against 303, and "danger as text" existing twice at 82%/.08 and 80%/.09 for one meaning).

| Family | Base | Text on ink | Border |
|---|---|---|---|
| Verified | `{colors.sage}` | `{colors.sage-text}` | `{colors.sage-line}` |
| Calibrated | `{colors.info}` | `{colors.info-text}` | `{colors.info-line}` |
| Speculative | `{colors.rust}` | `{colors.rust-text}` | `{colors.rust-line}` |
| Open question | `{colors.violet}` | `{colors.violet-text}` | |
| Wrong or contested | `{colors.danger}` | `{colors.danger-text}` | |

All five text registers measure between 8.6:1 and 11.7:1 on the ink ground.

### Neutral
- **Void** (`{colors.ink-void}`): the hall. The page ground and the deepest layer.
- **Case** (`{colors.ink-case}`): input wells, filter chips, and the tab housing. One step up from the ground.
- **Panel** (`{colors.ink-panel}`) and **Raised** (`{colors.ink-raised}`): floating panels and the readout, both carrying alpha so the stage stays faintly visible through them.
- **Bone Bright** (`{colors.bone-bright}`) through **Bone Dim** (`{colors.bone-dim}`): the text ramp, from object names down to field labels. Bone Muted and above pass 4.5:1 on the ink ground.
- **Hairline** (`{colors.line}`) and **Hairline Strong** (`{colors.line-strong}`): the only dividers in the system.

### The Detection-Method Scale
Eight categorical colours for the census chart, keyed to how a mass was measured. They sit on an even lightness ramp from 58% to 96%, and **that ramp is the encoding, not the hue**. Colour-vision deficiency collapses hue but preserves lightness, so hue alone is not enough: an earlier hue-led version of this scale put gravitational waves and galaxy-centre dynamics, the two largest populations on the chart, at ΔE 2.9 under simulated deuteranopia, which is indistinguishable. The current assignment was solved for maximum minimum separation across normal, deuteranopic, protanopic and tritanopic simulation, and its worst pair is ΔE 17.8.

Two placements are editorial rather than mathematical: `method-eht` takes the brightest level because Sagittarius A\* anchors the centre of our galaxy, and `method-reverb` keeps enough chroma to read as a hue rather than as white.

### Named Rules

**The One Voice Rule.** Gold marks the thing the visitor is looking at, and nothing else. If two elements on a screen are gold, one of them is wrong.

**The Warm Neutral Rule.** There is no grey in this system. Every neutral carries chroma 0.012 to 0.025 at hue 76 to 83. A neutral pulled from a generic palette will read as cold and foreign immediately.

**The Lightness-Carries-Meaning Rule.** In any categorical scale, vary lightness across the whole set before reaching for more hues. Hue is the channel that fails first, for the largest number of people. Verify by simulation, not by eye.

## Typography

**Display Font:** Iowan Old Style (with Palatino, Book Antiqua, Georgia)
**Body Font:** Avenir Next (with Avenir, Segoe UI)
**Label/Mono Font:** SF Mono (with Cascadia Mono, Liberation Mono)

**Character:** A warm old-style serif names things, a humanist sans explains them, and a mono holds anything that was measured. The pairing reads as a museum label beside a working instrument: the serif supplies authority and age, the sans supplies clarity without personality, and the mono supplies the implication that a number is a reading rather than a claim.

### Hierarchy
- **Display** (400, `clamp(2.2rem, 4.2vw, 4.35rem)`, 0.98): section openers. The introduction uses a smaller cut, `clamp(2.2rem, 3.5vw, 3.7rem)`, so the black hole stays the biggest thing on the front page. Tight tracking at -0.035em, because the face opens up badly at size.
- **Headline** (400, `clamp(1.55rem, 2.15vw, 2.2rem)`, 1.06): panel headings. Capped at roughly 20ch and balanced, so it never outranks the data it introduces.
- **Title** (400, 1rem, 1.2): object names in lists, tables, and the chart readout. Always serif, always the object's own name.
- **Body** (400, 0.78rem, 1.58): explanatory prose, held to 62ch.
- **Label** (400, 0.58rem, 0.1em tracking, uppercase): field labels, section kickers, and provenance tags.
- **Data** (400, 0.7rem, tabular figures): every published measurement, distance, coordinate, and count.

### The ramp

Interface type runs on ten steps, defined as `--text-*` in `styles.css`. Reach for a step; do not type a rem value.

| Token | Value | Carries |
|---|---|---|
| `--text-micro` | 0.58rem | Uppercase micro labels, provenance tags |
| `--text-mini` | 0.62rem | Table headers, filter legends |
| `--text-xs` | 0.68rem | Dense UI: legend, table body, kickers |
| `--text-sm` | 0.72rem | Controls: tabs, buttons, summaries, data |
| `--text-base` | 0.76rem | Secondary prose |
| `--text-md` | 0.8rem | Body prose |
| `--text-lg` | 0.86rem | Lead paragraphs |
| `--text-xl` | 0.94rem | Display-face reading prose |
| `--text-2xl` | 1rem | Object names, list titles |
| `--text-3xl` | 1.05rem | Emphasised display prose |

These replaced 36 distinct hand-picked values across 84 declarations. The steps are anchored on whichever values were already the most used, so the ramp reflects the roles the interface actually has rather than an imported scale.

**Display sizes are deliberately not on this ramp.** The six static sizes above 1.05rem and every `clamp()` belong to one surface each: the app title, the drawer heading, the two panel headings, the horizon readout, the close glyph, and the fluid hero sizes. They have no repeated intent to share, and forcing them onto shared steps would invent a relationship that is not there. A linter will flag them; that is expected, and the answer is that each was chosen against its own composition.

### Named Rules

**The Measured-Is-Mono Rule.** If a number came from a paper, it is set in the data face with tabular figures. If it is prose, it is not. Mono is a claim about provenance here, never a costume for "technical".

**The Reach-For-A-Step Rule.** Interface type uses a `--text-*` token, never a literal rem value. A new literal is either a step that is missing from the ramp, which is a conversation, or drift, which is a bug.

**The Name-Is-Serif Rule.** An object's own name is always the display serif, at every size, in every context: catalogue row, table cell, chart annotation, drawer heading. It is the one thing that stays constant as the visitor moves between views.

## Layout

The app is a fixed shell: a persistent catalogue rail on the left at 20rem, widening to 22rem past 72rem, and a stage that fills the rest. The detail drawer opens from the right at `clamp(20rem, 32vw, 29rem)` and pushes the stage rather than covering it, so the subject stays visible while its archive slides in.

Panels float over the stage rather than sitting in a document flow. They carry alpha so the starfield stays faintly present behind them, which is what keeps the stage reading as one continuous space instead of a set of cards.

Below 48rem the shell collapses: the rail and the drawer become sheets, and the census stage becomes an ordinary scrolling column with the panel above the chart. In that mode the panel must paint its own opaque surface, because it is no longer sitting on the chart's backdrop and the starfield will otherwise read straight through the copy.

Spacing is a rhythm rather than a token scale: tight intervals of 0.35 to 0.65rem inside groups, 1 to 1.5rem between them, and a hairline rule wherever a group boundary needs stating outright.

There is no `--space-*` scale, and this is the one known gap in the system. Around 200 padding, margin and gap declarations use roughly 20 distinct values. Unlike the type sizes, they already sit on a clean 0.05rem grid, so they are consistent without being named. Snapping them to a conventional 4px-base scale would move about 60 of them, which is a visible change to nearly every surface and a decision worth taking deliberately rather than as a side effect. Until then: match the surrounding block rather than inventing a step.

Density is deliberately high in control regions and low in reading regions. A filter rail packs 2.35rem controls at 0.63rem text; a lesson sets 0.88rem prose at 1.6 line height. Both are correct for their job.

### Named Rules

**The Chart-Gets-The-Screen Rule.** On any view whose subject is a chart, the explanatory panel folds. The census brief collapses at every width, not just on phones, because the plot area is computed to clear the panel and every line of instructions costs the chart a line of height.

## Elevation & Depth

This system is flat by construction. Depth comes from tonal layering and hairline borders, not from shadow: four ink steps establish the stack, and a 1px border at 17% or 32% alpha states every boundary. Panels use alpha over the stage rather than a lifted plane, so elevation reads as translucency and tone rather than as a cast shadow.

There is exactly one shadow in the system, and it exists to resolve a specific collision rather than to decorate: when the mode tabs are pinned over a scrolling opaque panel on narrow viewports, they need to read as a layer above it.

### Shadow Vocabulary
- **Pinned chrome** (`box-shadow: 0 6px 18px oklch(8% 0.01 82 / .55)`): fixed navigation passing over scrolling content. Not for cards, panels, or resting surfaces.

### Named Rules

**The Flat-By-Default Rule.** Reach for a tonal step or a hairline before reaching for a shadow. A shadow in this system is a statement that two things genuinely occupy different planes, and there is currently one place where that is true.

## Shapes

Squared, throughout. Corners are 0 on tabs, chips, buttons, panels, tables, and the chart readout.

Two exceptions, both earned. The search field is 4px, which reads as a text well rather than a plate. The mobile catalogue sheet is 1rem on its top corners, with a pill grab handle, because a bottom sheet that slides up from the edge of a phone is following a platform convention older than this product and squaring it would read as a bug rather than as rigour. Neither exception generalises: a sheet is not a card.

The form language is the catalogue card and the registration mark. Boundaries are stated with hairlines rather than fills. Selection is marked with corner crop marks rather than a ring, because a ring on a dense field reads as another data point while crop marks read as an annotation on top of one.

The census chart carries the same geometry down to the marks themselves, where shape encodes the kind of claim a mass is:

- **Solid square**: a mass measured on the object
- **Hollow square**: a limit only, drawn with a direction arrow
- **Diamond** (a square on the diagonal): a merger remnant
- **Filled rectangle**: the published uncertainty interval, sized to survive dense clusters

### Named Rules

**The Squared Rule.** Radius is 0 unless the element accepts typed text or is a platform sheet. A rounded control in this system reads as borrowed from another product.

**The Shape-Says-What-Kind Rule.** In any data display, shape encodes the kind of claim and colour encodes its provenance. A limit must never look like a measurement, whatever colour it is.

## Components

### Mode Tabs
- **Shape:** squared (0), housed in a 1px bordered bar on the case tone
- **Default:** transparent on `{colors.ink-case}`, text at `{colors.bone-muted}`
- **Hover:** text lifts to Bone Primary over a 7% warm wash
- **Active:** solid `{colors.bone-bright}` plate with `{colors.ink-void}` text, the strongest inversion in the system
- **Mobile:** pinned while the stage scrolls, carrying the one shadow

### Filter Chips
- **Style:** 1px hairline on `{colors.ink-case}`, 0.63rem text, 2.35rem minimum height
- **State:** active inverts to a Bone Bright plate with ink text
- **Distinctive:** evidence chips carry a 0.5rem square swatch in their own method colour, which makes the filter rail double as the chart's colour key. Eight categorical colours with no key anywhere is the failure this prevents.

### Buttons
- **Primary:** solid `{colors.bone-bright}` on ink, squared, 3.25rem tall, 0.03em tracking. Used for the one committing action on a surface.
- **Ghost:** transparent with a `{colors.line-strong}` hairline and gold text, 2.75rem tall. Everything else.
- **Focus:** 2px gold outline at 3px offset, never removed.

### Inputs
- **Style:** `{colors.ink-case}` well, 1px hairline, 4px radius, 2.75rem tall, icon inset at 2.35rem
- **Placeholder:** `{colors.bone-muted}` at full opacity, so it never drops below contrast

### Data Table
- **Header:** sticky, `{colors.ink-raised}`, uppercase label type
- **Row heading:** the object's name in display serif
- **Numeric cells:** data face with tabular figures, nowrap
- **Empty:** a single centred italic serif line stating that nothing matches

### Chart Readout (signature)
The tooltip that follows a mark on the census. Squared, on the raised surface, with a 2px top rule carrying the method colour of the mark it describes, so the readout is visibly the same object as the thing under the cursor. Stacks the object name in display serif, the figures in tabular data type, the method as an uppercase label, and the action as a gold uppercase hint. On touch it becomes a real target: the first tap settles it with an Open button, the second opens the exhibit.

## Motion

Slow and heavy. Things ease in, take their time and stop without bouncing. Nothing flashes, and nothing moves that does not mean something.

- **What moves is the subject.** The black hole, the orbit, the marks on the chart. Panels, buttons and text only fade.
- **Scrolling moves the camera, never the words.** Words sit still while they are read, and fade before the next ones come.
- **What follows a hand answers at once.** Slow is for what the page does by itself. Anything tied to the cursor or a finger sits on it, with no trailing: the ring of bent light is drawn within a frame, and aims a little ahead to cover the frame.
- **The cursor leans the view and bends light. It never moves data.** A mark on the chart stays on its value.
- **Everything that moves stops when nobody is looking**: when its view is closed, and when the chart has settled.
- **Reduced motion is a designed version**, not the same thing cut short: still pictures at chosen moments, with fades between them.

## Do's and Don'ts

### Do:
- **Do** spend gold on exactly one thing per screen. If you need a second emphasis, use weight, size, or a hairline.
- **Do** set every published measurement in the data face with tabular figures, and every object name in the display serif.
- **Do** vary lightness across a categorical scale and verify it under deuteranopic and protanopic simulation before shipping. The target is a worst pair above ΔE 15.
- **Do** give any data mark a shape that says what kind of claim it is. Colour alone is not an encoding.
- **Do** fold explanatory copy on chart surfaces at every width, and keep the legend outside the fold.
- **Do** paint an opaque surface on any panel that leaves the chart backdrop, or the starfield will read through the copy.
- **Do** state boundaries with a 1px hairline at 17% or 32% alpha.

### Don't:
- **Don't** introduce a radius above 0 on anything that is not a text field.
- **Don't** use a neutral without warm chroma. Grey is foreign to this system.
- **Don't** add a shadow to a resting surface. There is one shadow, and it is for pinned chrome over scrolling content.
- **Don't** let a headline outrank the data it introduces on an operate surface. The census headline is capped at 2.2rem for exactly this reason.
- **Don't** round a published number to make it fit. Shorten the container or wrap it.
- **Don't** draw a threshold line the data does not establish. The census names its mass bands at the median of the records actually plotted under them, and draws no dividing rule, because no mass boundary is defined anywhere in the project and the census is explicitly not a representative sample.
- **Don't** leave a filtered view blank. Every reachable filter combination that matches nothing must name the selected value responsible and how to recover.
