import { checkCapabilities, parseCatalog, readCatalog, reportErrors } from './capability-catalog.mjs';
import { readPublicNames } from './capability-surface.mjs';

const catalog = parseCatalog(await readCatalog());
const names = readPublicNames(process.cwd());
const errors = checkCapabilities(catalog, names);
reportErrors(errors);
if (!errors.length) console.log(`Checked ${catalog.entries.length} entries covering ${names.size} public names.`);
