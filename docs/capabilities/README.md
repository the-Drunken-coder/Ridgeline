# Contributing a capability

Add two files here for each shipped capability. The catalog discovers them by filename. Use lowercase kebab-case for capability and combination ids such as `3d-models`. Each segment contains ASCII lowercase letters or digits, with one hyphen between segments.

- `<id>.md` owns the written guide and public contract. Use the filename without its extension as the capability id.
- `<id>.demo.ts` default-exports a [CapabilityDemo](../../catalog/demo.ts). Use the public package API and clean up resources when the demo's signal aborts. The [map viewport guide](map-viewport.md) and [demo](map-viewport.demo.ts) are a working pair.

## Write the guide

Start the Markdown with YAML frontmatter. Set `title`, a one-line `summary`, an integer `order` within the group, one `group`, and a `covers` list. Choose from Map & terrain, Data on the map, Selection & interaction, Drawing & measurement, Entities & sensors, Symbology, and Foundations.

Give every public name exactly one home. Use the spelling consumers import for runtime exports, including aliases and package subpath exports such as `attachEntities` from `ridgeline-map/entities`. For the other names, qualify each claim as shown below.

| Public surface | Example claim |
| --- | --- |
| Runtime export | `createViewport` |
| Viewport method | `Viewport.destroy` |
| Viewport event | `event:destroy` |
| Map configuration key | `MapConfiguration.terrain` |
| Interaction option key | `InteractionOptions.boxSelection` |

Use these six level-two headings in order.

1. **What it does** describes the observable behavior.
2. **Uses** gives concrete jobs the capability supports.
3. **Adopt** shows the public import and the smallest working snippet.
4. **Options and contract** names every `covers` claim exactly as spelled and explains its behavior.
5. **Limits and constraints** documents boundaries and interactions that change its behavior.
6. **Related** starts with the following two lines. Put hand-written neighbour links below them.

```md
<!-- used-in:start -->
<!-- used-in:end -->
```

## Add a combination

Put the same Markdown and demo pair in `combinations/` for a job that needs two or more capabilities working together. Set `title`, `summary`, and `uses` in frontmatter. List distinct capability ids in `uses`. Combinations appear in their own group and claim no API names. Use the same six sections. Link from **Options and contract** to the owning entries for the options the combination sets.

## Update and verify

Run `pnpm capabilities:sync` to refresh the grouped list in the root README and the Used in links in Related. Commit those generated changes with the two files.

Run `pnpm check:capabilities` to check entries and generated content against the compiler's public surface. `pnpm check` runs this check alongside ticket validation and type checking.
