import {revalidatePath} from 'next/cache';

import {
  getCatalogMetadata,
  reloadCatalogsFromGitHub
} from '@/i18n/runtime/catalog-store';
import {
  parseGitHubPushPayload,
  verifyGitHubSignature
} from '@/i18n/runtime/github-webhook';

export const runtime = 'nodejs';

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.I18N_GITHUB_WEBHOOK_SECRET;

  if (!secret) {
    return Response.json(
      {error: 'Runtime i18n webhook is not configured'},
      {status: 503}
    );
  }

  const body = await request.text();
  const signature = request.headers.get('x-hub-signature-256');

  if (!verifyGitHubSignature(body, signature, secret)) {
    return Response.json({error: 'Invalid webhook signature'}, {status: 401});
  }

  if (request.headers.get('x-github-event') !== 'push') {
    return Response.json({error: 'Unsupported GitHub event'}, {status: 400});
  }

  let payload;

  try {
    payload = parseGitHubPushPayload(body);
  } catch (error) {
    return Response.json(
      {error: error instanceof Error ? error.message : 'Invalid push payload'},
      {status: 400}
    );
  }

  const configuredRef = process.env.I18N_GITHUB_REF || 'main';

  if (payload.ref !== `refs/heads/${configuredRef}`) {
    return Response.json(
      {reloaded: false, reason: 'Push ref does not match the configured branch'},
      {status: 202}
    );
  }

  try {
    const metadata = await reloadCatalogsFromGitHub(payload.after);
    revalidatePath('/', 'layout');
    return Response.json({reloaded: true, metadata});
  } catch (error) {
    console.error('Runtime i18n reload failed; current catalogs remain active.', error);
    return Response.json(
      {
        reloaded: false,
        metadata: getCatalogMetadata(),
        error: 'Catalog reload failed'
      },
      {status: 502}
    );
  }
}
