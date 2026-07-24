import {createHmac} from 'node:crypto';

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const {getCatalogMetadata, reloadCatalogsFromGitHub, revalidatePath} =
  vi.hoisted(() => ({
    getCatalogMetadata: vi.fn(() => ({
      source: 'bundled',
      ref: 'docker-image',
      loadedAt: '2026-07-24T00:00:00.000Z'
    })),
    reloadCatalogsFromGitHub: vi.fn(),
    revalidatePath: vi.fn()
  }));

vi.mock('next/cache', () => ({revalidatePath}));
vi.mock('@/i18n/runtime/catalog-store', () => ({
  getCatalogMetadata,
  reloadCatalogsFromGitHub
}));

import {POST} from './route';

const secret = 'route-test-secret';
const commitSha = 'a'.repeat(40);

function signedRequest(
  body: string,
  options: {event?: string; signature?: string} = {}
): Request {
  const signature =
    options.signature ??
    `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;

  return new Request('http://localhost/api/internal/i18n/reload', {
    method: 'POST',
    headers: {
      'x-github-event': options.event ?? 'push',
      'x-hub-signature-256': signature
    },
    body
  });
}

describe('POST /api/internal/i18n/reload', () => {
  beforeEach(() => {
    process.env.I18N_GITHUB_WEBHOOK_SECRET = secret;
    process.env.I18N_GITHUB_REF = 'main';
    reloadCatalogsFromGitHub.mockReset();
    revalidatePath.mockReset();
  });

  afterEach(() => {
    delete process.env.I18N_GITHUB_WEBHOOK_SECRET;
    delete process.env.I18N_GITHUB_REF;
  });

  it('rejects an invalid signature before loading catalogs', async () => {
    const body = JSON.stringify({after: commitSha, ref: 'refs/heads/main'});
    const response = await POST(
      signedRequest(body, {signature: `sha256=${'0'.repeat(64)}`})
    );

    expect(response.status).toBe(401);
    expect(reloadCatalogsFromGitHub).not.toHaveBeenCalled();
  });

  it('rejects unsupported events and malformed commit refs', async () => {
    const body = JSON.stringify({after: commitSha, ref: 'refs/heads/main'});
    expect((await POST(signedRequest(body, {event: 'ping'}))).status).toBe(400);

    const malformed = JSON.stringify({after: 'main', ref: 'refs/heads/main'});
    expect((await POST(signedRequest(malformed))).status).toBe(400);
    expect(reloadCatalogsFromGitHub).not.toHaveBeenCalled();
  });

  it('ignores pushes from branches other than the configured ref', async () => {
    const body = JSON.stringify({after: commitSha, ref: 'refs/heads/feature'});
    const response = await POST(signedRequest(body));

    expect(response.status).toBe(202);
    expect(reloadCatalogsFromGitHub).not.toHaveBeenCalled();
  });

  it('reloads the exact commit and invalidates rendered routes', async () => {
    const metadata = {
      source: 'github' as const,
      ref: commitSha,
      loadedAt: '2026-07-24T00:01:00.000Z'
    };
    reloadCatalogsFromGitHub.mockResolvedValue(metadata);
    const body = JSON.stringify({after: commitSha, ref: 'refs/heads/main'});
    const response = await POST(signedRequest(body));

    expect(response.status).toBe(200);
    expect(reloadCatalogsFromGitHub).toHaveBeenCalledWith(commitSha);
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
    expect(await response.json()).toEqual({reloaded: true, metadata});
  });

  it('returns 502 and reports the last known-good metadata on reload failure', async () => {
    reloadCatalogsFromGitHub.mockRejectedValue(new Error('GitHub unavailable'));
    const body = JSON.stringify({after: commitSha, ref: 'refs/heads/main'});
    const response = await POST(signedRequest(body));

    expect(response.status).toBe(502);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(await response.json()).toMatchObject({
      reloaded: false,
      metadata: {source: 'bundled', ref: 'docker-image'}
    });
  });
});
