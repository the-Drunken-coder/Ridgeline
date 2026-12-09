import { posix } from 'node:path';
import { marked } from 'marked';
import { entryPath, groups, orderEntries } from '../catalog/entries.ts';

function link(title, path) {
  const label = title.replace(/[\\[\]]/g, '\\$&');
  const href = path.split('/').map(encodeURIComponent).join('/').replaceAll('(', '%28').replaceAll(')', '%29');
  return `[${label}](${href})`;
}

function readmeList(entries) {
  const lines = [];
  for (const group of groups) {
    const members = entries.filter(entry => entry.group === group);
    if (!members.length) continue;
    lines.push(`### ${group}`, '', ...members.map(entry => `- ${link(entry.title, entry.file)} ${entry.summary} [Live demo](https://ridgeline-blush.vercel.app${entryPath(entry)})`), '');
  }
  return lines.slice(0, -1);
}

// Both inputs to this function are tokenized through the end of the file:
// the whole README, or the final Related section of an entry.
function replaceBlock(source, tokens, marker, content) {
  const lines = source.split('\n');
  let line = lines.length - 1;
  const opening = `<!-- ${marker}:start -->`;
  const closing = `<!-- ${marker}:end -->`;
  const markers = [];
  for (const token of tokens.toReversed()) {
    line -= token.raw.split('\n').length - 1;
    if (token.type === 'html' && [opening, closing].includes(token.raw.trim())) {
      markers.unshift(line);
    }
  }
  const [start, end] = markers;
  if (markers.length !== 2 || lines[start]?.trim() !== opening || lines[end]?.trim() !== closing) {
    return undefined;
  }
  const cr = lines[start].endsWith('\r') ? '\r' : '';
  const generated = content.length ? ['', ...content, ''].map(text => text + cr) : [];
  return [...lines.slice(0, start + 1), ...generated, ...lines.slice(end)].join('\n');
}

export function generatedLists({ readme, entries }) {
  const errors = [];
  const changes = [];
  function plan(file, source, tokens, marker, rule, content) {
    const result = replaceBlock(source, tokens, marker, content);
    if (result === undefined) errors.push({ file, rule, message: `expected one ordered pair of ${marker} markers` });
    else if (result !== source) changes.push({ file, rule, source: result });
  }
  const ordered = orderEntries(entries);
  plan('README.md', readme, marked.lexer(readme), 'capabilities', 'readme', readmeList(ordered));
  for (const entry of ordered) {
    const usedIn = ordered.filter(other => other.uses.includes(entry.id));
    const links = usedIn.map(other => `- ${link(other.title, posix.relative(posix.dirname(entry.file), other.file))}`);
    plan(entry.file, entry.source, entry.sections.at(-1).tokens, 'used-in', 'used-in', links.length ? ['Used in', '', ...links] : []);
  }
  return { errors, changes };
}
