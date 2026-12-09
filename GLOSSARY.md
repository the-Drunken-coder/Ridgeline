# Ridgeline

Ridgeline is the tactical map package for Atlas and Atlas-like command-and-control applications. It displays geospatial information and lets users interact with it; consumers supply the data and own the surrounding application workflows.

## Language

**Atlas**:
The primary **Consumer** of Ridgeline: a tactical command-and-control application whose needs set Ridgeline's priorities.

**Action request**:
An output describing what the user asked to happen to features, such as moving an asset to a chosen point. The consumer decides whether and how to act, and draws any preview of what it plans to do.
_Avoid_: Command, task, order

**Viewport**:
An interactive view of geographic features and their map context, defined by a camera and display capabilities.
_Avoid_: Map implementation, map engine

**Consumer**:
An application that uses Ridgeline to display and interact with geographic data. It owns the source data and decides which current state the viewport displays, including movement timing and historical views.

**Feature**:
A geographic object with a stable identity and point, line, or polygon geometry. Icons and labels are visual representations associated with features.

**Feature ID**:
The stable identity by which a consumer and viewport refer to the same feature across updates. Its identity does not change when its name, appearance, or location changes.

**Feature group**:
A named set of **Features** within a **Viewport** that shares one appearance and **Display name** rule, chosen by the **Consumer**. Every **Feature ID** stays unique across the whole **Viewport**, whichever group holds it.
_Avoid_: Layer, collection, store

**Visible feature**:
A **Feature** with any part inside the **Viewport**'s screen area and on the near side of the globe. A feature hidden only behind **Terrain** still counts as visible.
_Avoid_: On-screen feature, rendered feature

**Display name**:
The human-readable name of a feature, used in hover information and picker choices. Different features can share a display name while retaining distinct feature IDs.

**Selection**:
The set of feature identities chosen by the consumer and displayed as selected in the viewport. A map interaction is an input to that choice, not the choice itself.

**Rectangle selection**:
A selection request for features whose displayed representations intersect a user-drawn screen rectangle. The consumer decides how that request changes selection.

**Pick radius**:
The radius in CSS pixels of a circular pointer target centered on a point **feature**’s projected position. It applies to hover, click and right-click independently of the visible marker’s size.

**Radial picker**:
A circular arrangement of feature choices used to disambiguate overlapping or closely packed features at a clicked location.
_Avoid_: Cluster, action menu

**Geographic anchor**:
The fixed map location a context menu refers to. It is the coordinate where the user opened the menu and stays the same as the camera or nearby features move.

**Basemap**:
The background geographic content and its visual styling beneath consumer features.

**Projection**:
The way the geographic world is presented as a flat map or globe.

**Elevation data**:
Geographic height data from which terrain and hillshade are derived.

**Terrain**:
The elevated shape of the map surface.

**Terrain target**:
The location on terrain that a point-placement or ground-editing action would affect. It is distinct from the pointer's position on screen and may be unavailable when no valid terrain location can be determined.

**Hillshade**:
Shading derived from elevation data that makes the shape of the ground visible.

**Camera**:
The position and orientation of the map view, including its geographic center, zoom, bearing, and pitch. A sensor camera is a separate concept.

**Playground**:
A standalone application for developing and testing map experiences through the same public API available to consumers.

**Test scenario**:
A selectable playground example with sample features and interactions intended to exercise particular viewport capabilities.

**Capability**:
Something Ridgeline lets a **Consumer** do or show, such as the **Radial picker** or **Terrain visibility**. It is the unit a developer evaluates and adopts, distinct from a **Feature**, which is map data. Every capability is first-party; Ridgeline has no core/pack split.
_Avoid_: Feature (in the "product feature" sense), Pack, Plugin, Core (as a tier)

**Capability catalog**:
A standalone application listing every **Capability** with a live demonstration of each, its uses, limits and interactions with other capabilities. It replaces the **Playground** and the control lab.
_Avoid_: Demo page, showcase

**Capability entry**:
The single written home for one **Capability**: what it does, its uses, how to adopt it, its full contract, its limits and its related capabilities. The **Capability catalog** shows it beside the live demonstration, and other documentation links to it instead of repeating it.
_Avoid_: Capability doc, feature page

**Combination**:
A **Capability catalog** entry showing two or more **Capabilities** working together. It names the capabilities it uses, and their entries list it.
_Avoid_: Recipe, Example, Scenario

## Entities and attached geometry

**Entity**:
A located object that may move, have an altitude, and carry attached geometry.

**Icon**:
A two-dimensional symbol used to represent an entity or point feature.

**Model**:
A three-dimensional visual asset that can represent an entity.

**Representation**:
The visual form used to show an entity, such as its icon or model, without changing its identity.

**Heading**:
An entity's facing direction clockwise from geographic north, independent of its travel direction and sensor bearing. North is 0 degrees and east is 90 degrees.

**Altitude reference**:
The surface from which an entity's vertical position is measured, either the ground beneath it or sea level.

**Attachment**:
Geometry associated with an entity whose origin is the entity's center and whose placement follows that entity's location.

**Ground area**:
A two-dimensional region on the ground, including an attached zone beneath an entity.

**Airborne volume**:
A three-dimensional region in the air, including a zone surrounding an entity.

**Sensor camera**:
A camera carried by an entity, with a pointing direction and horizontal and vertical fields of view.
_Avoid_: Map camera

**Sensor bearing**:
The sensor's horizontal pointing direction clockwise from geographic north, independent of the entity's heading or travel direction. North is 0 degrees and east is 90 degrees.

**Sensor elevation angle**:
The sensor's vertical pointing direction relative to the local level horizon, with positive angles upward and negative angles downward. It is an angle, distinct from altitude or terrain elevation.

**Camera overlay**:
A four-sided directional polygon draped on terrain. Its boundary describes the camera direction and extent; optional terrain visibility divides its interior into approximately visible and hill-blocked regions.

**Terrain visibility**:
An estimate of whether hills obstruct the camera’s line of sight to ground inside its footprint. Missing elevation is unknown, not visible or blocked.

## Drawing

**Drawing**:
A geographic feature created through map drawing tools. Its meaning, such as a route or boundary, is assigned by the consumer.

**Ground drawing**:
A drawing whose geometry lies on the ground. It has no independent altitude or attachment to a moving feature.

**Drawing draft**:
A temporary version of a new or existing drawing that the consumer has not accepted. Discarding a draft leaves the accepted features unchanged.

**Shape definition**:
The defining geometry of a drawing, such as a circle's center and radius or an arrow's line. It preserves the drawing's shape-specific editing behavior.

**Accepted drawing change**:
A completed drawing change approved by the consumer. It is one application-history action, distinct from the individual actions used to prepare its draft.

**Editing session**:
Work on one drawing draft, including its geometry, appearance, and label. It ends when the consumer accepts the change or the user discards the draft.

**Vertex snapping**:
Positioning a drawing vertex at an eligible visible vertex. It copies the position without creating an attachment between features.

**Feature appearance**:
Style-derived display settings for geographic features, separate from accepted geometry and physical model settings.

**Highlight**:
The selected or hovered appearance applied by the viewport. It changes feedback, not consumer selection policy.

**Edge snapping**:
Positioning a drawing vertex on an eligible visible segment. It copies the position without creating an attachment between features.

**Polygon hole**:
An interior ring that excludes an area from a polygon. Its boundary lies strictly inside the exterior boundary and does not touch, cross, overlap or nest with another hole.

**Drawing segment**:
A directed edge between consecutive vertices of a line, arrow or polygon ring. Its distance and initial bearing describe movement from its start to its end.
