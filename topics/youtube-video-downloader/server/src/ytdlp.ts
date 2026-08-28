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
  if (text.includes('sign in to confirm')) {
    return { code: 'bot_check', message: 'YouTube가 요청을 차단했습니다. yt-dlp를 업데이트하세요(setup.mjs 재실행).', detail };
  }
  if (text.includes('private video')) {
    return { code: 'private', message: '비공개 영상입니다.', detail };
  }
  if (text.includes('sign in') || text.includes('age')) {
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
