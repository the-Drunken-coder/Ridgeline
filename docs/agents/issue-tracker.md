# Issue tracker: GitHub Issues

Use [Ridgeline's GitHub Issues](https://github.com/the-Drunken-coder/Ridgeline/issues) as the authoritative tracker for spec publication, implementation tickets, status, discussion, and dependencies. Feature requirements remain in versioned specs as described below.

**PRs as a request surface: no.**

New tracker artifacts use one kind label: `kind:spec`, `kind:ticket`, or `kind:map`. Keep the existing triage and Wayfinder labels alongside the kind. Create missing kind labels when publishing. For new local artifacts record the matching `**Kind:** spec`, `ticket`, or `map`.

## Conventions

- Publish one GitHub issue per ticket. Apply the labels in [triage-labels.md](triage-labels.md); fully specified implementation tickets use `ready-for-agent`.
- Publish a feature spec as a GitHub issue labelled `spec`, or reuse its existing issue. Link the versioned source when available.
- Attach each implementation ticket to its source spec by a named link. Include its complete acceptance criteria and context, with GitHub URLs rather than relative filesystem links in issue bodies.
- Use native GitHub blocking dependencies. A readable "Blocked by" section supplements those relationships; it does not replace them.
- GitHub issue state, labels, assignees, and comments are authoritative. Local `.scratch` tickets are historical planning artifacts or working drafts, not a second live tracker. Migrated files link to their canonical GitHub issue.
- Keep generated evidence in ignored `.artifacts/`. For runs worth preserving, follow [evidence promotion](../evidence-promotion.md).

## Canonical requirements

Keep feature requirements in `.scratch/<feature-slug>/spec.md` on the feature branch. Until that exists, use the source named in the ticket. When importing a GitHub spec, include its URL and import date. Settle and record details within the agreed scope. Respect existing decisions and escalate conflicts that cross [ownership boundaries](../../AGENTS.md).

## Implementation tickets

Describe the observable result, relevant failures and how to check them. For parallel work, distinguish blockers to starting from dependencies needed for acceptance. Identify who verifies the combined behavior, especially when tickets share state.

For local historical tickets and working drafts, place metadata before the first `##` section. Use `Spec: [Feature name](../spec.md)` and a `## Acceptance criteria` section with nonempty list items. `pnpm check:tickets`, included in `pnpm check` and CI, checks these local files under `.scratch/*/issues/`; it does not validate GitHub issue bodies or state. Migrated snapshots instead supply a `Canonical issue:` Markdown link to an issue in this repository and are exempt from local metadata requirements. Local wayfinding tickets are exempt when their `Type:` is `research`, `prototype`, `grilling`, or `task` and a sibling `map.md` exists. Reviewers still judge scope, dependency completeness, and whether the criteria prove the required behavior. Published GitHub tickets use the absolute links and native dependencies described above.

## Closeout record

Summarize the checks, outcomes and remaining gaps on the ticket. For shared work, link one result for the combined revision. Recheck affected behavior after changes. Resolve only when acceptance criteria and dependencies are satisfied.

## When a skill says "publish to the issue tracker"

Create or update the GitHub issue in `the-Drunken-coder/Ridgeline`. Check for an existing matching issue before creating a duplicate. Writing or pushing a Markdown file alone does not publish a tracker issue.

For multiline bodies, use a structured API payload or a temporary file with `gh issue create --body-file`. Create tickets first, then wire native dependencies once their GitHub identities exist. Verify the published body, labels, and relationships.

## When a skill says "fetch the relevant ticket"

Fetch the GitHub issue body, comments, labels, state, and relevant blocking relationships. If given an older local ticket, follow its canonical GitHub link when present. Read linked spec and supporting context before implementation or review.

## Wayfinding operations

- **Map**: a GitHub issue labelled `wayfinder:map`.
- **Child ticket**: a native sub-issue of the map, labelled `wayfinder:research`, `wayfinder:prototype`, `wayfinder:grilling`, or `wayfinder:task`. Create missing labels when first needed.
- **Blocking**: native GitHub issue dependencies. Keep named blocker links in the body for readability.
- **Frontier**: list the map's open sub-issues, exclude assigned issues and those with open blocking dependencies, and take the lowest issue number first.
- **Claim**: assign the ticket to the developer driving the work before starting it.
- **Resolve**: post a resolution comment, close the issue, and add a named link with a one-line gist to the map's Decisions so far.
- **Historical maps**: existing local maps and resolved decision tickets remain historical records; migrate them only when requested or resumed. New implementation work uses GitHub Issues.

## Native relationship APIs

GitHub's [issue dependency API](https://docs.github.com/en/rest/issues/issue-dependencies) manages blocking relationships; its [sub-issue API](https://docs.github.com/en/rest/issues/sub-issues) manages map membership. Create relationships with issue IDs, not issue numbers. Read them back after writing. If permissions or platform support prevent a native relationship, report the limitation and retain explicit named links rather than claiming the relationship exists.
