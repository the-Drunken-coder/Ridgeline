---
status: superseded in part by ADR-0004 and ADR-0007
---

# Keep application workflows with consumers

Ridgeline's public API is designed for consuming applications generally; consumers supply feature data and own authentication, application networking, persistence, and business workflows. The playground and Atlas are ordinary consumers: the library must remain usable without their code, layouts, sample data, state, or workflows. A playground request belongs in the library only when it solves a reusable mapping need, and preserving this boundary takes precedence over shortcuts that make the playground easier to build.

Clarified 2026-10-11: consumers also own time selection, sample history, interpolation, replay, retention and camera-follow policy. They send the current geometry and pose through the feature API and choose camera changes through the camera API. Ridgeline owns the current display snapshot, rendering resources and interaction drafts. Keeping temporal data policy in the application lets consumers choose their own data formats and update schedules without adopting a library-managed timeline.

Superseded in part 2026-11-25 by [ADR-0004](0004-tactical-mapping-toolkit.md): packs may now provide display-side interpolation, track trails and follow-camera behavior. The rest of this decision, including application ownership of the clock, source history, retention and replay controls, still applies. The text above is preserved as originally recorded.

Superseded in part 2026-12-09 by [ADR-0007](0007-tactical-map-package-for-atlas.md): Atlas is no longer an ordinary consumer. It is the primary consumer whose needs set priority, and the playground is being replaced by the capability catalog. Application ownership of authentication, networking, persistence, business workflows, the clock, source history, retention and replay still applies, and Ridgeline must still run without Atlas code.
