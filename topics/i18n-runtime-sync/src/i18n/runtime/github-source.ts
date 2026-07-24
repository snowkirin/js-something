import {
  type CatalogMap,
  validateCatalogMap
} from '../catalog';
import {locales, type AppLocale} from '../config';

const catalogDirectory = 'topics/i18n-runtime-sync/messages';

export type GitHubCatalogSourceConfig = {
  owner: string;
  repo: string;
  token?: string;
};

export type CatalogFetch = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

function catalogUrl(
  config: GitHubCatalogSourceConfig,
  locale: AppLocale,
  ref: string
): string {
  return (
    `https://api.github.com/repos/${encodeURIComponent(config.owner)}/` +
    `${encodeURIComponent(config.repo)}/contents/${catalogDirectory}/${locale}.json` +
    `?ref=${encodeURIComponent(ref)}`
  );
}

export async function loadCatalogsFromGitHub(
  ref: string,
  config: GitHubCatalogSourceConfig,
  fetcher: CatalogFetch = fetch
): Promise<CatalogMap> {
  const entries = await Promise.all(
    locales.map(async (locale) => {
      const headers: Record<string, string> = {
        Accept: 'application/vnd.github.raw+json',
        'X-GitHub-Api-Version': '2026-03-10'
      };

      if (config.token) {
        headers.Authorization = `Bearer ${config.token}`;
      }

      const response = await fetcher(catalogUrl(config, locale, ref), {
        headers
      });

      if (!response.ok) {
        throw new Error(
          `GitHub catalog request failed for locale "${locale}" with ${response.status}: ${await response.text()}`
        );
      }

      return [locale, await response.json()] as const;
    })
  );
  const catalogs = Object.fromEntries(entries);

  validateCatalogMap(catalogs);
  return catalogs;
}
