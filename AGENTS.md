# Ridgeline

## Agent skills

Use Matt Pocock's skills for feature discovery, planning, implementation, and review. P-Stack is disabled for this repository.

- For an existing feature request, use `matt-triage`. Use `matt-grill-with-docs` to settle open behavior questions and `matt-to-spec` to capture the agreed requirements.
- For approved work, use `matt-to-tickets` when it needs splitting and `matt-implement` when implementation is authorized. Follow the [GitHub tracker conventions](docs/agents/issue-tracker.md) and [triage labels](docs/agents/triage-labels.md).
- For terminology and architectural decisions, follow the [domain guide](docs/agents/domain.md). For code review, use `matt-code-review` with the [review procedure](docs/agents/review.md).

## Project requirements

Project-specific requirements, accepted decisions, and authority boundaries override generic workflow preferences.

Read the relevant project context before planning, changing, or reviewing work:

- [README.md](README.md) for package setup, capability links and catalog validation.
- [Capability contributor guide](docs/capabilities/README.md) for adding entries, pairing demos and checking coverage.
- [CODE_CONVENTIONS.md](CODE_CONVENTIONS.md) and its applicable topic files for coding standards.
- [GLOSSARY.md](GLOSSARY.md) and relevant [ADRs](docs/adr/) for domain terms and accepted decisions.
- Existing `.scratch/<feature>/spec.md` files and linked tickets for feature requirements and approval evidence.
- The relevant `package.json` for current commands. For the future action-request map, see the [archived select-and-move-order flow](https://github.com/the-Drunken-coder/Ridgeline/tree/d7006b136c599f10f879c673770b172757b7f13a/control-lab).

Every worker and reviewer brief must identify the applicable document paths and sections above, tracker links, protected guarantees, and required verification. Each agent must read that context before acting.

Versioned feature specs own approved requirements. Honor a ticket's explicit canonical-source provenance while versioned publication is pending. Report required documents missing from the checkout before affected implementation; preserve their originals rather than reconstructing copies.

Preserve approved requirements and accepted decisions. Distinguish them from drafts, prototypes, and provisional implementation ideas using explicit approval evidence. A spec filename, readiness label, or open issue does not establish approval or authorize new work. Report uncertain or conflicting approval status before affected implementation; do not relabel historical records by assumption.

Agents may make reversible internal design decisions within the authorized scope. Document significant decisions and rationale in the existing project documents, using [docs/adr/](docs/adr/) for architectural decisions. When an authorized change supersedes an ADR, link the old and new decisions in both directions and preserve the original rationale and history. Surface conflicts with an accepted decision before changing it. Ask the user before changing product scope, breaking public APIs, or revising explicitly protected guarantees.

[GitHub Issues](https://github.com/the-Drunken-coder/Ridgeline/issues) own ticket status, discussion, and dependencies. Reuse existing tickets; retain local ticket snapshots as history rather than a second tracker. Workflow setup does not authorize starting the backlog, coordinators, schedules, or deployments. Open a PR or merge only when explicitly requested.
