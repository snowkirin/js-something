import {createHmac} from 'node:crypto';

import {describe, expect, it} from 'vitest';

import {parseGitHubPushPayload, verifyGitHubSignature} from './github-webhook';

function signatureFor(body: string, secret: string): string {
  return `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
}

describe('verifyGitHubSignature', () => {
  it('accepts the signature for the exact raw request body', () => {
    const body = JSON.stringify({after: 'abc123'});
    const secret = 'test-webhook-secret';

    expect(verifyGitHubSignature(body, signatureFor(body, secret), secret)).toBe(
      true
    );
  });

  it('rejects a signature when the request body changes', () => {
    const body = JSON.stringify({after: 'abc123'});
    const secret = 'test-webhook-secret';

    expect(
      verifyGitHubSignature(
        `${body} `,
        signatureFor(body, secret),
        secret
      )
    ).toBe(false);
  });

  it('rejects missing and malformed signatures', () => {
    expect(verifyGitHubSignature('{}', null, 'secret')).toBe(false);
    expect(verifyGitHubSignature('{}', 'md5=abcd', 'secret')).toBe(false);
    expect(verifyGitHubSignature('{}', 'sha256=not-hex', 'secret')).toBe(false);
  });
});

describe('parseGitHubPushPayload', () => {
  it('returns the pushed commit and Git ref', () => {
    const commitSha = 'a'.repeat(40);

    expect(
      parseGitHubPushPayload(
        JSON.stringify({after: commitSha, ref: 'refs/heads/main'})
      )
    ).toEqual({after: commitSha, ref: 'refs/heads/main'});
  });

  it('rejects malformed JSON and missing commit metadata', () => {
    expect(() => parseGitHubPushPayload('{')).toThrow(
      'GitHub push payload is not valid JSON'
    );
    expect(() => parseGitHubPushPayload(JSON.stringify({after: ''}))).toThrow(
      'GitHub push payload must include non-empty "after" and "ref" values'
    );
  });

  it('rejects branch names and deleted-branch sentinels as commit SHAs', () => {
    expect(() =>
      parseGitHubPushPayload(
        JSON.stringify({after: 'main', ref: 'refs/heads/main'})
      )
    ).toThrow('GitHub push payload "after" must be a full commit SHA');
    expect(() =>
      parseGitHubPushPayload(
        JSON.stringify({after: '0'.repeat(40), ref: 'refs/heads/main'})
      )
    ).toThrow('GitHub push payload cannot reload a deleted branch');
  });
});
