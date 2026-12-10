import type { Properties, Viewport, ViewportEvents } from 'ridgeline-map';

export type DemoOption = { id: string; label: string } & (
  | { kind: 'select'; initial: string; choices: readonly (readonly [value: string, label: string])[] }
  | { kind: 'toggle'; initial: boolean }
  | { kind: 'range'; initial: number; min: number; max: number; step: number }
);
export type OptionValues = Readonly<Record<string, string | number | boolean>>;
export type CapabilityDemo = {
  options: readonly DemoOption[];
  events: readonly (keyof ViewportEvents<Properties>)[];
  mount(viewport: Viewport, context: {
    values: OptionValues;
    signal: AbortSignal;
    /** Receives subsequent option edits for this mount. */
    onChange(listener: (values: OptionValues) => void): void;
  }): (values: OptionValues) => string;
};
