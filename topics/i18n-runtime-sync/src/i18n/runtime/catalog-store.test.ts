import {describe, expect, it} from 'vitest';

import type {CatalogMap} from '../catalog';
import {createCatalogStore, type CatalogMetadata} from './catalog-store';

const bundledCatalogs: CatalogMap = {
  en: {Home: {title: 'Bundled'}},
  ko: {Home: {title: '번들'}}
};
const bundledMetadata: CatalogMetadata = {
  source: 'bundled',
  ref: 'docker-image',
  loadedAt: '2026-07-24T00:00:00.000Z'
};

describe('createCatalogStore', () => {
  it('returns the active locale catalog and metadata', () => {
    const store = createCatalogStore(bundledCatalogs, bundledMetadata);

    expect(store.getCatalog('ko')).toEqual({Home: {title: '번들'}});
    expect(store.getMetadata()).toEqual(bundledMetadata);
  });

  it('installs a complete candidate catalog set atomically', () => {
    const store = createCatalogStore(bundledCatalogs, bundledMetadata);
    const remoteCatalogs: CatalogMap = {
      en: {Home: {title: 'Remote'}},
      ko: {Home: {title: '원격'}}
    };
    const remoteMetadata: CatalogMetadata = {
      source: 'github',
      ref: 'abc123',
      loadedAt: '2026-07-24T00:01:00.000Z'
    };

    store.installCatalogs(remoteCatalogs, remoteMetadata);

    expect(store.getCatalog('en')).toEqual({Home: {title: 'Remote'}});
    expect(store.getMetadata()).toEqual(remoteMetadata);
  });

  it('keeps the last known-good state when a candidate is invalid', () => {
    const store = createCatalogStore(bundledCatalogs, bundledMetadata);
    const invalidCatalogs = {
      en: {Home: {title: 'Remote'}},
      ko: {Home: {}}
    };

    expect(() =>
      store.installCatalogs(invalidCatalogs, {
        source: 'github',
        ref: 'broken',
        loadedAt: '2026-07-24T00:01:00.000Z'
      })
    ).toThrow('Catalog "ko" is missing key "Home.title"');
    expect(store.getCatalog('en')).toEqual({Home: {title: 'Bundled'}});
    expect(store.getMetadata()).toEqual(bundledMetadata);
  });
});
