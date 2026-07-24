import {
  type Catalog,
  type CatalogMap,
  validateCatalogMap
} from './catalog';
import {defaultLocale, locales, type AppLocale} from './config';

const unsafeSegments = new Set(['__proto__', 'constructor', 'prototype']);

function validateHeaders(headers: string[]): void {
  const allowedHeaders = new Set(['key', 'description', ...locales]);
  const seenHeaders = new Set<string>();

  for (const [index, header] of headers.entries()) {
    if (seenHeaders.has(header)) {
      throw new Error(
        `Duplicate sheet column "${header}" at column ${index + 1}`
      );
    }

    if (!allowedHeaders.has(header)) {
      throw new Error(
        `Unexpected sheet column "${header}" at column ${index + 1}`
      );
    }

    seenHeaders.add(header);
  }
}

function findRequiredColumn(headers: string[], column: string): number {
  const index = headers.indexOf(column);

  if (index === -1) {
    throw new Error(
      column === 'key'
        ? 'Missing required "key" column'
        : `Missing locale column "${column}"`
    );
  }

  return index;
}

function validateKey(key: string, rowNumber: number): string[] {
  const segments = key.split('.');

  if (segments.some((segment) => segment.length === 0)) {
    throw new Error(`Invalid key "${key}" at row ${rowNumber}`);
  }

  for (const segment of segments) {
    if (unsafeSegments.has(segment)) {
      throw new Error(`Key "${key}" contains unsafe segment "${segment}"`);
    }
  }

  return segments;
}

function insertMessage(
  catalog: Catalog,
  key: string,
  segments: string[],
  message: string
): void {
  let namespace = catalog;

  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    const isLeaf = index === segments.length - 1;
    const existing = namespace[segment];

    if (isLeaf) {
      if (typeof existing === 'object') {
        throw new Error(
          `Key "${key}" conflicts with existing namespace "${segments.join('.')}"`
        );
      }

      namespace[segment] = message;
      return;
    }

    if (typeof existing === 'string') {
      const conflictingKey = segments.slice(0, index + 1).join('.');
      throw new Error(`Key "${key}" conflicts with message key "${conflictingKey}"`);
    }

    if (existing === undefined) {
      namespace[segment] = {};
    }

    namespace = namespace[segment] as Catalog;
  }
}

export function convertSheetValues(values: string[][]): CatalogMap {
  if (values.length === 0) {
    throw new Error('The sheet does not contain a header row');
  }

  const headers = values[0].map((header) => String(header).trim());
  validateHeaders(headers);
  const keyColumn = findRequiredColumn(headers, 'key');
  const localeColumns = new Map<AppLocale, number>();

  for (const locale of locales) {
    localeColumns.set(locale, findRequiredColumn(headers, locale));
  }

  const catalogs = Object.fromEntries(
    locales.map((locale) => [locale, {}])
  ) as CatalogMap;
  const seenKeys = new Set<string>();

  for (let rowIndex = 1; rowIndex < values.length; rowIndex += 1) {
    const row = values[rowIndex].map((cell) => String(cell ?? '').trim());

    if (row.every((cell) => cell.length === 0)) {
      continue;
    }

    const rowNumber = rowIndex + 1;
    const key = row[keyColumn] ?? '';

    if (!key) {
      throw new Error(`Missing key at row ${rowNumber}`);
    }

    if (seenKeys.has(key)) {
      throw new Error(`Duplicate key "${key}" at row ${rowNumber}`);
    }

    seenKeys.add(key);
    const segments = validateKey(key, rowNumber);
    const defaultMessage = row[localeColumns.get(defaultLocale)!] ?? '';

    if (!defaultMessage) {
      throw new Error(
        `Missing default locale "${defaultLocale}" value for key "${key}" at row ${rowNumber}`
      );
    }

    for (const locale of locales) {
      const message = row[localeColumns.get(locale)!] || defaultMessage;
      insertMessage(catalogs[locale], key, segments, message);
    }
  }

  validateCatalogMap(catalogs);
  return catalogs;
}
