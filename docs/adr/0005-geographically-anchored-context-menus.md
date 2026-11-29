---
status: accepted
---

# Anchor location-specific context menus to the original click

A consumer may offer a location action and a feature action in the same viewport. The consumer chooses anchoring each time it opens a menu and supplies its actions. Ridgeline owns marker placement, menu positioning and dismissal. This extends the consumer ownership decision in [ADR-0001](0001-consumer-owned-workflows.md). The implementation is tracked in [issue #130](https://github.com/the-Drunken-coder/Ridgeline/issues/130).

- The anchor is the original right-click coordinate. Actions use that coordinate even after the camera or clicked feature moves.
- Ridgeline draws a small, themeable marker at the anchor. Pointer input passes through it so a drag can start there.
- Pan, zoom and resize reposition the same mounted menu adjacent to the anchor, preserving keyboard focus and consumer content.
- When the menu reaches an edge, place it on a side that fits. If space is insufficient, constrain it to the viewport and allow scrolling. The menu may cover the marker to keep every action reachable.
- Close the menu when its anchor leaves the viewport or passes behind the globe. Bringing that coordinate back into view leaves the menu closed. This keeps a location action visibly tied to its target while it is available.
- Escape dismisses the menu. A plain map click dismisses it and reaches the consumer as a normal click. A drag pans without selecting and keeps the menu open while the anchor is visible.
- Ordinary menus retain their current dismissal behavior. Existing content disposal and focus guarantees apply.
