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
    expect(
      parseGitHubPushPayload(
        JSON.stringify({after: 'abc123', ref: 'refs/heads/main'})
      )
    ).toEqual({after: 'abc123', ref: 'refs/heads/main'});
  });

  it('rejects malformed JSON and missing commit metadata', () => {
    expect(() => parseGitHubPushPayload('{')).toThrow(
      'GitHub push payload is not valid JSON'
    );
    expect(() => parseGitHubPushPayload(JSON.stringify({after: ''}))).toThrow(
      'GitHub push payload must include non-empty "after" and "ref" values'
    );
  });
});
