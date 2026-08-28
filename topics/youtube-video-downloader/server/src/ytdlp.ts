import { spawn } from 'node:child_process';
import type { PresetId } from './presets.js';
import { presetSortArgs } from './presets.js';

export type ErrorCode = 'login_required' | 'private' | 'bot_check' | 'unavailable' | 'unknown';

export interface VideoInfo {
  id: string;
  title: string;
  duration: number | null;
  thumbnail: string | null;
  uploader: string | null;
}

export interface ProgressSample {
  downloadedBytes: number | null;
  totalBytes: number | null;
  speedBytesPerSec: number | null;
  etaSeconds: number | null;
}

export interface ClassifiedError {
  code: ErrorCode;
  message: string;
  detail: string;
}

export const PROGRESS_PREFIX = '@@P@@|';

const PROGRESS_TEMPLATE = `download:${PROGRESS_PREFIX}%(progress.downloaded_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|%(progress.eta)s`;

export { PROGRESS_TEMPLATE };

function toNumberOrNull(raw: string | undefined): number | null {
  if (!raw || raw === 'NA' || raw === 'None') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function parseProgressLine(line: string): ProgressSample | null {
  if (!line.startsWith(PROGRESS_PREFIX)) return null;
  const parts = line.split('|');
  return {
    downloadedBytes: toNumberOrNull(parts[1]),
    totalBytes: toNumberOrNull(parts[2]),
    speedBytesPerSec: toNumberOrNull(parts[3]),
    etaSeconds: toNumberOrNull(parts[4]),
  };
}

export function parseInfoJson(raw: string): VideoInfo {
  const json = JSON.parse(raw) as Record<string, unknown>;
  return {
    id: String(json['id'] ?? ''),
    title: typeof json['title'] === 'string' ? json['title'] : '제목 없음',
    duration: typeof json['duration'] === 'number' ? json['duration'] : null,
    thumbnail: typeof json['thumbnail'] === 'string' ? json['thumbnail'] : null,
    uploader: typeof json['uploader'] === 'string' ? json['uploader'] : null,
  };
}

export function classifyError(stderr: string): ClassifiedError {
  const text = stderr.toLowerCase();
  const detail = stderr.trim().split('\n').slice(-5).join('\n');
  if (text.includes('confirm your age') || text.includes('age-restricted') || text.includes('age restricted')) {
    return { code: 'login_required', message: '로그인이 필요한 영상입니다. 이 도구는 로그인 다운로드를 지원하지 않습니다.', detail };
  }
  if (text.includes('sign in to confirm')) {
    return { code: 'bot_check', message: 'YouTube가 요청을 차단했습니다. yt-dlp를 업데이트하세요(setup.mjs 재실행).', detail };
  }
  if (text.includes('private video')) {
    return { code: 'private', message: '비공개 영상입니다.', detail };
  }
  if (text.includes('sign in')) {
    return { code: 'login_required', message: '로그인이 필요한 영상입니다. 이 도구는 로그인 다운로드를 지원하지 않습니다.', detail };
  }
  if (text.includes('video unavailable')) {
    return { code: 'unavailable', message: '영상을 사용할 수 없습니다.', detail };
  }
  return { code: 'unknown', message: '다운로드에 실패했습니다. yt-dlp 업데이트(setup.mjs 재실행)로 해결되는 경우가 많습니다.', detail };
}

export class YtdlpError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public detail: string,
  ) {
    super(message);
  }
}

export function buildDownloadArgs(preset: PresetId, outputTemplate: string): string[] {
  return [
    ...presetSortArgs(preset),
    '--merge-output-format', 'mp4',
    '-o', outputTemplate,
    '--no-playlist',
    '--newline',
    '--progress-template', PROGRESS_TEMPLATE,
    '--print', 'after_move:filepath',
  ];
}

async function execCapture(bin: string, args: string[]): Promise<{ code: number | null; stdout: string; stderr: string }> {
  const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk: Buffer) => { stdout += String(chunk); });
  child.stderr.on('data', (chunk: Buffer) => { stderr += String(chunk); });
  const code = await new Promise<number | null>((resolve, reject) => {
    let settled = false;
    child.on('close', (c) => {
      if (settled) return;
      settled = true;
      resolve(c);
    });
    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
  return { code, stdout, stderr };
}

export async function runInfo(ytdlpPath: string, url: string): Promise<VideoInfo> {
  const { code, stdout, stderr } = await execCapture(ytdlpPath, ['-J', '--no-playlist', url]);
  if (code !== 0) {
    const classified = classifyError(stderr);
    throw new YtdlpError(classified.code, classified.message, classified.detail);
  }
  return parseInfoJson(stdout);
}

export interface DownloadCallbacks {
  onProgress(sample: ProgressSample): void;
  onFilename(filename: string): void;
}

export interface DownloadResult {
  ok: boolean;
  error: ClassifiedError | null;
}

export async function runDownload(
  ytdlpPath: string,
  url: string,
  preset: PresetId,
  downloadDir: string,
  callbacks: DownloadCallbacks,
): Promise<DownloadResult> {
  const args = buildDownloadArgs(preset, `${downloadDir}/%(title)s [%(id)s].%(ext)s`);
  const child = spawn(ytdlpPath, [...args, url], { stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  let stdoutBuf = '';
  child.stderr.on('data', (chunk: Buffer) => { stderr += String(chunk); });
  child.stdout.on('data', (chunk: Buffer) => {
    stdoutBuf += String(chunk);
    let newlineIdx = stdoutBuf.indexOf('\n');
    while (newlineIdx !== -1) {
      const line = stdoutBuf.slice(0, newlineIdx);
      stdoutBuf = stdoutBuf.slice(newlineIdx + 1);
      newlineIdx = stdoutBuf.indexOf('\n');
      const sample = parseProgressLine(line);
      if (sample) {
        callbacks.onProgress(sample);
        continue;
      }
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('[') && !trimmed.startsWith(PROGRESS_PREFIX.trim())) {
        callbacks.onFilename(trimmed);
      }
    }
  });
  const outcome = await new Promise<{ code: number | null } | { spawnError: Error }>((resolve) => {
    let settled = false;
    child.on('close', (c) => {
      if (settled) return;
      settled = true;
      resolve({ code: c });
    });
    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      resolve({ spawnError: err });
    });
  });
  if ('spawnError' in outcome) {
    return {
      ok: false,
      error: { code: 'unknown', message: 'yt-dlp 실행에 실패했습니다. 경로를 확인하세요.', detail: outcome.spawnError.message },
    };
  }
  if (outcome.code === 0) return { ok: true, error: null };
  return { ok: false, error: classifyError(stderr) };
}
