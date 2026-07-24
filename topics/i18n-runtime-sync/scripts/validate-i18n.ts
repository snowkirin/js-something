import {readFile} from 'node:fs/promises';
import path from 'node:path';

import {type CatalogMap, validateCatalogMap} from '../src/i18n/catalog';
import {locales} from '../src/i18n/config';

const catalogEntries = await Promise.all(
  locales.map(async (locale) => {
    const filePath = path.resolve(process.cwd(), 'messages', `${locale}.json`);
    const catalog = JSON.parse(await readFile(filePath, 'utf8'));
    return [locale, catalog] as const;
  })
);
const catalogs = Object.fromEntries(catalogEntries) as CatalogMap;

validateCatalogMap(catalogs);
console.log(`Validated ${locales.length} locale catalogs.`);
