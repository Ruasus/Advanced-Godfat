# Godfat Multi-Track — Project Memory

Repository: https://github.com/Ruasus/Godfat-Multi-Track  
Branch: `main`  
HEAD inspected on 2026-12-29: `07c3588ca6dce4bfee858ae87865d8bc633db37a`

Read this file before working. This project is a fresh, incremental rebuild. Old code is evidence/reference, not a blueprint to port wholesale.

## Goal

Build a browser extension for `https://bc.godfat.org/tracks*` that shows **all currently active banners side by side at once**. Apart from this multi-banner view and synchronized picking, preserve Godfat's existing behavior and features.

- Every displayed banner must show its own event's track.
- Clicking a position synchronizes the same Godfat `pick` across all active banners.
- Clicking Cat/result links must continue to behave like Godfat.
- Do not replace normal Godfat behavior with seed navigation or unrelated custom behavior.

## Working rules

- Work **one feature at a time**. Do not jump ahead or combine steps unless asked.
- At the start of every new prompt/task, fetch the latest GitHub files/HEAD. Never assume the previous session's code is still current.
- Before implementing, inspect the relevant old code and actual Godfat DOM; decide what to keep, simplify, replace, or drop. Do not mechanically port old code.
- For code changes, provide the complete updated file, not snippets.
- The user is learning JavaScript. When asked, explain syntax and behavior plainly and literally; do not assume knowledge.
- Add temporary logs at meaningful branches when requested to verify execution. Once confirmed, remove the logs, counters, and branches that are no longer needed.
- Avoid speculative guards, fallback paths, abstractions, and compatibility code. Keep only behavior supported by observed runtime evidence or a demonstrated requirement.
- Keep answers concise. Do not implement anything beyond the requested step.

## Hard JS/CSS boundary

**JS creates independent DOM elements and supplies content, classes, data attributes, and interactions. CSS owns layout and presentation.**

- Do not create `table`, `thead`, `tbody`, `tr`, `th`, `td`, or `colgroup` in JS.
- Do not set layout styles inline in JS (width, height, display, flex/grid, margin, padding, position, etc.).
- Use ordinary elements (e.g. divs) as independent components. CSS assembles and sizes them.
- JS may clone suitable Godfat content/classes, but it must not build a table-shaped layout.

## Layout decisions

- Replace the original Godfat table with the extension view at the same location. Do not add a second table above it while leaving the original below.
- Prefer `sourceTable.replaceWith(root)`, but only after all required data has loaded and passed validation. If loading fails, leave the original table untouched.
- Rebuild CSS from a clean slate, incrementally. `style-old.css` is only a historical experiment.
- Preserve Godfat's visual design and relevant CSS classes/variables wherever possible.
- Main view should touch both browser edges.
- Cells/columns should keep natural content-based widths; do not shrink to fit. Overflow should scroll horizontally.
- Avatar and text stay horizontal and centered.
- Do not add custom responsive `@media` rules or unsolicited changes to colors, sizes, avatar treatment, or layout. Match Godfat unless asked otherwise.

A content-sized inner view (e.g. max-content) inside a horizontal overflow container was discussed, but choose exact CSS after the new DOM exists. Do not copy old table-specific layout assumptions.

## Current repository state (last inspected)

Root files:
- `manifest.json`
- `scripts/content.js`
- `scripts/state.js`
- `scripts/content-old.js`
- `scripts/godfat/*-old.js`
- `scripts/dom/*-old.js`
- `scripts/features/*-old.js`
- `style-old.css`

Current manifest loads only `scripts/content.js` at `document_idle` for `https://bc.godfat.org/tracks*`. It does not load a CSS file. The previously discussed old script loading order is not the current runtime. `scripts/state.js` is not loaded.

At last inspection, `scripts/state.js` contained only:

```js
globalThis.oi = {
  banners: []
};
```

It is stale/unreferenced; do not treat it as active shared state or an agreed namespace architecture.

### Current `scripts/content.js`

```js
(() => {
  const today = new Date().toLocaleDateString("sv");
  const events = [...document.querySelector("#event_select").options].flatMap(({value, textContent}) => {
    textContent = textContent.trim();
    if (today < textContent.slice(0, 10) || today >= textContent.slice(13, 23))
      return [];
    return [{id: value, name: textContent.slice(25).split(" - ")[0]}];
  });

  console.log(JSON.stringify(events));
})();
```

This is the only completed new feature: find currently active events and log their IDs/names.

- `#event_select` is the event selector.
- Each option text was observed as `YYYY-MM-DD ~ YYYY-MM-DD: Name - description`.
- The tested format stayed the same across the Godfat regions checked; it is the site's option text, not browser-locale output.
- `new Date()` uses the system clock. `toLocaleDateString("sv")` formats the local calendar date as `YYYY-MM-DD`; `sv` is used only for sortable formatting, not because the user is in Sweden.
- Do not replace it with `toISOString().slice(0, 10)`: that uses UTC and can disagree with the local calendar date.
- Active interval is `start <= today && today < end`. ISO date strings can be compared lexically.
- The callback destructures `value` and `textContent`; reassigning the local `textContent` parameter after `trim()` does not modify the DOM option.
- `slice(0, 10)` gets start; `slice(13, 23)` gets end; `slice(25).split(" - ")[0]` gets the event title before the description.
- Keep bracket prefixes such as `[P]` and `[L]`. The user explicitly rejected stripping them.

On 2026-12-29, a tested selector had 102 options and these 5 active events (sample only; never hardcode them):

| ID | Name |
| --- | --- |
| `2026-11-27_1087` | `[P] Platinum Capsules` |
| `2026-11-27_1088` | `[L] Legendary Capsules` |
| `2026-12-28_1043` | `Sengoku Wargods Vajiras` |
| `2026-12-28_1089` | `Best of the Best` |
| `2026-12-28_1091` | `Ultra 4 Selection` |

## Godfat DOM research

Observed:
- `#event_select` exists and `eventSelect.form` exists on the inspected page.
- The captured form had 28 controls.
- `select[name="lang"]` fallback was unnecessary for that page.
- `document.querySelector(".table table")` found the same source table as `#N1A.closest("table")`.
- The source table had 205 rows in the captured page.
- `#N1A` is the No. position marker, not a Cat cell.
- Cat position cells match `td.position.cat[onclick]`.
- Observed onclick form: `pick('1A', event)`.

The source table is not needed for active-event filtering. It becomes relevant only when replacing the original table.

### Useful Godfat classes

- `.position`: position background/rarity.
- `.cat`: Cat cell.
- `.pick`: selectable cursor.
- `.picked`, `.picked_consecutively`: picked states.
- `.next_position`: next position.
- `.track_avatar_wrap`, `.track_avatar_clip`, `.track_avatar`: avatar markup.

Godfat uses CSS variables for rarity/background. Reuse relevant classes/content to preserve the original appearance. Rules targeting `table`, `th`, or `td` will not automatically style new divs; the extension CSS must cover its own elements.

When cloning content:
- Preserve useful classes and inner content.
- Do not duplicate source `id` attributes.
- Do not copy the original `onclick`; extension handles synchronized picking.
- Keep actual Cat links functional. Ignore clicks whose target is inside an `a`.

## Track marker research

Markers are embedded in onclick, e.g. `onclick="pick('1A', event)"`.

The old parser used regex to split/classify markers into several maps. The user found this hard to maintain. A simpler observed alternative is to use the **full marker string as the Map key**:

```js
const marker = cell.getAttribute("onclick").split("'")[1];
cells.set(marker, cell);
```

Observed markers:
- `1A`, `1B`: main positions.
- `1AG`: Guaranteed.
- `29AR`: Reroll.
- `29ARG`: Guaranteed Reroll.
- `1AX`, `1AGX`: score cells, excluded by `td.position.cat[onclick]`.

On a tested page with Guaranteed enabled:
- Main: 200 positions.
- Guaranteed: 179 marked cells.
- Rerolls: 3.
- Guaranteed Rerolls: 3.
- Total Cat marker cells: 385.
- Pages without rerolls had 379 marker cells.

The final 21 Guaranteed positions may be empty and have no marker. Do not assume every main position has a Guaranteed counterpart.

Guaranteed cells have explicit `G` markers in the inspected DOM. No sibling fallback was needed. Drop the old `nextElementSibling` fallback unless new evidence demonstrates it is necessary.

Old parser calculated count as main positions / 2 (A and B), requiring a nonzero even number. All loaded banners should have equal counts before rendering.

## Fetch and form research

Old implementation approach:
- Base URL: `new URL(location.href)`.
- Copy current form state into URL.
- Set the target event ID.
- Fetch with `fetch(url, {credentials: "same-origin"})`.
- Parse response using `new DOMParser().parseFromString(await response.text(), "text/html")`.

Captured form snapshot: no file inputs, multiple selects, textareas, disabled controls, or named parameters outside the form. These are observations for the tested page, not universal guarantees. Do not automatically port old fallback code.

Godfat may redirect fetched URLs to a canonical URL and remove default parameters. A redirected response still returned HTTP 200. Do not infer pick state from the final URL alone; inspect returned DOM/classes.

## Picking behavior decision

The user explicitly chose **Godfat's `pick` behavior**, not the old extension's seed-jump behavior.

Desired high-level flow:
1. User clicks a selectable position, e.g. `3A`.
2. For each active banner, fetch that event's page with the same `pick=3A` state.
3. Parse all responses.
4. Validate track counts.
5. Update all banners together so the same pick appears across them.

Do not use the Cat result link as the synchronized request source; that was the old behavior and jumped to a new seed.

Old click handler ignored anchor clicks, found `.mte-reroll` or `.mte-cell`, and read `data-position`. Preserve link-click exclusion.

Old concurrency handling used an integer `revision` to prevent slow older requests overwriting newer clicks. `AbortController` was discussed but no final implementation choice has been made. Decide when implementing this feature; do not introduce either mechanism before needed.

## Old code — reference only

Old runtime flow:

```text
init()
  find event selector/source table
  create root, status, view
  insert root and hide source table
  bind picking
  load()
    find active events
    fetch + parse all event pages in parallel
    validate equal track counts
    store pages
    render No. column and banners

click position
  ignore anchor clicks
  get selected marker
  fetch updated state for every banner
  reject stale request result
  validate counts
  update data and render
```

Reference files retained with `-old.js` suffix:
- `scripts/content-old.js`
- `scripts/godfat/events-old.js`
- `scripts/godfat/fetch-old.js`
- `scripts/godfat/form-old.js`
- `scripts/godfat/parser-old.js`
- `scripts/dom/elements-old.js`
- `scripts/dom/renderer-old.js`
- `scripts/features/pick-sync-old.js`

Do not assume this old split into state/form/events/fetch/parser/elements/renderer/pick-sync must be recreated. Choose the smallest sensible file structure as the new code grows.

## Next steps — one feature per task

Completed: **detect active events and log IDs/names**.

Next:

1. **Fetch active event pages**
   - Use the active event list already extracted from the selector.
   - Preserve current form values.
   - Set the event ID per request.
   - Fetch all active pages in parallel.
   - Parse response text into documents.
   - Add temporary diagnostic logs only where useful; remove after verification.
   - Do not build UI yet.

2. **Parse track data**
   - Inspect actual fetched DOM.
   - Extract Cat cells and full marker strings.
   - Use a marker-to-cell Map if it covers the required data.
   - Determine track count and Guaranteed availability.
   - Validate equal counts across banners.

3. **Create independent DOM elements**
   - Build only the required No., banner heading, columns, cells, and reroll elements.
   - Use classes/data attributes; no table elements or inline layout styles.
   - Preserve Godfat content/classes where appropriate.

4. **Render all active banners**
   - Render only after all pages are fetched and validated.
   - Replace the source Godfat table only when the new view is ready.

5. **Implement synchronized pick**
   - Ignore anchor clicks.
   - Read the clicked marker.
   - Fetch each active banner with the same Godfat pick state.
   - Prevent stale responses from overwriting newer clicks.
   - Preserve Godfat picked/next-position classes.

6. **Build CSS incrementally**
   - Root and horizontal arrangement first.
   - Then banner, columns, cells, rerolls, and No. column.
   - Keep natural widths and horizontal scrolling.
   - Match Godfat; do not redesign without instruction.

## Acceptance criteria

- Runs on Godfat `/tracks`.
- Detects all active events using the local calendar date.
- Displays all active banners side by side.
- Each banner shows its own event's data.
- A picked position synchronizes across all active banners using Godfat's `pick` behavior.
- Cat links retain normal Godfat navigation.
- Relevant Godfat visual and picked classes are preserved.
- Original table is replaced only after successful loading/validation.
- CSS controls layout; JS does not create a table or set inline layout styles.
- No legacy fallback, regex classifier, guard, or abstraction remains solely because it existed before.
