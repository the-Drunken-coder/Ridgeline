import { marked } from 'marked';
import type { Token } from 'marked';
import { parse } from 'yaml';
import { groups } from './entries.ts';
import type { Entry } from './entries.ts';

const headings = ['What it does', 'Uses', 'Adopt', 'Options and contract', 'Limits and constraints', 'Related'];

export function parseEntry(id: string, markdown: string): Entry {
  const source = markdown.replaceAll('\r\n', '\n');
  const frontmatter = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(source);
  function invalid(detail: string): never { throw new Error(`${id}.md: ${detail}`); }
  if (!frontmatter) return invalid('missing YAML frontmatter');
  const meta: unknown = parse(frontmatter[1]!, { maxAliasCount: 0 });
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return invalid('expected a metadata mapping');
  const fields: Record<string, unknown> = { ...meta };
  const { title, summary } = fields;
  if (typeof title !== 'string' || !title || typeof summary !== 'string' || !summary) return invalid('missing title or summary');
  const combination = id.startsWith('combinations/');
  const group = combination ? 'Combinations' : groups.find(name => name !== 'Combinations' && name === fields.group);
  const order = combination ? 0 : fields.order;
  if (!group || typeof order !== 'number' || !Number.isInteger(order)) return invalid('invalid group or order');
  const names = fields[combination ? 'uses' : 'covers'];
  if (!Array.isArray(names) || !names.every(name => typeof name === 'string')) return invalid('invalid covers or uses list');

  const sections: Entry['sections'] = [];
  let body: Token[] = [];
  const finish = () => {
    const section = sections.at(-1);
    if (section) section.html = marked.parser(body);
    body = [];
  };
  for (const token of marked.lexer(source.slice(frontmatter[0].length))) {
    if (token.type === 'heading' && token.depth === 2) {
      finish();
      if (token.text !== headings[sections.length]) return invalid(`unexpected section "${token.text}"`);
      sections.push({ title: token.text, html: '' });
    } else body.push(token);
  }
  finish();
  if (sections.length !== headings.length) return invalid('incomplete guide sections');
  return { id, title, summary, group, order, covers: combination ? [] : names, uses: combination ? names : [], sections };
}
