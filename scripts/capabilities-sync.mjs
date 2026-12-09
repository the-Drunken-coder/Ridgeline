import { writeFile } from 'node:fs/promises';
import { parseCatalog, readCatalog, reportErrors } from './capability-catalog.mjs';
import { generatedLists } from './capability-lists.mjs';

const catalog = parseCatalog(await readCatalog());
const { changes, errors } = generatedLists(catalog);
if (catalog.errors.length || errors.length) {
  reportErrors([...catalog.errors, ...errors]);
} else {
  for (const { file, source } of changes) await writeFile(file, source);
  console.log(`Updated ${changes.length} ${changes.length === 1 ? 'file' : 'files'}.`);
}
