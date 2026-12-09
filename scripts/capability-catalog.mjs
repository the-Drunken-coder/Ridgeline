import { glob, readFile, stat } from 'node:fs/promises';
import { join, posix, sep } from 'node:path';
import { marked } from 'marked';
import { generatedLists } from './capability-lists.mjs';
import { parseEntryDocument } from '../catalog/parse-entry.ts';

export async function readCatalog(root = process.cwd()) {
  const base = 'docs/capabilities';
  const documents = [];
  for await (const file of glob([`${base}/*.md`, `${base}/combinations/*.md`], { cwd: root, exclude: ['**/README.md'] })) {
    const id = file.slice(base.length + 1, -3).split(sep).join('/');
    const demo = file.slice(0, -3) + '.demo.ts';
    const info = await stat(join(root, demo)).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    documents.push({ id, file: posix.join(base, id + '.md'), source: await readFile(join(root, file), 'utf8'), hasDemo: !!info?.isFile() });
  }
  documents.sort((a, b) => a.file.localeCompare(b.file));
  return { documents, readme: await readFile(join(root, 'README.md'), 'utf8') };
}

function contractText(entry) {
  const words = [];
  const section = entry.sections.find(section => section.title === 'Options and contract');
  marked.walkTokens(section.tokens, token => {
    if (['text', 'codespan', 'code', 'escape'].includes(token.type) && !token.tokens?.length) words.push(token.text);
  });
  return words.join(' ');
}

export function parseCatalog({ documents, readme }) {
  const entries = [];
  const errors = [];
  for (const document of documents) {
    try {
      entries.push({ ...document, ...parseEntryDocument(document.id, document.source) });
    } catch (error) {
      errors.push({ file: document.file, rule: error.rule ?? 'frontmatter', message: error.message });
    }
  }
  return { entries, readme, errors };
}

export function checkCapabilities(catalog, publicNames) {
  const generated = generatedLists(catalog);
  const errors = [...catalog.errors, ...generated.errors, ...generated.changes.map(({ file, rule }) => ({
    file, rule, message: 'generated list is stale; run pnpm capabilities:sync',
  }))];
  const claims = new Map();
  const capabilities = new Set(catalog.entries.filter(entry => entry.group !== 'Combinations').map(entry => entry.id));
  for (const entry of catalog.entries) {
    const { file } = entry;
    const fail = (rule, message) => errors.push({ file, rule, message });
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(posix.basename(entry.id))) fail('id', 'use a lowercase kebab-case filename');
    if (!entry.hasDemo) fail('demo', `missing ${entry.id}.demo.ts`);
    if (entry.group === 'Combinations') {
      if (entry.uses.length < 2 || new Set(entry.uses).size !== entry.uses.length) {
        fail('uses', 'uses must list at least two distinct capabilities without repeats');
      }
      for (const used of entry.uses) {
        if (!capabilities.has(used)) fail('unknown-use', `${used} is not a capability id`);
      }
    }
    const text = contractText(entry);
    for (const name of entry.covers) {
      if (claims.has(name)) fail('duplicate', `${name} already claimed in ${claims.get(name)}`);
      else claims.set(name, file);
      if (!publicNames.has(name)) fail('unknown-claim', `${name} is not public`);
      if (!new RegExp(`(?<![\\w$.])${RegExp.escape(name)}(?![\\w$]|\\.[\\w$])`, 'u').test(text)) {
        fail('contract', `${name} is missing from Options and contract`);
      }
    }
  }
  for (const name of [...publicNames.keys()].sort()) {
    if (!claims.has(name)) errors.push({ file: publicNames.get(name), rule: 'unclaimed', message: name });
  }
  return errors;
}

export function reportErrors(errors) {
  for (const { file, rule, message } of errors) console.error(`${file}: [${rule}] ${message}`);
  if (errors.length) process.exitCode = 1;
}
