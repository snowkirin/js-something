import { randomUUID } from 'node:crypto';
import type { PresetId } from './presets.js';
import type { ErrorCode } from './ytdlp.js';

export type JobStatus = 'downloading' | 'done' | 'error';

export interface JobState {
  id: string;
  url: string;
  preset: PresetId;
  status: JobStatus;
  percent: number;
  speedBytesPerSec: number | null;
  etaSeconds: number | null;
  filename: string | null;
  error: string | null;
  errorCode: ErrorCode | null;
  errorDetail: string | null;
}

export class BusyError extends Error {
  constructor(public activeJobId: string) {
    super('이미 다운로드가 진행 중입니다.');
  }
}

type JobPatch = Partial<Omit<JobState, 'id' | 'url' | 'preset'>>;

export class JobRunner {
  private jobs = new Map<string, JobState>();
  private activeId: string | null = null;

  get(id: string): JobState | null {
    return this.jobs.get(id) ?? null;
  }

  get current(): JobState | null {
    return this.activeId ? (this.jobs.get(this.activeId) ?? null) : null;
  }

  create(url: string, preset: PresetId): JobState {
    const active = this.current;
    if (active?.status === 'downloading') throw new BusyError(active.id);
    const job: JobState = {
      id: randomUUID(),
      url,
      preset,
      status: 'downloading',
      percent: 0,
      speedBytesPerSec: null,
      etaSeconds: null,
      filename: null,
      error: null,
      errorCode: null,
      errorDetail: null,
    };
    this.jobs.set(job.id, job);
    this.activeId = job.id;
    return job;
  }

  update(id: string, patch: JobPatch): void {
    const job = this.jobs.get(id);
    if (!job) return;
    Object.assign(job, patch);
  }
}
