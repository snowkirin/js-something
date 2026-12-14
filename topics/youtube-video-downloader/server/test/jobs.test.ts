import test from 'node:test';
import assert from 'node:assert/strict';
import { BusyError, JobRunner } from '../src/jobs.js';

test('create는 downloading 상태의 job을 만든다', () => {
  const runner = new JobRunner();
  const job = runner.create('https://example.com/v', '720p');
  assert.equal(job.status, 'downloading');
  assert.equal(job.preset, '720p');
  assert.equal(job.percent, 0);
  assert.equal(runner.get(job.id)?.id, job.id);
});

test('다운로드 중에 create하면 BusyError를 던진다', () => {
  const runner = new JobRunner();
  const job = runner.create('https://example.com/v', 'best');
  assert.throws(() => runner.create('https://example.com/w', 'best'), (err: unknown) => {
    assert.ok(err instanceof BusyError);
    assert.equal((err as BusyError).activeJobId, job.id);
    return true;
  });
});

test('완료 후에는 새 job을 만들 수 있다', () => {
  const runner = new JobRunner();
  const job = runner.create('https://example.com/v', 'best');
  runner.update(job.id, { status: 'done', percent: 100 });
  const next = runner.create('https://example.com/w', '480p');
  assert.equal(next.status, 'downloading');
});

test('update는 지정한 필드만 바꾼다', () => {
  const runner = new JobRunner();
  const job = runner.create('https://example.com/v', 'best');
  runner.update(job.id, { percent: 42, speedBytesPerSec: 1024 });
  const updated = runner.get(job.id)!;
  assert.equal(updated.percent, 42);
  assert.equal(updated.speedBytesPerSec, 1024);
  assert.equal(updated.filename, null);
  assert.equal(updated.url, 'https://example.com/v');
});

test('존재하지 않는 id의 get은 null을 반환한다', () => {
  const runner = new JobRunner();
  assert.equal(runner.get('nope'), null);
});
