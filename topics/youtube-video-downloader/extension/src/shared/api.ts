import type { PresetId } from './presets.js';

export const SERVER_BASE = 'http://127.0.0.1:8765';

export interface HealthResponse {
  ok: boolean;
  ytdlp: boolean;
  ffmpeg: boolean;
  downloadDir: string;
}

export interface InfoResponse {
  id: string;
  title: string;
  duration: number | null;
  thumbnail: string | null;
  uploader: string | null;
}

export interface JobResponse {
  id: string;
  status: 'downloading' | 'done' | 'error';
  percent: number;
  speedBytesPerSec: number | null;
  etaSeconds: number | null;
  filename: string | null;
  error: string | null;
  errorCode: string | null;
  errorDetail: string | null;
}

export class ServerUnavailableError extends Error {
  constructor() {
    super('로컬 서버에 연결할 수 없습니다.');
  }
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: Record<string, unknown>,
  ) {
    super(typeof body['error'] === 'string' ? body['error'] : `HTTP ${status}`);
  }
}

async function request<T>(path: string, init: RequestInit | undefined, fetchFn: typeof fetch): Promise<T> {
  let res: Response;
  try {
    res = await fetchFn(`${SERVER_BASE}${path}`, init);
  } catch {
    throw new ServerUnavailableError();
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    throw new ApiError(res.status, body);
  }
  return (await res.json()) as T;
}

const JSON_POST = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export function getHealth(fetchFn: typeof fetch = fetch): Promise<HealthResponse> {
  return request<HealthResponse>('/api/health', undefined, fetchFn);
}

export function postInfo(url: string, fetchFn: typeof fetch = fetch): Promise<InfoResponse> {
  return request<InfoResponse>('/api/info', JSON_POST({ url }), fetchFn);
}

export function postDownload(url: string, preset: PresetId, fetchFn: typeof fetch = fetch): Promise<{ jobId: string }> {
  return request<{ jobId: string }>('/api/download', JSON_POST({ url, preset }), fetchFn);
}

export function getJob(id: string, fetchFn: typeof fetch = fetch): Promise<JobResponse> {
  return request<JobResponse>(`/api/jobs/${encodeURIComponent(id)}`, undefined, fetchFn);
}

export function subscribeJobEvents(id: string, onJob: (job: JobResponse) => void): () => void {
  const source = new EventSource(`${SERVER_BASE}/api/jobs/${encodeURIComponent(id)}/events`);
  source.onmessage = (event) => {
    try {
      onJob(JSON.parse(event.data) as JobResponse);
    } catch {
      // 잘못된 SSE 페이로드는 무시한다
    }
  };
  return () => source.close();
}
