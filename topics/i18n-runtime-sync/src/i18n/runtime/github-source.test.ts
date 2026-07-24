import {describe, expect, it, vi} from 'vitest';

import {
  type CatalogFetch,
  loadCatalogsFromGitHub
} from './github-source';

describe('loadCatalogsFromGitHub', () => {
  it('loads every locale from the exact commit ref with read-only headers', async () => {
    const fetcher = vi.fn<CatalogFetch>(
      async (input: string | URL | Request) => {
      const url = String(input);
      const locale = url.includes('/en.json') ? 'en' : 'ko';
      return new Response(
        JSON.stringify({Home: {title: locale === 'en' ? 'Remote' : '원격'}})
      );
      }
    );

    const result = await loadCatalogsFromGitHub(
      'feature/translation 1',
      {
        owner: 'example-org',
        repo: 'example-app',
        token: 'read-token'
      },
      fetcher
    );

    expect(result).toEqual({
      en: {Home: {title: 'Remote'}},
      ko: {Home: {title: '원격'}}
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[0]?.[0]).toBe(
      'https://api.github.com/repos/example-org/example-app/contents/topics/i18n-runtime-sync/messages/en.json?ref=feature%2Ftranslation%201'
    );
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({
      headers: {
        Accept: 'application/vnd.github.raw+json',
        Authorization: 'Bearer read-token',
        'X-GitHub-Api-Version': '2026-03-10'
      }
    });
  });

  it('supports public repositories without an authorization header', async () => {
    const fetcher = vi.fn<CatalogFetch>(
      async () => new Response(JSON.stringify({Home: {title: 'Message'}}))
    );

    await loadCatalogsFromGitHub(
      'main',
      {owner: 'example-org', repo: 'public-app'},
      fetcher
    );

    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({
      headers: {
        Accept: 'application/vnd.github.raw+json',
        'X-GitHub-Api-Version': '2026-03-10'
      }
    });
    expect(fetcher.mock.calls[0]?.[1]?.headers).not.toHaveProperty(
      'Authorization'
    );
  });

  it('throws when GitHub does not return a catalog', async () => {
    const fetcher = vi.fn<CatalogFetch>(
      async () => new Response('not found', {status: 404})
    );

    await expect(
      loadCatalogsFromGitHub(
        'missing',
        {owner: 'example-org', repo: 'example-app'},
        fetcher
      )
    ).rejects.toThrow(
      'GitHub catalog request failed for locale "en" with 404: not found'
    );
  });

  it('rejects a remote locale set whose message keys do not match', async () => {
    const fetcher = vi.fn<CatalogFetch>(
      async (input: string | URL | Request) => {
        const url = String(input);
        return new Response(
          JSON.stringify(
            url.includes('/en.json')
              ? {Home: {title: 'Remote'}}
              : {Home: {description: '원격'}}
          )
        );
      }
    );

    await expect(
      loadCatalogsFromGitHub(
        'broken',
        {owner: 'example-org', repo: 'example-app'},
        fetcher
      )
    ).rejects.toThrow('Catalog "ko" is missing key "Home.title"');
  });
});
