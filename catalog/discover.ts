import type { CapabilityDemo } from './demo';
import { orderEntries } from './entries';
import type { Entry } from './entries';

const documents = import.meta.glob<Entry>([
  '../docs/capabilities/*.md', '../docs/capabilities/combinations/*.md',
  '!../docs/capabilities/README.md', '!../docs/capabilities/combinations/README.md',
], { query: '?catalog-entry', import: 'default', eager: true });

const demos = import.meta.glob<CapabilityDemo>([
  '../docs/capabilities/*.demo.ts', '../docs/capabilities/combinations/*.demo.ts',
], { import: 'default', eager: true });

export const entries = orderEntries(Object.values(documents));
export function demoFor(entry: Entry): CapabilityDemo {
  const demo = demos[`../docs/capabilities/${entry.id}.demo.ts`];
  if (!demo) throw new Error(`Missing demo for ${entry.title}`);
  return demo;
}
