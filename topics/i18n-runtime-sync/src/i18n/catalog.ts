import {parse} from '@formatjs/icu-messageformat-parser';

import {defaultLocale, locales, type AppLocale} from './config';

export type CatalogValue = string | Catalog;
export interface Catalog {
  [key: string]: CatalogValue;
}
export type CatalogMap = Record<AppLocale, Catalog>;

type FlatCatalog = Map<string, string>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function flattenCatalog(
  value: unknown,
  locale: AppLocale,
  path: string[] = [],
  output: FlatCatalog = new Map()
): FlatCatalog {
  if (!isRecord(value)) {
    const key = path.join('.') || '<root>';
    throw new Error(`Catalog "${locale}" key "${key}" must be an object`);
  }

  for (const [segment, child] of Object.entries(value)) {
    const childPath = [...path, segment];
    const key = childPath.join('.');

    if (typeof child === 'string') {
      try {
        parse(child);
      } catch (error) {
        const detail = error instanceof Error ? `: ${error.message}` : '';
        throw new Error(
          `Catalog "${locale}" key "${key}" has invalid ICU syntax${detail}`
        );
      }

      output.set(key, child);
      continue;
    }

    if (!isRecord(child)) {
      throw new Error(`Catalog "${locale}" key "${key}" must be a string`);
    }

    flattenCatalog(child, locale, childPath, output);
  }

  return output;
}

export function validateCatalogMap(value: unknown): asserts value is CatalogMap {
  if (!isRecord(value)) {
    throw new Error('Catalog map must be an object');
  }

  const flatCatalogs = new Map<AppLocale, FlatCatalog>();

  for (const locale of locales) {
    const catalog = value[locale];

    if (catalog === undefined) {
      throw new Error(`Missing catalog for locale "${locale}"`);
    }

    flatCatalogs.set(locale, flattenCatalog(catalog, locale));
  }

  const defaultKeys = flatCatalogs.get(defaultLocale)!;

  for (const locale of locales) {
    if (locale === defaultLocale) {
      continue;
    }

    const catalog = flatCatalogs.get(locale)!;

    for (const key of defaultKeys.keys()) {
      if (!catalog.has(key)) {
        throw new Error(`Catalog "${locale}" is missing key "${key}"`);
      }
    }

    for (const key of catalog.keys()) {
      if (!defaultKeys.has(key)) {
        throw new Error(`Catalog "${locale}" has extra key "${key}"`);
      }
    }
  }
}

export function validateCatalogSchema(
  value: unknown,
  reference: unknown
): asserts value is CatalogMap {
  validateCatalogMap(value);
  validateCatalogMap(reference);

  const generatedKeys = flattenCatalog(
    value[defaultLocale],
    defaultLocale
  );
  const requiredKeys = flattenCatalog(
    reference[defaultLocale],
    defaultLocale
  );

  for (const key of requiredKeys.keys()) {
    if (!generatedKeys.has(key)) {
      throw new Error(`Generated catalogs are missing required key "${key}"`);
    }
  }

  for (const key of generatedKeys.keys()) {
    if (!requiredKeys.has(key)) {
      throw new Error(`Generated catalogs contain unexpected key "${key}"`);
    }
  }
}

export function serializeCatalog(catalog: Catalog): string {
  return `${JSON.stringify(catalog, null, 2)}\n`;
}
