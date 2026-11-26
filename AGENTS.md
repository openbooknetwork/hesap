# Agents

Working notes for coding agents in this repository. `README.md` covers the project for people.

Hesap is the maths engine of the Open Maths Book, whose content is in `../maths`. The book installs hesap from npm.
To try a change before a release, link the source there with `npm install ../hesap` and put the released version back
before a commit. The book's `agents/story.md` says how a story is checked.

## How hesap is built

- The core (`src/index.mjs`, `src/client.js`) finds the family of a page's scene, gives it a stage and a panel,
  shows the story's cover or the family's overview scene, and checks every link in the text.
- The kit (`src/kit/`) holds what every family shares: `panel.js` (slider, chip, button, segment, stepper),
  `goal.js` (the challenge line and the lock of its Check), `text.js` (live values and formulas in the text), `drag.js`, `move.js` (a drag
  that tells a tap from a carry), `motion.js` (anime.js with a tracker), `play.js` (Start and a time slider),
  `format.js` (numbers per language), `scenes.js` (one scene of a family on the stage at a time), `lens.js` (the frame
  of a window that shows a close part of a figure at full size) and `dom.js`.
  A need that two families share goes into the kit.
- A family's Node half exports `id`, `scenes`, `schema`, `read`, `start` and an optional `bundle`. Its browser half
  exports a function that takes the core's `api` and returns `show`, `hide`, `point`, `lang` and `theme`, and `lead`
  where its scenes are moved in different ways, which gives the line under the story's title for the page on show.
- A family's `client.css` holds its figure's rules under `.hesap-<id>`, and its strings sit in `i18n/en.yaml` and
  `i18n/tr.yaml` with the prefix `<id>_`. `node scripts/assemble.mjs` in hesap writes `src/client.css` and
  `src/i18n/` from every family, and runs after a change to either. `npm test` in hesap checks every family's
  contract, strings and styles.
- YAML declares and JS computes. A page's YAML names a scene, its controls with their ranges, its starting values
  and the measures to read out. Every rule, formula and check is a named function in the family.
- Phones are first class. Every page works by touch at 390px wide with the same interaction as a wide screen.
  Dragging uses pointer events, and a touch target is about 44px.
- The book's Prev and Next are the only way through the steps of the content. A sequence of steps is a sequence of
  pages. A page has no Play or Pause button. A step animates when its motion is the idea, such as pieces that
  slide into a new arrangement, and that page gets a time slider, as in `proof`. A step that only shows a
  result appears without motion.
- A simulation or a move that runs by itself begins when the reader presses Start, as in `chance` and `linear`.
  Start runs it once to the end, and a slider beside it goes back and forth through the same run. A looping motion
  that marks a state, which the reader ends with a control and which is off under reduced motion, needs no Start, as
  the players of `counters/match` sway while the music plays.
- Controls and readouts are HTML, docked under the figure, so a phone shows the figure and its controls on one
  screen.
- JSXGraph plots and draws geometry. anime.js animates, and was chosen over GSAP and Motion for its
  MIT licence and readable code. KaTeX sets formulas. Hand-written SVG suits scenes that are not plots.
- Motion marks a change the reader made (a pop, a pulse, a glide into place) and is skipped when `api.moving()` is
  false. A page shows its figure at once when it opens.
- The text follows the figure. A text links a measure or a control as `[12.57](@area)` and a worked formula as
  `[A = ...](@formula-area)`. The page replaces the link's words with the live value. The family's `start` gives
  each one for the page's starting state, and `kitap check` prints the words to write when a text differs.
- In `geo` and `axes` a figure hands each label to the page with `note`. A wide screen writes it beside
  its place, and a phone sets it on an edge with a line to that place (`geo/shared/callouts.js`).
- A challenge page declares `challenge: { goal: <name>, ... }`. The goal is a named function in the family's
  `goals.js`, which the build and the browser both load. It is checked after every change the reader makes, and a
  drag or a run counts when it ends. `kitap check` fails a page that names an unknown goal, starts solved, shows a
  readout that gives the answer away, or has a target its controls cannot reach.
- A reader cannot predict a challenge. The release spec asks for targets that the engine draws when the page opens
  and again on "Another one", from what the page declares. The prototypes still list fixed `targets`, and a new
  challenge is written to be drawn.
- A goal checked once a draw says `once: true`, or `final: true` where its Check also changes the figure. The kit's
  `goal.js` keeps its Check: `checkState()` for each draw, `lock(goal, cs, verdict)` after a Check, which keeps the
  verdict until "Another one", `frozen(cs)` while it stands and `restCheck(button, cs)` to rest Check. A note the goal
  lists in `prompts`, such as one that asks the reader to pick a stick first, leaves the Check open. A family's input
  handlers refuse every change while `frozen(cs)` holds, so the verdict matches the figure.
- Colour is a second cue. Two parts of a figure that a reader has to tell apart differ by position, shape or a
  written label as well, and every control and readout is named without a colour.
- Colours are the theme's CSS tokens, so a theme switch needs no redraw. Kitap gives `--paper`, `--paper-2`, `--sea`,
  `--ink`, `--ink-2`, `--rule`, `--accent`, `--panel`, `--route`, `--border`, `--land-0` to `--land-7`, the hues
  `--red`, `--blue`, `--green` and `--gold`, and `--on-accent` for text on an accent fill. A family's own colours come
  as `--z-<name>`, light and dark. A figure takes the hues through the kit as `--hesap-red`, `--hesap-blue`,
  `--hesap-green`, `--hesap-gold` and `--hesap-on-accent`, which fall back to colours turned from the accent on an
  older kitap. Drawn objects take them too: a wooden box, a scoreboard or a pitch is mixed from the tokens with
  `color-mix()`, and `light-dark(var(--paper), var(--ink))` gives the lighter of the two in every theme. A hue that no
  token gives, such as a scoreboard's lit yellow, is declared once at the top of the family's `client.css`.

## The words on a figure

A goal line, a note after Check, a hint and the name of a readout or a control are read by the reader of the
page's text, so they are written by the same rules: plain words, the terms of the book's glossary, full sentences.
These rules are added.

- A hint says what to do next. It gives the steps in the order the reader takes them, with the numbers of the case
  on the figure: "First take away what brings 13 down to 10. Then take away the rest of the 5."
- A hint leaves the names of the controls out of its reasoning. "Down to ten is the number of counters after the
  full ten of 13" explains a button's name, where the reader wants to know what to take away and why.
- A note after a wrong Check says what is off and which way to go, in the reader's own numbers, and keeps the
  answer back: "13 − 4 goes past 10."
- A goal line states the task in one plain sentence. It names a control only to point at it.
- A name on the figure is a word the reader knows: a school term from the glossary, or a plain word for a part of
  the figure. It is short enough to stand in a sentence.
- A string is read aloud with real numbers in its gaps before it is kept. A string that reads badly with 13 and 5
  put in is written again.
- A string in another language takes each school term from the book's `i18n/terms/<lang>.yaml`. Where that file
  has no word for a term, the string waits and the term is reported, as the book's `agents/translating.md` says.

## Kitap facts a family author needs

- Browser modules end in `.js`. The dev server serves `.mjs` with a type that browsers refuse to run.
- `show` receives the overview scene with `page.id == null`. The core shows the story's cover in its place when the
  story has one.
- `host.phone` is the media query for 900px and below, `host.reduced` is the reduced motion preference, and
  `api.T(key)` reads a family's string, then a shared `hesap_` string.
- On a phone the text card `#peek` covers the foot of the stage until the reader closes it. A figure leaves
  `var(--hesap-peek)` free at its foot.

## Traps

- Take the pointer with `setPointerCapture` after any DOM move of the dragged element. Moving an element releases
  its capture, and the drag then freezes when the pointer leaves the element. End a drag on `pointerup`,
  `pointercancel` and `lostpointercapture`.
- Scripted `PointerEvent`s have no pointer to capture, so they pass where a real drag fails. Test dragging with real
  input through the DevTools protocol (`Input.dispatchMouseEvent`).
- Set `touch-action:none` on the `<svg>` or the stage box. Chrome ignores it on elements inside an SVG and cancels
  a touch drag after two or three moves. A mouse drag passes either way, so test with real touch input
  (`Input.dispatchTouchEvent`).
- A focused handle that moves on arrow keys calls `stopPropagation` as well as `preventDefault`. The kitap shell
  turns the page on Left and Right for any key event that reaches it.
- When several agents work at once, each tests against its own `kitap build --out <dir>` served as static files.
- anime.js keeps only the last `then` callback on an animation, so a second `then` replaces the first. A driver
  ends an animation through `onComplete` and takes a done callback.
- Kitap hides every `[hidden]` element outright. A control that must keep its room while hidden uses `visibility`.
- Headless Chrome throttles animations in a test script that leaves out `Page.bringToFront` and
  `Emulation.setFocusEmulationEnabled`.
- Kitap's own CSS classes, such as `.legend`, reach into a family's markup. Prefix every class with the family id.
- Kill only the headless Chrome a test started, by its process id. A `pkill` by name ends other sessions' captures.
- A panel that changes height during a drag resizes the stage and shifts the figure under the pointer. Keep its
  height stable while the reader drags.
- Two dev servers that share an `--out` directory overwrite each other. Give each its own `--out` and `--port`.
- In zsh, quote a glob passed to a tool (`--include='*.js'`).
