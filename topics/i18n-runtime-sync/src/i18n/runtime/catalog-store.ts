import bundledEnglish from '../../../messages/en.json';
import bundledKorean from '../../../messages/ko.json';
import {
  type Catalog,
  type CatalogMap,
  validateCatalogMap
} from '../catalog';
import {type AppLocale} from '../config';
import {
  loadCatalogsFromGitHub,
  type GitHubCatalogSourceConfig
} from './github-source';

export type CatalogMetadata = {
  source: 'bundled' | 'github';
  ref: string;
  loadedAt: string;
};

type CatalogState = {
  catalogs: CatalogMap;
  metadata: CatalogMetadata;
};

export type CatalogStore = {
  getCatalog(locale: AppLocale): Catalog;
  getMetadata(): CatalogMetadata;
  installCatalogs(catalogs: unknown, metadata: CatalogMetadata): void;
};

export function createCatalogStore(
  initialCatalogs: unknown,
  initialMetadata: CatalogMetadata
): CatalogStore {
  validateCatalogMap(initialCatalogs);
  let state: CatalogState = {
    catalogs: initialCatalogs,
    metadata: initialMetadata
  };

  return {
    getCatalog(locale) {
      return state.catalogs[locale];
    },
    getMetadata() {
      return state.metadata;
    },
    installCatalogs(catalogs, metadata) {
      validateCatalogMap(catalogs);
      state = {catalogs, metadata};
    }
  };
}

const bundledCatalogs: CatalogMap = {
  en: bundledEnglish,
  ko: bundledKorean
};

type I18nGlobal = typeof globalThis & {
  __i18nCatalogStore?: CatalogStore;
  __i18nInitialization?: Promise<void>;
};

const i18nGlobal = globalThis as I18nGlobal;
const runtimeStore =
  i18nGlobal.__i18nCatalogStore ??
  createCatalogStore(bundledCatalogs, {
    source: 'bundled',
    ref: 'docker-image',
    loadedAt: new Date().toISOString()
  });

i18nGlobal.__i18nCatalogStore = runtimeStore;

function requiredEnvironment(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }

  return value;
}

function githubConfigFromEnvironment(): GitHubCatalogSourceConfig {
  return {
    owner: requiredEnvironment('I18N_GITHUB_OWNER'),
    repo: requiredEnvironment('I18N_GITHUB_REPO'),
    token: process.env.I18N_GITHUB_TOKEN || undefined
  };
}

export async function reloadCatalogsFromGitHub(
  ref: string
): Promise<CatalogMetadata> {
  const catalogs = await loadCatalogsFromGitHub(
    ref,
    githubConfigFromEnvironment()
  );
  const metadata: CatalogMetadata = {
    source: 'github',
    ref,
    loadedAt: new Date().toISOString()
  };

  runtimeStore.installCatalogs(catalogs, metadata);
  return metadata;
}

export async function initializeCatalogs(): Promise<void> {
  if (process.env.I18N_RUNTIME_ENABLED !== 'true') {
    return;
  }

  if (!i18nGlobal.__i18nInitialization) {
    i18nGlobal.__i18nInitialization = reloadCatalogsFromGitHub(
      process.env.I18N_GITHUB_REF || 'main'
    )
      .then(() => undefined)
      .catch((error: unknown) => {
        console.error(
          'Runtime i18n initialization failed; bundled catalogs remain active.',
          error
        );
      });
  }

  await i18nGlobal.__i18nInitialization;
}

export function getCatalog(locale: AppLocale): Catalog {
  return runtimeStore.getCatalog(locale);
}

export function getCatalogMetadata(): CatalogMetadata {
  return runtimeStore.getMetadata();
}
