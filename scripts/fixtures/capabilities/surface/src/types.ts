interface Lifecycle { destroy(): void }
export interface Viewport extends Lifecycle {
  readonly ready: Promise<void>;
  on: () => void;
}
export type ViewportEvents = { destroy: undefined };
export type MapConfiguration = { terrain: boolean };
export type InteractionOptions = { selection?: boolean };
