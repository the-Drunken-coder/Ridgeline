---
status: accepted
supersedes: ADR-0004; ADR-0001 in part
---

# Build Ridgeline as the tactical map package for Atlas and Atlas-like C2 applications

[ADR-0004](0004-tactical-mapping-toolkit.md) aimed Ridgeline at a broad range of applications, with a low barrier to entry, a domain-neutral core and packs built on a public extension API. That overstated the audience. Ridgeline's real users are Atlas and tactical, command-and-control applications like it. We now build Ridgeline for them: Atlas is the primary consumer and sets priority, and capability matters more than lightness or ease of general adoption. The pack split and the public extension API are cancelled, and SIDC symbology becomes a first-party capability. This supersedes ADR-0004 and part of [ADR-0001](0001-consumer-owned-workflows.md).

Decided 2026-12-09 in [Reposition Ridgeline as Atlas's map package](https://github.com/the-Drunken-coder/Ridgeline/issues/164), part of the [Capability catalog and Ridgeline for Atlas](https://github.com/the-Drunken-coder/Ridgeline/issues/163) map.

## Decisions

- **Audience.** Atlas first, then other tactical, Atlas-like and command-and-control applications. General-purpose MapLibre users are not a goal.
- **Atlas sets priority; the C2 audience sets shape.** Atlas's needs decide what gets built and when. Capabilities use general tactical terms and options, with no Atlas names, types or defaults in the public API. A need that cannot be expressed in general terms belongs in Atlas.
- **Display and interact, never decide.** Ridgeline displays located things in 3D space over terrain and turns user gestures into outputs. The application decides and acts. Ridgeline draws what the user is editing; the application draws what it plans to do. How user intent reaches the application (the action request) is designed separately.
- **Scope line.** Ridgeline takes any map capability these applications need, including tactical and symbol-centric ones, even when only Atlas uses it today. Data feeds, transport, authentication, persistence, business workflows and the clock stay in applications.
- **One-way dependency.** Applications import Ridgeline; Ridgeline never imports Atlas. Ridgeline's tests and **Capability catalog** run without Atlas code.
- **Capability over lightness.** Extensive capability beats a small bundle or a low barrier to entry. Size is measured on demand with `pnpm measure`; CI does not report or cap it.
- **No packs or public extension API.** First-party capabilities may use Ridgeline's internals. Third parties are not offered an equal-access extension seam. Direct MapLibre access under [ADR-0002](0002-maplibre-extension-access.md) remains for advanced rendering.
- **Packaging.** One package, `ridgeline-map`. Existing subpath entries such as `ridgeline-map/entities` keep working; a new subpath needs a heavy dependency to justify it.
- **SIDC symbology is first-party.** It ships inside `ridgeline-map` as a documented, tested capability with a catalog entry, not an opt-in add-on. `sidc-kit` stays a separate repository and becomes a runtime dependency that Ridgeline delegates rendering to. Ridgeline makes no military-standard compliance claim of its own.
- **Configure, then compose.** Adjust a capability through its options, or combine capabilities and their outputs. Copying a capability's source is a gap to fix, not a supported path.
- **Display motion.** Ridgeline may interpolate samples the application supplies, draw track trails and follow entities with the camera, keeping only the recent display positions it needs, bounded and clearable by the application. A library-owned clock, source history and replay controls stay out of scope.
- **Publishing.** `ridgeline-map` stays public on npm under MIT. Other C2 applications are welcome to use it; their requests are weighed after Atlas's.

## What changes from ADR-0004

Kept: display and interact without deciding, application ownership of data and time, display-side motion, configure-then-compose, delegated symbology without a compliance claim, and direct MapLibre access.

Dropped:

- The broad audience and the low barrier to entry as a goal.
- The domain-neutral core, the pack split, and the public extension API. The migration toward them was barely started: entities use 41 private viewport call sites and drawing uses 7 of 11 private internals ([capability inventory](https://github.com/the-Drunken-coder/Ridgeline/blob/a97c1ad5b677bdc16ecdecb46040653fde85d266/.scratch/capability-catalog/research/capability-inventory.md)). Its purpose was equal access for third-party packs, which is no longer a goal.
- Planned per-pack size reporting in CI.

## What changes from ADR-0001

Superseded: "the playground and Atlas are ordinary consumers" and the rule that a playground request belongs in the library only when it solves a reusable mapping need. Atlas is now the primary consumer whose needs set priority, and the playground is being replaced by the **Capability catalog**.

Kept: applications own authentication, networking, persistence, business workflows, the clock, source history, retention and replay controls. Ridgeline must run without Atlas's code, layouts, sample data, state or workflows.

## Considered options

- **Keep ADR-0004's general tactical toolkit.** Rejected because it describes an audience Ridgeline does not have, and the pack migration it requires is expensive work that only third parties would benefit from.
- **Make Ridgeline Atlas-only.** Rejected because Atlas-like C2 applications share the same map needs, and keeping Atlas names and decisions out of Ridgeline keeps the boundary between map and application clear.
- **Let Ridgeline decide for Atlas.** Rejected for the same boundary reason: workflow decisions differ between C2 applications, so they stay in the application.
- **Publish privately or as a git dependency.** Rejected because public npm costs nothing and keeps Ridgeline open to other C2 applications.
