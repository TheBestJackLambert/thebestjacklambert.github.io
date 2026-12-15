# DESIGN.md — Jack Lambert Portfolio

Design system of record. `assets/site.css` is the implementation; this file is the intent.

The home page and all eleven project pages share `assets/site.css`, `assets/site.js` and the scene in
`assets/orbit.js`. A project can add a stylesheet or script for its own interactive work.

---

## 0. House style for writing

The prose is part of the design. It should read like a person explaining their own work to another engineer.

- **Headings describe, they do not perform.** "How the detector works", not "The simplest thing that can
  possibly detect a radio wave."
- **No sentence fragments used for emphasis.** No "And that is the point." No "That is the trade."
- **No "not X, it is Y"** constructions, and none of "turns out to be", "which is exactly what",
  "the interesting part is".
- **Em dashes are rationed.** Use a comma, a colon or a full stop. In body copy an em dash should be rare
  enough to notice. (They are fine in `<title>` branding.)
- Say what was built, what it does, what broke, then stop. Specific beats grand: "8.64 oz, 108 in² wing"
  beats "cutting-edge aerospace design".

---

## 1. Visual Theme & Atmosphere

The home page is one continuous view of a ringed planet and two moons. The planet opens Projects.
The icy moon opens About and the warmer moon opens Contact. The scene stays in view as you scroll.
Direct links move between camera positions without passing through intervening sections.

Keep the destinations usable as ordinary anchors. Project titles, order, links, filters, and descriptions
come from the HTML index. The buttons on the rings project the visible entries onto the near arc.
The selected marker and the highlighted row refer to the same link. Keep the thumbnails in the list
and the selected description in a steady position under the planet.

Each project has its own angle on the same planet. On entry the camera follows the selected marker
across the near ring. The number settles over the project's position. Drag to change the view, use
the other dots to open projects, or follow the down arrow into the article. As the reader scrolls,
the planet recedes into the margin and returns between the final two links. When reordering projects,
keep the entries in `setupArticle` and the previous and next links in sync with the homepage.

The article keeps sticky margin labels, hairlines, generous spacing and the original figures and demos.
The payload's four-part assembly lives in the hardware section, before the full-resolution model.

---

## 2. Color Palette & Roles

The scene uses a dark sky with off-white type and a warm highlight throughout the site.
The homepage, articles and error page use a single dark palette.

```css
.case {
  --bg:            #06070a;
  --bg-raised:     #101217;
  --bg-sunken:     #040508;
  --fg:            #f8f8f6;
  --fg-muted:      #b9bbc4;
  --fg-faint:      #9b9da7;
  --line:          rgba(244, 241, 236, 0.10);
  --line-strong:   rgba(244, 241, 236, 0.22);
  --accent:        #f8d9ae;
  --accent-hover:  #ffeacb;
  --accent-wash:   rgba(248, 217, 174, 0.10);
  --accent-ink:    #0e0d0c;
  --focus:         #7fb3ff;
}
```

**Roles.** `--accent` is a *signal*, not a surface: numbers, one word in a heading, the active state, the
hovered index row, links on hover. Budget: **no more than ~3% of any viewport.** If a screenshot looks orange,
it is wrong. Body copy is `--fg-muted`; headings are `--fg`. Structure is carried by `--line`, never by fill.

Data-visualization series (arm links, canvas plots) draw from `--accent` plus neutral `--fg-faint`; no rainbow.

**Categorical series.** The DSP page compares three denoising algorithms at once, and Projects 01, 02 and 05
each carry a two-curve figure. Three tokens exist for that, and only that:

```css
--series-1: #ff5a1f;
--series-2: #7f63ae;
--series-3: #23a79d;
```

**One warm anchor and two cool notes, and that shape is forced rather than chosen.** Red-green colour blindness
collapses the red-green axis and leaves blue-yellow intact. `--series-1` is the accent and sits at the yellow
end of what survives, so anything that has to be told apart from it must sit at the blue end. That leaves two
cool series, which are then separated from each other by lightness.

**Retune this with a validator, never by eye.** Warm palettes look coherent and fail exactly this test; that is
how the first version shipped. Do not add a fourth; if a chart needs more than three series, it needs a
different chart.

Series colours are for series. `.tok-s` used to borrow `--series-2` for string literals, which meant retuning
the chart palette repainted every code block on the site. Strings now have `--tok-string`.

---

## 3. Typography Rules

```html
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
```

```css
--font-display: 'Helvetica Neue', Arial, sans-serif;
--font-text:    var(--font-display);
--font-mono:    'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace;
```

Headlines, body copy and navigation share a sans serif. Use monospace for labels, metadata, table data and code.

| Role | Family | Size | Weight | Tracking | Leading |
|---|---|---|---|---|---|
| Home name | Helvetica Neue or Arial | `min(4.8vw, 4.1svh)` | 400 | `0.4em` | `1.4` |
| H1 (project title) | display | `clamp(2.75rem, 5.6vw, 7.25rem)` | 400 | `-0.055em` | `1` |
| H2 (section) | display | `clamp(1.6rem, 3vw, 2.5rem)` | 600 | `-0.02em` | `1.08` |
| H3 | text | `1.1875rem` | 600 | `-0.01em` | `1.3` |
| Lead | text | `clamp(1.0625rem, 1.5vw, 1.3125rem)` | 400 | `0` | `1.55` |
| Body | text | `1.0625rem` | 400 | `0` | `1.65` |
| Small | text | `0.875rem` | 400 | `0` | `1.6` |
| Rail label / eyebrow | mono | `0.6875rem` | 500 | `0.14em`, uppercase | `1.4` |
| Data / tabular | mono | `0.8125rem` | 400 | `0.01em`, `tabular-nums` | `1.5` |
| Metric numeral | display | `clamp(1.75rem, 3vw, 2.5rem)` | 700 | `-0.02em`, `tabular-nums` | `1` |

Rules: measure caps at `68ch` for prose. Numerals in tables and metrics use `font-variant-numeric:
tabular-nums`. Headings use real sentence or title case — **never `text-transform: uppercase` on anything
larger than a label**, and never `_SNAKE_CASE_`. Apostrophes and quotes are typographic (`’ “ ”`); ranges use
en dashes.

### The mono label is one component

The small uppercase mono label is by far the most repeated idiom on the site: thirty rules were each spelling
out the same five properties. It is now declared once and parameterised by three tokens, so a component says
only how it differs:

```css
.eyebrow, .rail__label, .nav__link, .chip, .spec dt, figcaption, … {
  font-family: var(--font-mono);
  font-size: var(--label-size, 0.6875rem);
  font-weight: var(--label-weight, 500);
  letter-spacing: var(--label-track, 0.14em);
  text-transform: uppercase;
  color: var(--label-ink, var(--fg-faint));
}

.chip { --label-track: 0.08em; --label-ink: var(--fg-muted); }
```

Sizes in use are `0.5625` / `0.625` / `0.6875` / `0.75rem` and tracking `0.08` / `0.1` / `0.12` / `0.14em`.
That spread is wider than it should be and worth collapsing one day, but collapsing it changes how the site
looks, so it is a design decision rather than a cleanup.

One trap, since it cost a bug: `--label-ink: inherit` does **not** make `color` inherit. A CSS-wide keyword in
a custom-property declaration applies to the custom property, so the value is unusable and `var()` falls
through to its default. A component that wants a different ink has to name it.

**Banned:** Cormorant Garamond, Space Mono, Unbounded, Orbitron, and any decorative "techno" face. Banned
effects: letter-by-letter typewriter animation, glitch/RGB-split, text gradient on body copy, `text-shadow` glow.

The home page sets Jack Lambert’s name in widely spaced capitals over the planet. Use a small dark
shadow to keep lettering readable over bright ice. The main titles on project pages use the same
sans serif as the home page, set in sentence case.

---

## 4. Component Stylings

Every interactive element defines default / hover / focus-visible / active, and disabled where applicable.
Focus rings are `2px solid var(--focus)` with `2px` offset — always visible, never removed.

### Button — primary (`.btn`)

```css
.btn { display:inline-flex; align-items:center; gap:.5rem; min-height:44px;
  padding:.75rem 1.25rem; border:1px solid var(--fg); border-radius:var(--r);
  background:var(--fg); color:var(--bg); font:500 .875rem/1 var(--font-text);
  text-decoration:none; cursor:pointer; transition:background var(--t), color var(--t), border-color var(--t), transform var(--t); }
.btn:hover      { background:var(--accent); border-color:var(--accent); color:var(--accent-ink); }
.btn:focus-visible { outline:2px solid var(--focus); outline-offset:2px; }
.btn:active     { transform:translateY(1px); }
.btn[disabled], .btn[aria-disabled="true"] { opacity:.45; pointer-events:none; }
```

### Button — quiet (`.btn.btn--quiet`)

```css
.btn--quiet { background:transparent; color:var(--fg); border-color:var(--line-strong); }
.btn--quiet:hover { background:var(--accent-wash); border-color:var(--accent); color:var(--accent); }
```

### Control (`.control-btn`, `.control-btn--xs`)

The button for instrument chrome rather than prose: mono, uppercase, quiet until hovered. `.btn` labels an
action in words; `.control-btn` labels a control on a rig. Used by the code viewer's header and by the DSP and
kinematics rigs — Project 7 had its own pixel-identical copy called `.btn-xs`, which is now the `--xs` size.

```css
.control-btn { min-height:36px; padding:var(--s2) var(--s4);
  border:1px solid var(--line-strong); background:transparent;
  --label-track:.1em; --label-ink:var(--fg-muted); }
.control-btn:hover  { background:var(--accent-wash); border-color:var(--accent); color:var(--accent); }
.control-btn--xs    { min-height:32px; padding:var(--s1) var(--s3); --label-size:.625rem; }
```

### Link (in prose) — `a`

```css
a { color:inherit; text-decoration:none;
  background:linear-gradient(var(--accent),var(--accent)) 0 100%/0 1px no-repeat;
  transition:background-size var(--t), color var(--t); }
a:hover { color:var(--accent); background-size:100% 1px; }
a:focus-visible { outline:2px solid var(--focus); outline-offset:3px; border-radius:var(--r); }
```

### Index row (`.idx__row`) — the primary work component

Each project is a single focusable link with a permanent thumbnail. On desktop, pointing at a row
or focusing it selects its marker on the planet. On phones, descriptions appear in the list and
the marker follows the project at the reading line. With scripting disabled the complete list and
descriptions remain available. Preserve link destinations and their order when restyling the index.

### Card / panel (`.panel`)

`background:var(--bg-raised); border:1px solid var(--line); border-radius:var(--r-lg); padding:var(--s6)`.
Hover (only when interactive): `border-color:var(--line-strong)`. No transform, no shadow, no glow.

### Chip / tag (`.chip`)

In project introductions, show the tags as plain text with centered dots between them.
The bordered treatment below applies to tags elsewhere in the article.

`border:1px solid var(--line); border-radius:var(--r); padding:.28rem .6rem;` mono label size, `--fg-muted`.
`.chip--accent` uses `--accent-wash` fill, `--accent` text, `--accent`-at-35% border. Non-interactive by
default — no hover on static tags (hover states on things that don't do anything is a tell).

### Filter toggle (`.filter`)

Discipline buttons use `aria-pressed` and filter the list and ring together. Counts are computed
from each row’s `data-tags`.

### Nav (`.nav`)

The home page has a fixed navigation bar over the sky. An underline shows the current section.
Project pages have a sticky header over a blurred background. At 767px and below, a disclosure
button opens the full-width list of links.

### Fenced block (`.code`) — **the only one**

Every block of code, terminal output, ASCII diagram or equation on the site uses this one component, and
**every one of them carries a header** naming what it is:

```html
<div class="code">                       <!-- add .code--eq for maths -->
  <div class="code__head">
    <span>Reflection model</span>        <!-- what it is -->
    <span>march.cpp</span>               <!-- optional: where it's from, renders in --accent -->
  </div>
  <pre><code>…</code></pre>
</div>
```

`--eq` adds a 2px `--accent` left rule and brightens the text to `--fg`; that is the only difference. There is
no second, headerless treatment. A bare `<pre>` in a page is a bug — an earlier version of this site defined
the header component and then used it nowhere, which is exactly the inconsistency the system exists to stop.

Syntax highlighting uses five spans and no more: `.tok-c` comment, `.tok-k` keyword, `.tok-n` number,
`.tok-f` function name, `.tok-s` string.

### Code viewer (`.cv`)

**Source code never opens in a new tab and is never downloaded.** Every link to a source file on this site
opens the same viewer: a panel with line numbers in a sticky gutter, syntax highlighting, and Wrap / Copy /
Raw / Close in the header. It started as the DSP page's private modal and is now the shared component in
`assets/site.css` and `assets/site.js`.

A trigger is any element carrying `data-code`. The file is fetched when you click it, which is the whole
point: the page holds no copy of its own source, so it cannot drift from the source. `github.com/.../blob/...`
URLs are rewritten to `raw.githubusercontent.com`, which serves the file with `access-control-allow-origin: *`.

```html
<a class="file" href="FK.py" data-code>…</a>
<button data-code data-code-src="https://github.com/u/r/blob/main/trig.py"
        data-code-title="trig.py — cos()" data-code-mark="def cos(x):">…</button>
```

`data-code-mark` scrolls to the first line containing that string and rules it in `--accent`, which is how a
card about one function opens the whole file at that function. If a fetch fails the viewer says so and offers
the file's own URL, so a network failure degrades to the link it replaced rather than to nothing.

The DSP page previously carried around 400 lines of hand-pasted, hand-highlighted Python inside its own
JavaScript. That is exactly the copy that drifts, and it has been deleted.

### Live card previews (`.fn-card__preview`)

A card that links to a function also shows a few lines of it. Those lines are **read out of the file at
`data-code-mark`**, not typed into the HTML, using the same fetch, URL rewriting and highlighter as the viewer.

They used to be typed in, and the drift the code viewer exists to prevent had already happened twice: the card
marked `def sine` was displaying `def square`, and the one marked `def fft` was displaying `fftorganize`. A
preview maintained separately from the thing it previews is a preview that lies.

How it behaves:

- **The hand-written lines stay in the markup** and are what a reader sees until real ones arrive. No network,
  a private repo, a rate limit — the card still reads sensibly. `data-preview` on the card records which
  happened: `live`, `offline`, or `stale`.
- **Blank and comment-only lines are skipped.** Three consecutive lines from a `def` usually gives a signature,
  a blank, and `# defines variables`, which tells a reader nothing. Three *meaningful* lines is the signature
  plus its first two statements.
- **A mark that no longer matches logs to the console and changes nothing on screen.** The author needs to know
  the bookkeeping broke; a reader does not need to be told, and would only see a warning about someone else's
  repository.
- One fetch per file per page, shared with the viewer, `IntersectionObserver`-gated. The DSP page has ten cards
  over three files and issues three requests.

This only works because those files are in a public repo. Do not add a card pointing at a private one; it will
sit on the hand-written fallback forever and look fine while doing it.

### Spec table (`.spec`)

`<dl>` or `<table>`; rows separated by `1px var(--line)`; term in mono `--fg-faint` uppercase label size,
value in text `--fg`; `tabular-nums`. Zebra striping is not used — the rule is enough.

### Field (`input`, `select`, `textarea`)

`background:var(--bg-sunken); border:1px solid var(--line); border-radius:var(--r); min-height:44px;
color:var(--fg)`. Hover: `border-color:var(--line-strong)`. Focus-visible: `border-color:var(--accent)` +
focus ring. Disabled: `opacity:.45`. Placeholder: `--fg-faint`, sentence case.

### Figure (`figure`, `.shot`)

Image on `--bg-sunken` with `1px var(--line)` and `--r-lg`; `<figcaption>` in mono `--fg-faint` above a `1px`
top rule.

**Images are never cropped.** No `object-fit: cover`, no forced `aspect-ratio` in galleries — every image keeps
its own proportions and the grid top-aligns. Most of the source material here is schematics, plots and code
screenshots, and trimming those to a tidy 4:3 box removes exactly the part the reader needed. Uneven row
bottoms are the correct trade. (The small index thumbnails are the one exception: they are decorative, so they
crop.)

Clickable figures get `cursor: zoom-in`, an `--accent-wash` tint on hover, and a `.shot__zoom` badge that fades
in bottom-right — so it is obvious the image opens, without a permanent icon shouting over the artwork.

Figure captions are the mono label component, so they are short: `Component interactions`, not a sentence. Any
explanation belongs in the `.prose` above the gallery, at body size, where it can be read.

### Plot figure (`.plot`, `.plot__key`, `.plot__derived`)

A canvas the page draws rather than an image it loads. Canvas on `--bg-sunken`, `1px var(--line)`, `--r`,
`aspect-ratio: 12/5`, with the mono label above. Used by the DSP page and the payload capture, so it lives in
`assets/site.css`, not in two project sheets.

Rules the figures follow:

- **Colour comes from the tokens.** Plots read their colours from the CSS variables in `assets/site.css` on load. No hex in a drawing routine.
- **Axis names sit on their own line under the ticks**, centred. Tucking one into the bottom-right corner puts
  it straight through the last tick label.
- **One series needs no legend** — the mono label names it. **Two or more always carry `.plot__key`**, a swatch
  plus a body-ink label, so a series is never identified by colour alone. A two-curve figure uses
  `--series-1` and `--series-3`, the widest-separated pair, and dashes the second so it survives a black-and-
  white print as well as a colour one.
- **Never two y-scales on one canvas.** Two measures of different scale are two figures, or they are both
  normalised to a common baseline and share one axis (see the Project 05 thrust and power curves).
- **A figure with numbers behind it offers the numbers**, as a `<details>` table.

`assets/plot.js` renders the static ones from a spec object (axes, ticks, series, marks; linear or log). The
DSP page keeps its own canvas code — it is a much larger interactive rig, and folding it in would be a rewrite.

**`.plot__derived` is a provenance note, and it is not optional.** Projects 01, 02 and 05 carry figures worked
out from an equation rather than measured on a bench. Each one opens `Calculated, not measured.`, states the
relation and the assumed constants, and says plainly what was never measured. A calculated curve that does not
say so is a fabricated measurement.

### Image viewer (`.lb`)

Every `a.shot[data-lb]` on a page forms **one gallery**, in DOM order. The viewer is a full-screen dialog with:

- a top bar: `NN / NN` counter, zoom out / percentage / zoom in, close
- prev / next plates at the vertical centre (hidden when there is only one image)
- a caption strip and a keyboard hint
- a filmstrip of thumbnails, current one at full opacity with an `--accent` border

Zoom is stepped — `1 → 1.6 → 2.4 → 3.5` — driven by the buttons, `+`/`-`, `0` to reset, the scroll wheel, or a
click on the image itself (which centres on the point clicked and wraps back to fit at the top step). Once past
`1`, the stage scrolls and the image can be dragged to pan.

On open, the image is sized to fit the stage but **never enlarged beyond 2× its own pixels** — past that a small
source is just a blurry big rectangle, and leaving it at natural size in a huge empty stage looks broken. Arrow
keys browse, `Esc` closes, `Tab` cycles within the dialog, and focus returns to the figure that opened it.

---

## 5. Layout Principles

```css
--gutter: clamp(20px, 5vw, 64px);
--page:   min(1240px, 100% - (2 * var(--gutter)));
--measure: 68ch;
--rail:   9.5rem;              /* left label column */
--section-pad: clamp(72px, 11vh, 152px);
```

Spacing scale (4px base, use only these): `--s1 4 · --s2 8 · --s3 12 · --s4 16 · --s5 24 · --s6 32 · --s7 48 ·
--s8 64 · --s9 96 · --s10 128 · --s11 192`. No arbitrary pixel values in components.

**The rail grid** is the site's skeleton. Every section is:

```
┌──────────┬───────────────────────────────────────────┐
│ 04 —     │  Section heading                          │
│ WORK     │  content, max --measure for prose         │
│ (sticky) │                                           │
└──────────┴───────────────────────────────────────────┘
```

`grid-template-columns: var(--rail) minmax(0, 1fr)` above 900px; single column below, rail label becoming a
horizontal eyebrow. Content is deliberately *not* centered — the asymmetric rail is the recognizable move.

Radii: `--r: 0`, `--r-lg: 0`. **Every corner on this site is square.** A drawing instrument, a spec sheet and a
dimensioned drawing all have hard edges, and the 2px radius the site used to carry was doing nothing except
softening that read at a size most people could not consciously see. The tokens are kept rather than deleted
so that corners remain one decision in one place: change these two values and the whole site follows. Nothing
declares its own `border-radius`, including circles — the slider thumb is a 12×16 rectangle and the tag
separators are 3px squares.

---

## 6. Depth & Elevation

Elevation is communicated by **hairlines and ground tone**, not shadow. Three levels only:

```css
--shadow-0: none;                                        /* everything structural */
--shadow-1: 0 1px 2px rgba(0,0,0,.18);                   /* sticky nav, once scrolled */
--shadow-2: 0 24px 64px -24px rgba(0,0,0,.55);           /* floating preview, lightbox, mobile sheet */
```

`--shadow-2` is the only large shadow and appears on at most one element at a time. Banned outright: colored
shadows, `box-shadow` glow of any kind, inset accent glows, and `filter: blur()` on anything that moves.

---

## 7. Animation & Interaction

The browser owns scroll position, hashes and history. In the home scene, scrolling interpolates
between section views. Following an anchor moves directly to that view. Reduced motion switches
views immediately. WebGL 2 draws the planet, rings and moons on demand. A Canvas 2D fallback
uses `assets/worlds.webp` with the same navigation and selection controls.

The last camera view and visible marker positions pass between documents via `sessionStorage`.
The next page consumes them once, within five seconds. If storage is unavailable, each article opens
with its own approach. The scene rests between interactions and skips flights for reduced motion.

```css
--t:      180ms;                              /* micro: color, border, background */
--t-med:  420ms;                              /* reveals, plate fade */
--ease:   cubic-bezier(.22, 1, .36, 1);
```

| Moment | Trigger | Effect | Timing |
|---|---|---|---|
| Homepage opening | direct visit | pull back from the sunlit edge | 2350ms |
| Project change | follow a project link or return to the index | cross the selected ring | 1240ms |
| Orbit | drag or arrow keys | change viewing angle | while interacting |
| Section shortcut | follow anchor | fly directly to target | 1050ms |
| Project rings | select a marker, drag, or use arrows | update the selection and ring angle | on demand |
| Section reveal | IntersectionObserver, `once`, 12% | opacity 0→1, `translateY(12px)`→0 | 600ms, 60ms stagger |
| Index row | hover or focus | highlight title and corresponding ring marker | 180ms |
| Figure | hover / focus-visible | accent tint + zoom badge fades up 4px | 180ms |
| Viewer zoom | click / keys / wheel | `scale` steps, stage becomes scrollable | 420ms |
| Nav | scroll > 8px | bottom hairline + `--shadow-1` fade in | 180ms |
| Metric numerals | reveal | count from 0 to value | 900ms, once |
| Copy email | click | label swaps to "Copied", 4-dot sparkle, reverts | 1400ms |

**Easter egg / the small thought:** typing `jl` anywhere on the page toggles a **blueprint overlay** — a 32px
hairline grid plus every section's rail label showing its real pixel measurements, like turning on layout
guides in CAD. It is a wink at the old design's "blueprint mode", it is genuinely useful for reading the grid,
and nothing announces it except one line in the footer: `press jl`.

**Keyboard.** On a project page `←` and `→` follow the prev/next pager, so the eleven write-ups read like a
document rather than eleven dead ends. The footer hint strip states this next to `press jl`, and only on pages
that actually have a pager.

Every keyboard shortcut on the site is suspended while a dialog is open. `data-overlay` on `<html>` is set by
the lightbox and the code viewer, and the paging and blueprint handlers both check it first. Without that,
`Esc` would close a dialog and `←` would then navigate away from the page underneath it.

**One dialog primitive.** `createDialog(el, { onClose, onKey })` in `assets/site.js` owns the five things an
overlay has to get right: open state, the scroll lock on the page behind it, the `data-overlay` flag, `Esc`,
and a focus trap that returns focus where it came from. The lightbox and the code viewer are both built on it
and supply only what genuinely differs — the lightbox's arrow and zoom keys, and its zoom reset on close.
Before this they each had their own copy, and the two copies had already drifted on which elements the focus
trap considered focusable.

**Performance red lines** (non-negotiable):

- One *animating* canvas on the page, `IntersectionObserver`-gated, `cancelAnimationFrame` when hidden or tab-blurred. Static plot figures are drawn once and again on resize, so a page may carry several.
- Any recurring timer (the Project 04 signal feed) is `IntersectionObserver`-gated too, and cleared on `visibilitychange`.
- `pointermove` handlers are rAF-throttled and passive.
- `backdrop-filter` used on the nav, the viewer, and the zoom badge — never over a large scrolling region.
- No `will-change` left on idle elements.
- Reveal animations are `once: true` and the observer disconnects when the last target has fired.
- **A data file is fetched, not inlined, and the fetch is gated on the section coming into view.** The payload capture pulls its own 200 kB `raw_data.txt` and transforms it in the browser. Same reason as the code viewer: the page holds no copy, so it cannot drift from the source.

**Third-party runtime is vendored, not hot-linked.** `model-viewer` is served from `assets/model-viewer.min.js`
(1.07 MB raw, 289 kB over the wire once Pages gzips it) rather than unpkg, so the 3D pages do not hand a
third-party CDN a request log of who reads them, and do not break when it does. Two consequences worth knowing:

- `Project3/model.glb` is packed with `gltfpack -cc`, 38.9 MB down to 3.7 MB. That needs
  `EXT_meshopt_compression`. model-viewer bundles the decoder but leaves it switched off until
  `ModelViewerElement.meshoptDecoderLocation` is set, so `Project3.js` imports the element and sets it to
  the vendored `assets/meshopt_decoder.js`. Without that line the model fails with
  `setMeshoptDecoder must be called before loading compressed files`.
- The payload opens assembled. Selecting a part separates the four layers and explains that part’s role.
  The original model and viewer load when the reader opens the disclosure. The exploded assembly uses
  a smaller mesh in `Project3/payload.bin`. Rebuild it from `Project3/model.glb` with
  `tools/pack-payload.mjs` and meshoptimizer 1.3.0.

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration:.01ms !important; animation-iteration-count:1 !important;
                           transition-duration:.01ms !important; scroll-behavior:auto !important; }
  .reveal { opacity:1 !important; transform:none !important; }
  /* Scene changes happen immediately. Counters print the final value. */
}
```

---

## 8. Do's and Don'ts

**Do**

1. Let hairlines and whitespace carry structure; reach for a border before a background, and a background before a shadow.
2. Keep `--accent` under ~3% of the viewport. One accented word per heading, maximum.
3. Give every number a unit and a basis for comparison. A metric block earns its place only when the numbers are
   *physical constraints or verifiable counts* — `8.64 oz`, `0.75 lb max`, `54,874 views`, `77,356 parameters`.
   If the honest label would be "some things were counted", delete the block and let the prose carry it.
4. Use mono only for labels, data, and code; use it uppercase only at label size.
5. Make the whole index row one focusable link, and mirror every hover state on `:focus-visible`.
6. Lock `aspect-ratio` on media so nothing reflows during load, and lazy-load below the fold.
7. Write real prose in first person, following the house style in §0.
8. Keep all styling in `assets/site.css`; a `style=` attribute in markup is a bug.
9. Use `.code` for every fenced block, always with a header. A bare `<pre>` is a bug.

**Don't**

1. **No cosplay chrome.** No HUD readouts, scroll-percent counters, cursor coordinates, fake `STATUS: OPERATIONAL`, scanlines, floating orbs, or debug terminals.
2. **No `SNAKE_CASE` or `//` prefixes** in headings. Sections are called "Selected work", not `// SCHEMATICS_04`.
3. **No custom cursor, no smooth-scroll library, no AOS.** Native scrolling and an IntersectionObserver are strictly better.
4. **No glow.** No neon `box-shadow`, no `text-shadow`, no colored border glow, no `filter: blur()` on moving elements.
5. **No animation on everything.** If more than ~8 things animate on one screen, cut until it is 8.
6. **No decorative iconography.** No Font Awesome sprinkles, no emoji. Icons are inline SVG, `currentColor`, and only where they carry meaning.
7. **No equal-card bento grid** for the work section, and no search box for a dozen items.
8. **No hover state on non-interactive elements**, and never remove a focus outline without replacing it.
9. **No inline `<style>` or `style=`**, and no `!important` outside the reduced-motion block.
10. **Nothing follows the cursor.** No preview plates, no magnetic buttons, no spotlight that tracks the pointer.
    An affordance the reader has to keep the mouse still to use is a worse affordance than one that just sits there.
11. **No headline stat that cannot be compared to anything.** See Do #3.
12. **No secrets in client code.** The bot page ships a simulation precisely because the live version needs an API key.

---

## 9. Responsive Behavior

Breakpoints: **`≤600px`** (single column), **`601–899px`** (single column, wider measure, 2-up media),
**`≥900px`** (rail grid appears), **`≥1240px`** (page width caps, gutters grow).

| Element | ≥900px | 601–899px | ≤600px |
|---|---|---|---|
| Section | `var(--rail) 1fr` grid, sticky rail | single column, rail → eyebrow | same |
| Nav | inline links | inline links, condensed | disclosure sheet, 44px rows |
| Home scene | Full screen, then left of the text | Above the text below 850px | Above the text |
| Work index | Thumbnail, number and title | Inline descriptions below 850px | Thumbnail, title and description |
| Metrics | 4-up | 2-up | 2-up |
| Project body | 2-col (prose + aside) | single column | single column |
| Figures | 3-up gallery | 2-up | 1-up |
| Image viewer | nav plates 44×64, filmstrip | same | nav plates 38×52, hint hidden |

Provide 44px previous and next controls alongside the denser markers on the rings. Keep the full
project list reachable at every width. At 320px, wide tables and code blocks scroll inside
their own containers.

---

## 10. Things that must not be edited by hand

Three things on this site are copies of something that lives elsewhere. Every one of them had already gone
stale before it was automated, which is the argument for all of it.

| What | Source of truth | Kept current by |
|---|---|---|
| `MainSite/resume.pdf` | An explicit `RESUME_PDF` or a newer `main.pdf` in the Resume repo | `tools/sync-resume.sh`, off the pre-commit hook |
| `.fn-card__preview` code | the real `.py` files on GitHub | fetched at `data-code-mark`, see §4 |
| The payload capture plots | `raw_data.txt` in the repo | fetched and transformed in the browser |

**The résumé.** Pages serves this repo and nothing else, so the PDF has to physically live here. The Resume
repo is private, so a workflow in this repo cannot fetch it — the raw URL 404s without credentials, and one
PDF is not worth a personal access token sitting in CI. So the sync is local:

```sh
git config core.hooksPath tools/hooks   # once per clone
```

`tools/hooks/pre-commit` runs `tools/sync-resume.sh`, which copies `../Resume/main.pdf` in if the bytes differ
and the site copy has no newer modification time. The hook stages the result.
Use `RESUME_PDF=/path/to.pdf tools/sync-resume.sh` to select a specific PDF regardless of its timestamp.
The script exits 0 when the résumé repo is not on
the machine, so it can never block a commit. If the Resume repo is ever made public, delete all of this and
replace it with a scheduled Action that curls the raw URL.

**The ordering of the work index is not arbitrary either.** It matches the Projects section of the résumé, so
the two documents cannot tell a visitor different stories about what matters. `sitemap.xml` and the prev/next
pager chain follow the index. If you reorder the index, regenerate both rather than editing eleven pages by
hand — the pager chain is a linked list, and hand-editing it is how you get a project no one can reach.
