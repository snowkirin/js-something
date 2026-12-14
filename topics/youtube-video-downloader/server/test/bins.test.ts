import test from 'node:test';
import assert from 'node:assert/strict';
import { chmod, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defaultBinDir, findBinary } from '../src/bins.js';

async function makeTempDir(): Promise<string> {
  return await rm(path.join(tmpdir(), `yvd-bins-${Date.now()}`), { recursive: true, force: true }).then(() =>
    mkdir(path.join(tmpdir(), `yvd-bins-${Date.now()}`), { recursive: true }).then((d) => d!),
  );
}

test('defaultBinDir은 YVD_BIN_DIR을 우선한다', () => {
  const prev = process.env.YVD_BIN_DIR;
  process.env.YVD_BIN_DIR = '/custom/bin';
  assert.equal(defaultBinDir(), '/custom/bin');
  delete process.env.YVD_BIN_DIR;
  assert.ok(defaultBinDir().endsWith('bin'));
  if (prev !== undefined) process.env.YVD_BIN_DIR = prev;
});

test('findBinary는 binDir의 실행 파일을 찾는다', async () => {
  const dir = await makeTempDir();
  const p = path.join(dir, 'yt-dlp');
  await writeFile(p, '#!/bin/sh\n');
  await chmod(p, 0o755);
  assert.equal(await findBinary('ytdlp', dir), p);
  await rm(dir, { recursive: true, force: true });
});

test('findBinary는 없으면 null을 반환한다', async () => {
  const prev = process.env.PATH;
  process.env.PATH = '';
  const dir = await makeTempDir();
  assert.equal(await findBinary('ffmpeg', dir), null);
  await rm(dir, { recursive: true, force: true });
  process.env.PATH = prev!;
});
