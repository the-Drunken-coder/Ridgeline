# Reviewing Ridgeline

Use Craftstack’s `code-review` workflow. Check standards against the applicable [code conventions](../../CODE_CONVENTIONS.md) and behavior against the request and any [linked spec](issue-tracker.md#canonical-requirements).

Trace changed guarantees through callers and state owners. For example, check what the consuming app observes if a callback replaces active work or the camera moves under a stationary pointer. For PR feedback, check inline threads, review bodies and conversation comments against the current behavior.

Choose [tests](../conventions/testing.md) for the risk. `pnpm test` runs the Node suite. Use browser checks for interactions and rendering, and `pnpm validate` for broader local coverage. See [CI validation](../ci-validation.md) for coverage limits.

Report what you exercised, what you inferred from inspection and any remaining gaps. Check current hosted results and outstanding findings before claiming merge readiness.
