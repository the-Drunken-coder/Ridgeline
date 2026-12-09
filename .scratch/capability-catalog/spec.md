# Spec: Capability catalog

**Status: draft, pending owner approval.** The owner approves this spec by merging the PR that adds it. Until then it authorizes no implementation.

**Kind:** spec

Map: [Capability catalog and Ridgeline for Atlas (#163)](https://github.com/the-Drunken-coder/Ridgeline/issues/163)
Decision record: [ADR-0007](https://github.com/the-Drunken-coder/Ridgeline/blob/d7006b1/docs/adr/0007-tactical-map-package-for-atlas.md). Glossary terms: **Capability**, **Capability catalog**, **Capability entry** ([GLOSSARY.md](https://github.com/the-Drunken-coder/Ridgeline/blob/d7006b1/GLOSSARY.md)); **Combination** is recorded in the glossary on an unmerged branch (see Open questions).
Research: [capability inventory](https://github.com/the-Drunken-coder/Ridgeline/blob/a97c1ad5b677bdc16ecdecb46040653fde85d266/.scratch/capability-catalog/research/capability-inventory.md) (branch `research/capability-inventory`).

Every requirement below restates a resolved child ticket of the map. The source ticket is named on each section. Decisions made by the coordinating agent under the owner's overnight delegation are listed under [Owner review](#owner-review).

## Problem Statement

Ridgeline's first audience is now Atlas and Atlas-like C2 applications (ADR-0007). Atlas developers, including agents, need to see every capability Ridgeline offers, what it does, its uses, its limits and how capabilities work together. Today that knowledge is spread over the README, `docs/viewport-tools.md` and a playground of scenarios. The playground is the weak part: many capabilities have no demo, several demos show consumer code rather than Ridgeline capabilities, and the control lab imports nothing from Ridgeline at all ([#165](https://github.com/the-Drunken-coder/Ridgeline/issues/165)). Nothing stops a new public capability from shipping undocumented and undemonstrated.

## Solution

Replace the playground and the control lab with a **Capability catalog**: a standalone app listing every shipped capability, grouped by what a developer is trying to do. Clicking a capability shows a live demo immediately, next to its single written home, the **Capability entry**. Capabilities that need non-obvious wiring together for a real Atlas job get **Combination** entries. Adding a capability means adding one entry and one demo in one folder, and CI fails when a public name has no home. The playground's browser tests are rebuilt against catalog demos, then the playground and control lab are removed. Hosting stays on the playground's current Vercel project.

Audience order: first the owner and Atlas developers (including agents); second, showing Ridgeline off. Tests do not drive catalog design.

## User Stories

1. As an Atlas developer, I want to see every Ridgeline capability in one list grouped by the job I'm doing, so that I find what exists without reading the source.
2. As an Atlas developer, I want to click a capability and see it live immediately, so that I judge it by behavior, not prose.
3. As an Atlas developer, I want one place that states a capability's uses, limits and full contract, so that I never reconcile two documents.
4. As an agent working in Atlas, I want capability entries inside `node_modules/ridgeline-map`, so that I can read them without network access to the catalog.
5. As an Atlas developer, I want to change a demo's options and see the map and the copyable code change together, so that I can paste a working configuration.
6. As an Atlas developer, I want to see the events my app would receive, so that I know what to listen for.
7. As an Atlas developer, I want entries for real jobs that need several capabilities wired together, so that I copy the non-obvious wiring instead of rediscovering it.
8. As a capability's author, I want to add one entry and one demo in one place, so that nothing else needs registering.
9. As the owner, I want CI to fail when a public name has no entry, so that the catalog cannot fall behind the package.
10. As the owner, I want the hosted catalog on the same Vercel project and the catalog as the local dev path, so that nothing about hosting or daily work gets harder.

## Catalog groups and entries

Source: [#166](https://github.com/the-Drunken-coder/Ridgeline/issues/166).

- **Entry size.** One entry per thing a developer adopts or turns on separately. Variants are options inside that entry's demo (for example pick radius and double-click zoom inside Clicking & hovering features; the six controls inside Map controls).
- **Groups, in this order, and their entries** (28 today, plus SIDC when it ships). The order within each group seeds each entry's `order`.
  1. **Map & terrain**: Map viewport, Basemaps & globe projection, 3D terrain, Hillshade, Camera control, Map controls
  2. **Data on the map**: Features & live updates, Feature styling & icons, Feature groups
  3. **Selection & interaction**: Selection & hover state, Clicking & hovering features, Hover cards, Radial picker, Context menus, Multi-selection (Shift-click, Alt-drag box), Rectangle query, Visible features
  4. **Drawing & measurement**: Drawing & editing, Drawing toolbar & inspector, Headless drawing session, Shape geometry & measurement, Coordinate helpers
  5. **Entities & sensors**: Entities with altitude, 3D models, Ground areas & airborne volumes, Sensor cameras & terrain visibility
  6. **Symbology**: SIDC symbols
  7. **Foundations**: Errors & diagnostics, Interaction ownership, Direct MapLibre access
- Every public capability gets a full entry with a live demo, plumbing included. Example: the Errors & diagnostics demo triggers "elevation unavailable" and shows the event.
- Each capability has exactly one home group.
- **Shipped capabilities only.** No "coming soon" entries. Planned work (SIDC, interpolation, trails, follow-camera) stays in GitHub issues. The Symbology group shows nothing until SIDC ships.
- **No Integrations group.** Outside pieces live in the entry that uses them: `sidc-kit` in SIDC symbols, GLB loading in 3D models, MapLibre access as its own Foundations entry.
- Consumer code from today's playground (motion animation, SIDC search panel, selection panel, Locate/Fit) gets no entries. It may appear as code inside demos where it helps.

## Capability entry format

Source: [#167](https://github.com/the-Drunken-coder/Ridgeline/issues/167), with metadata from [#170](https://github.com/the-Drunken-coder/Ridgeline/issues/170).

- **Home.** One Markdown capability entry per capability at `docs/capabilities/<id>.md`. The filename is the id. Entries ship in the npm package so Atlas developers and agents can read them from `node_modules`. The catalog shows the entry beside the live demo.
- **Sections**, fixed, in this order:
  1. What it does
  2. Uses
  3. Adopt (import path plus the smallest working snippet)
  4. Options and contract (the detailed tables and rules now in the README)
  5. Limits and constraints
  6. Related (combination entries and neighbouring capabilities)
- The full contract lives in the entry, so no second home exists.
- **Frontmatter** (YAML): `title`, `group` (one of the 7 groups), `summary` (one line for the README and catalog index), `order` (position within the group), `covers` (the public names the entry owns).
- **Source TSDoc** stays short for editor hovers and links to the entry. It never restates limits.
- **README** keeps the pitch, install, first viewport, core design decisions, running locally and releasing. Its capability sections become a grouped list, one line per capability, linking to the entry and its hosted catalog page (relative links don't resolve well on npmjs.com).
- **`docs/viewport-tools.md`** is split into the matching entries, then deleted. `performance.md`, `support.md`, `ci-validation.md` and the ADRs stay.

## Combinations

Sources: [#169](https://github.com/the-Drunken-coder/Ridgeline/issues/169), [#175](https://github.com/the-Drunken-coder/Ridgeline/issues/175), metadata from [#170](https://github.com/the-Drunken-coder/Ridgeline/issues/170).

- **What earns an entry.** A Combination entry exists only for a real Atlas job that needs 2+ shipped capabilities wired together in a non-obvious way, with its own live demo. It is named after the job, not its parts. Simple pairings get only a cross-link.
- **Placement.** Combinations get their own **Combinations** section after the 7 groups. Each capability keeps exactly one home group.
- **Interaction and conflict facts** live in **Limits and constraints** of the capability whose behavior changes (for example "drawing suppresses double-click events" lives in Clicking & hovering features). Other entries link to it. Combination entries link to these facts and never restate them. No central interaction matrix.
- **Cross-links.** Each combination declares the capabilities it uses. The "Used in" list in each plain entry's Related section and catalog page is built automatically from those declarations. Hand-written neighbour links sit below it.
- **Format.** `docs/capabilities/combinations/<job>.md`, shipped in the package. It reuses the capability entry sections: Adopt holds the wiring code; Limits and constraints holds links only. Frontmatter: `title`, `summary`, `uses` (2+ capability ids). No `covers`, because combinations own no API.
- A capability never needs a combination.

### Launch set

| Combination | File | Uses |
| --- | --- | --- |
| Follow an aircraft's sensor footprint over terrain | `follow-sensor-footprint.md` | Entities with altitude, Sensor cameras & terrain visibility, 3D terrain |
| Keep an in-view asset list in step with the map | `in-view-asset-list.md` | Visible features, Feature groups, Selection & hover state, Camera control |
| Act on a unit from the map | `act-on-a-unit.md` | Clicking & hovering features, Context menus, Selection & hover state, Camera control |

- **In-view asset list:** the list shows one group's on-screen features, highlights the selected or hovered unit's row, and selects and flies to a unit from its row.
- **Act on a unit:** double-click focuses a unit (map zoom suppressed), right-click opens an action menu, and the menu acts on the current selection (right-clicking an unselected unit selects it first).
- **Sensor footprint:** uses an icon aircraft, not a 3D model. 3D models stays a neighbour link.
- Demo content (scripted aircraft path, sample asset group) is demo code, not a capability.
- **Left out of the launch set:** draw an operating area (Atlas's area is fixed data); select every unit in an area (Alt-drag box already does it); pick a spot for an order (rejoins from the action-request map if it earns an entry); place a symbol where the operator clicks (rejoins when SIDC ships); show moving tracks (rejoins when interpolation and trails ship). The catalog adds a combination only when a job clears the bar.

## Add-a-capability contract and `pnpm check:capabilities`

Source: [#170](https://github.com/the-Drunken-coder/Ridgeline/issues/170).

- **Contract.** One folder, two files that share the id, nothing else to register:
  - capability: `docs/capabilities/<id>.md` (shipped in npm) and `docs/capabilities/<id>.demo.ts` (the live demo, not shipped);
  - combination: the same pair under `docs/capabilities/combinations/`.
- The catalog, the README list and the "Used in" links are all built from these files.
- **Public capability.** Every public name has exactly one home: each runtime export, `Viewport` method, viewport event, `MapConfiguration` key and `InteractionOptions` key is claimed by exactly one capability entry's `covers`. No exemptions, plumbing included.
- **`pnpm check:capabilities`**, part of `pnpm check` and CI, reads the public surface with the TypeScript compiler. It follows the existing `check:tickets` pattern and fails when:
  - a public name is unclaimed or claimed twice;
  - a claim names something no longer public;
  - a fixed section is missing or out of order;
  - the demo file is missing;
  - the group is invalid;
  - a `uses` id is unknown or lists fewer than 2;
  - a covered name is missing from the entry's Options and contract section;
  - the generated README list is stale.
- **README list** is generated between markers by `pnpm capabilities:sync`.
- **Tests.** An entry needs no test of its own (see [Browser tests](#browser-test-migration)).
- **Contributor instructions.** `docs/capabilities/README.md` describes this contract, with a pointer from `AGENTS.md`.

## Workbench layout

Source: [#168](https://github.com/the-Drunken-coder/Ridgeline/issues/168). Prototype (throwaway, never merged): branch [`t3/prototype-catalog-layout`](https://github.com/the-Drunken-coder/Ridgeline/tree/t3/prototype-catalog-layout) at `1efd68f`; [screenshot](https://github.com/the-Drunken-coder/Ridgeline/blob/1efd68f10fd8fb514b8ec9c607ebb113e18cd144/playground/catalog-prototype/screenshots/A-radial-picker.png). Prototype code, demo set and sample text are illustrative only.

- **Three panes.**
  - Left: the grouped capability index with sidebar search, followed by the Combinations section.
  - Middle: the live map with the entry's options bar underneath.
  - Right: the entry's group, title and summary, then **Guide / Code / Events** tabs. Guide holds the capability entry's sections.
- **Quick switcher.** `/` anywhere outside a text field opens a keyboard overlay that finds and jumps to a capability. Enter opens the top match; Escape closes it. It sits on top of the sidebar search and does not replace it.
- **One persistent live map** is reused across entries, so picking an entry swaps its demo instantly with no reload.
- **Options** update the map and the copyable code snippet together.
- **Events tab** logs what the app receives (`selectionrequest`, `click`, `diagnostic`, …) for the events the entry declares.
- **Entry URL.** Each entry and combination has its own shareable catalog URL keyed by its id.
- **Ready state.** The catalog announces an accessible ready status when a demo has mounted ([#177](https://github.com/the-Drunken-coder/Ridgeline/issues/177)).
- **Quality bar.** Refined UI with interactive demos (map Notes).

### Demo module requirements

Sources: [#170](https://github.com/the-Drunken-coder/Ridgeline/issues/170), [#177](https://github.com/the-Drunken-coder/Ridgeline/issues/177).

- Every entry and combination has a demo at the path above.
- **Demos are disposable.** A demo mounts against the shared viewport with a lifetime signal and must release everything when it ends: listeners, fetches, timers, features, sessions.

## Browser test migration

Source: [#177](https://github.com/the-Drunken-coder/Ridgeline/issues/177).

- **Smoke and lifecycle test.** One test visits every entry and combination demo in sequence on the one persistent map, not one fresh page per demo. On each switch it fails on a page error; on features, selection, drawing session or pending requests left from the previous demo; or if the next demo does not reach ready.
- **Two targeted tests** in `tests/catalog/`, no more at launch:
  - **3D models demo:** a model draws real pixels (via `waitForVisible`), hovering shows the tooltip, and clicking selects it. Leaving the entry while model fetches are held open releases them with no late registration or error.
  - **Drawing demo:** finishing a line shows the selection event in the Events pane, and clicking empty map clears it.
- **How a test reaches a demo:** by the entry's catalog URL. Tests assert through what a person sees: options bar controls by accessible label, the Events pane, the ready status, and map pixels. No test-only ids or hooks.
- **Harness:** Playwright against the built catalog preview, SwiftShader, network map resources stubbed from `tests/fixtures/`, one worker, `failOnFlakyTests`, `claimBrowserRun`. The style/terrain stub routes move into one shared helper. `pnpm test:catalog:browser` replaces `pnpm test:playground:browser` in `validate` and CI.
- **Dropped, not migrated:**
  - motion/measurement scenario tests (they test the playground's own harness);
  - the failed-reset revision race (playground app code; library ordering stays covered);
  - the model UI walkthrough steps (unload, replace, distance switch, remove), already covered by the library model suites;
  - the pixel-readiness self-test (`tests/browser-observation.test.ts` keeps the helper's polling semantics).
- The catalog tests must pass in CI before `tests/playground/` is deleted.

## Removal plan and order

Source: [#178](https://github.com/the-Drunken-coder/Ridgeline/issues/178).

### Step 1: move the model assets (before any catalog code)

- Move `playground/public/entity-models/` (four `.glb` files, `sources.json`, `credits.html`, `Kenney-License.txt`) to `assets/entity-models/`.
- Set `publicDir: 'assets'` in the playground's Vite config (and later the catalog's) so `/entity-models/*.glb` URLs stay unchanged.
- Re-point in the same change: `scripts/measure-models.mjs`, `scripts/model-workloads.ts`, `scripts/compare-cpu.mjs`, `tests/model-glb.test.ts`, `tests/model-workloads.test.ts`.
- `credits.html` must keep shipping with the hosted site (CC BY attribution).

### Step 2: remove the control lab (any time after this spec is approved)

- Delete `control-lab/`; its entry in `pnpm-workspace.yaml` (keep the file for `allowBuilds`); the `dev:controls`, `build:controls`, `test:controls` and `test:controls:browser` scripts; the `controls` cases in `scripts/browser-resources.mjs` and `scripts/test-browser-app.mjs`; the CI `control-browser` job, its `build:controls` step in `consumer-builds`, and its names in `browser-reports` needs, `validate` needs and `scripts/check-validation.mjs` `requiredJobs`.
- Remove control-lab lines from docs in the same step.
- Its select-and-move-order flow stays reachable at [control-lab at d7006b1](https://github.com/the-Drunken-coder/Ridgeline/tree/d7006b136c599f10f879c673770b172757b7f13a/control-lab) for the future action-request map.

### Step 3: swap the playground for the catalog (one cutover PR, last)

- The catalog is built alongside the playground in its own app: `catalog/`, `vite.catalog.config.ts`, `dev:catalog`, `build:catalog`. The playground keeps deploying until cutover.
- **Cutover gate.** The cutover PR merges only when all hold:
  - `pnpm check:capabilities` passes (every public name has an entry and a demo);
  - the three launch combinations are in;
  - the replacement browser tests are green in CI;
  - the PR's Vercel preview serves the catalog, with the model demo and `/entity-models/credits.html` loading.
- **Vercel:** same project, same domain, Git integration unchanged. The cutover PR commits a root `vercel.json` with `buildCommand: "pnpm build:catalog"` and `outputDirectory: "catalog-dist"`.
- **Browser tests:** `tests/playground/`, `playwright.playground.config.mjs` and the `playground-browser` CI job are deleted in the cutover PR, in the same change that adds their replacements and the catalog browser job. Only `validate` is a required check, so no branch-protection change.
- **Measurement:** `tools/model-measurement/` stays. `scripts/bundle-size.mjs` measures `catalog-dist` instead of `playground-dist`. `.gitignore` swaps `playground-dist/` for `catalog-dist/`.
- **`pnpm dev`** starts the catalog.
- **Deleted outright:** `playground/` (including the SIDC Kit scenario and the "Moving features → Measure 10s" control), `vite.playground.config.ts`, `build:playground`, `test:playground:browser`, and `playground` in `tsconfig.json`'s `include` (replaced by `catalog`); the `sidc-kit` dev dependency (SIDC work re-adds it as a runtime dependency under ADR-0007).
- **"Measure 10s"** is dropped, not rebuilt. Recorded results in `docs/performance.md` stay as history; its re-run sentence says the tool was retired with the playground.
- **Docs rewritten:**
  - `README.md`: playground and control-lab sections become a short catalog section (`pnpm dev`, hosted link); the command list drops removed scripts.
  - `CODE_CONVENTIONS.md` playground and control-lab lines, `docs/conventions/testing.md`, `docs/ci-validation.md`, `AGENTS.md`'s control-lab pointer, and `playground` wording in `src/` comments.
  - `GLOSSARY.md`: remove the playground terms; reword **Capability catalog** so it no longer says it "replaces" anything.
- **Untouched (history):** ADRs, `.scratch/` records, `docs/support.md`, `docs/consumer-testing-audit.md`, dated records in `docs/performance.md`.

## Protected guarantees

- ADR-0007: Ridgeline never imports Atlas; its tests and the catalog run without Atlas code. No Atlas names, types or defaults in the public API. Combination names describe jobs in general tactical terms.
- Each capability has exactly one written home and one home group.
- The catalog shows shipped capabilities only.
- Tests do not drive catalog design: no test-only ids or hooks.
- Hosting stays on the current Vercel project and domain.

## Out of Scope

- Exposing user intent to the application (the action request). It gets its own wayfinder map, seeded with the control lab's select-and-move-order flow.
- Building the SIDC symbol tools, and merging `sidc-kit`'s code into Ridgeline.
- Interpolation, trails and follow-camera.
- Refactoring the playground. It is replaced, not migrated.
- Rebuilding a frame-rate measurement tool.

## Owner review

These decisions were made by the coordinating agent under the owner's overnight delegation on 2026-12-09. Each is reversible. Merging this spec accepts them; the owner may change any of them first.

- **[#168](https://github.com/the-Drunken-coder/Ridgeline/issues/168) Layout:** Workbench (A) plus Stage's (B) `/` quick switcher. Rejected: B as the whole layout (hides limits behind a fold) and C, the docs article (code and contract below the fold).
- **[#170](https://github.com/the-Drunken-coder/Ridgeline/issues/170) Q1:** "public capability" means every public name (runtime exports, `Viewport` methods, events, `MapConfiguration` and `InteractionOptions` keys) has exactly one home, no exemptions.
- **[#170](https://github.com/the-Drunken-coder/Ridgeline/issues/170) Q2:** the add-a-capability contract is one folder, two files sharing the id, nothing else to register.
- **[#175](https://github.com/the-Drunken-coder/Ridgeline/issues/175) Launch set:** the three combinations above, with five candidates left out.
- **[#177](https://github.com/the-Drunken-coder/Ridgeline/issues/177) Browser tests:** one sequential smoke/lifecycle test, two targeted tests, playground-only tests dropped.
- **[#178](https://github.com/the-Drunken-coder/Ridgeline/issues/178) Removal plan:** three-step order, cutover gate and committed `vercel.json`. Two calls the plan flagged for the owner:
  - **Dropping "Measure 10s"** rather than rebuilding it in the catalog.
  - **`pnpm dev` opens the catalog** after cutover.
- The nine technical decisions in "Technical decisions settled while drafting", made by the coordinating agent.

## Technical decisions settled while drafting

The draft listed nine technical gaps. The coordinating agent settled them under the owner's overnight delegation, following the owner's rule that technical calls are the agent's. They are listed under Owner review.

1. **"Used in" ships in the Markdown.** `pnpm capabilities:sync` writes each entry's "Used in" list between markers in its Related section, as well as the README list. `pnpm check:capabilities` fails when either is stale. *Why:* agents and developers reading the installed package see the same links as the catalog, and CI keeps them true.
2. **Combination sections.** Combinations use the same six sections. Their Options and contract section lists the options of the capabilities they use that the job sets, each linking to its owning entry, and declares no API of its own. The fixed-section check applies unchanged, and the "covered name appears in Options and contract" rule does not, because combinations have no `covers`. *Why:* one format and one renderer, with no restated contracts.
3. **Demo module shape.** Each `<id>.demo.ts` default-exports `{ options, events, mount }`. `options` declares the options bar controls and their defaults. `events` lists the viewport event names the Events tab logs. `mount(viewport, { values, signal })` starts the demo and returns a function that renders the code snippet for the current option values. All cleanup hangs off `signal`. *Why:* the options bar, code snippet and Events tab come from data, and the lifetime signal is what the smoke test enforces.
4. **Catalog URL form.** `/<id>` for capability entries and `/combinations/<id>` for combinations, using history routing with a Vercel rewrite to the catalog app. *Why:* readable, stable links that match the file layout; the prototype's `?cap=` form was throwaway.
5. **README and docs timing.** The README rewrite and the `docs/viewport-tools.md` split land in the cutover PR. Before cutover there are no hosted links, and the entries' Markdown lives on the cutover branch. *Why:* `main` never links to a page that is not hosted yet.
6. **`CODE_CONVENTIONS.md`.** The cutover PR rewrites its Documentation section: public behavior and contracts live in capability entries, and the README keeps the pitch, setup, design decisions and the generated capability list. *Why:* it brings the conventions into line with the decision in #167.
7. **Package contents.** `docs/capabilities/README.md` is contributor guidance and does not ship in npm. Entries and combination entries do. *Why:* consumers need the entries, not the contributor rules.
8. **Glossary.** The cutover PR removes **Playground** and **Test scenario**, which is the term's actual name in `GLOSSARY.md`. **Combination** is on `main` ([#176](https://github.com/the-Drunken-coder/Ridgeline/pull/176)).
9. **Catalog app stack.** Plain TypeScript with Vite and no UI framework, like the playground and the prototype. *Why:* there is no extra runtime dependency, it matches the existing precedent, and the catalog uses only the public library.
