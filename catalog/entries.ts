export const groups = [
  'Map & terrain', 'Data on the map', 'Selection & interaction', 'Drawing & measurement',
  'Entities & sensors', 'Symbology', 'Foundations', 'Combinations',
] as const;

export type Entry = {
  id: string;
  title: string;
  group: typeof groups[number];
  summary: string;
  order: number;
  covers: string[];
  uses: string[];
  sections: { title: string; html: string }[];
};

export function orderEntries(entries: readonly Entry[]): Entry[] {
  return [...entries].sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group)
    || a.order - b.order || a.title.localeCompare(b.title));
}

export function entryPath(entry: Entry): string { return '/' + entry.id; }

export function entryAtPath(entries: readonly Entry[], pathname: string): Entry | undefined {
  if (pathname === '/') return entries[0];
  return entries.find(entry => entryPath(entry) === pathname.replace(/\/$/, ''));
}

export function searchEntries(entries: readonly Entry[], query: string): Entry[] {
  const phrase = query.toLowerCase().trim();
  if (!phrase) return [...entries];
  const words = phrase.split(/\s+/);
  const matches = [];
  for (const entry of entries) {
    const title = entry.title.toLowerCase();
    const description = `${title} ${entry.group} ${entry.summary} ${entry.covers.join(' ')}`.toLowerCase();
    if (words.every(word => description.includes(word))) {
      const score = title === phrase ? 4 : title.startsWith(phrase) ? 3 : title.includes(phrase) ? 2 : 0;
      matches.push({ entry, score });
    }
  }
  return matches.sort((a, b) => b.score - a.score).map(match => match.entry);
}
