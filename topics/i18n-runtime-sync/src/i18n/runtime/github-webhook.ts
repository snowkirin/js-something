import {createHmac, timingSafeEqual} from 'node:crypto';

export type GitHubPushPayload = {
  after: string;
  ref: string;
};

export function verifyGitHubSignature(
  body: string,
  signature: string | null,
  secret: string
): boolean {
  if (!signature || !/^sha256=[a-f0-9]{64}$/i.test(signature)) {
    return false;
  }

  const received = Buffer.from(signature.slice('sha256='.length), 'hex');
  const expected = createHmac('sha256', secret).update(body).digest();

  return received.length === expected.length && timingSafeEqual(received, expected);
}

export function parseGitHubPushPayload(body: string): GitHubPushPayload {
  let value: unknown;

  try {
    value = JSON.parse(body);
  } catch {
    throw new Error('GitHub push payload is not valid JSON');
  }

  if (
    typeof value !== 'object' ||
    value === null ||
    !('after' in value) ||
    !('ref' in value) ||
    typeof value.after !== 'string' ||
    typeof value.ref !== 'string' ||
    value.after.length === 0 ||
    value.ref.length === 0
  ) {
    throw new Error(
      'GitHub push payload must include non-empty "after" and "ref" values'
    );
  }

  if (!/^[a-f0-9]{40}$/i.test(value.after)) {
    throw new Error('GitHub push payload "after" must be a full commit SHA');
  }

  if (/^0{40}$/.test(value.after)) {
    throw new Error('GitHub push payload cannot reload a deleted branch');
  }

  return {after: value.after, ref: value.ref};
}
