import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { isPresetId } from './presets.js';
import { BusyError, JobRunner, type JobState } from './jobs.js';
import { runDownload, runInfo, YtdlpError, type ClassifiedError } from './ytdlp.js';

export interface AppContext {
  ytdlpPath: string | null;
  ffmpegPath: string | null;
  downloadDir: string;
}

export function createApp(ctx: AppContext): Hono {
  const app = new Hono();
  const runner = new JobRunner();

  app.use('*', async (c, next) => {
    const origin = c.req.header('origin');
    if (origin && !origin.startsWith('chrome-extension://')) {
      return c.json({ error: 'forbidden_origin' }, 403);
    }
    const host = c.req.header('host');
    if (host && !host.startsWith('127.0.0.1:') && !host.startsWith('localhost:') && host !== '127.0.0.1' && host !== 'localhost') {
      return c.json({ error: 'forbidden_host' }, 403);
    }
    await next();
  });

  app.get('/api/health', (c) =>
    c.json({ ok: true, ytdlp: ctx.ytdlpPath !== null, ffmpeg: ctx.ffmpegPath !== null, downloadDir: ctx.downloadDir }),
  );

  app.post('/api/info', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { url?: unknown } | null;
    const url = typeof body?.url === 'string' && /^https?:\/\//.test(body.url) ? body.url : null;
    if (!url) return c.json({ error: 'invalid_url' }, 400);
    if (!ctx.ytdlpPath) return c.json({ error: 'ytdlp_missing' }, 503);
    try {
      return c.json(await runInfo(ctx.ytdlpPath, url));
    } catch (err) {
      if (err instanceof YtdlpError) {
        return c.json({ error: err.code, message: err.message, detail: err.detail }, 502);
      }
      const detail = err instanceof Error ? err.message : String(err);
      return c.json({ error: 'unknown', message: '메타데이터 조회에 실패했습니다.', detail }, 502);
    }
  });

  app.post('/api/download', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { url?: unknown; preset?: unknown } | null;
    const url = typeof body?.url === 'string' && /^https?:\/\//.test(body.url) ? body.url : null;
    if (!url) return c.json({ error: 'invalid_url' }, 400);
    if (!isPresetId(body?.preset)) return c.json({ error: 'invalid_preset' }, 400);
    if (!ctx.ytdlpPath) return c.json({ error: 'ytdlp_missing' }, 503);
    const preset = body?.preset;
    if (!isPresetId(preset)) return c.json({ error: 'invalid_preset' }, 400);
    let job: JobState;
    try {
      job = runner.create(url, preset);
    } catch (err) {
      if (err instanceof BusyError) return c.json({ error: 'busy', jobId: err.activeJobId }, 409);
      throw err;
    }
    void runDownload(ctx.ytdlpPath, url, preset, ctx.downloadDir, {
      onProgress: (sample) => {
        runner.update(job.id, {
          percent: sample.totalBytes !== null && sample.totalBytes > 0
            ? Math.min(100, Math.round(((sample.downloadedBytes ?? 0) / sample.totalBytes) * 100))
            : job.percent,
          speedBytesPerSec: sample.speedBytesPerSec,
          etaSeconds: sample.etaSeconds,
        });
      },
      onFilename: (filename) => runner.update(job.id, { filename }),
    }).then((result: { ok: boolean; error: ClassifiedError | null }) => {
      if (result.ok) {
        runner.update(job.id, { status: 'done', percent: 100 });
      } else {
        runner.update(job.id, {
          status: 'error',
          error: result.error?.message ?? '다운로드에 실패했습니다.',
          errorCode: result.error?.code ?? 'unknown',
          errorDetail: result.error?.detail ?? null,
        });
      }
    });
    return c.json({ jobId: job.id });
  });

  app.get('/api/jobs/:id', (c) => {
    const job = runner.get(c.req.param('id'));
    return job ? c.json(job) : c.json({ error: 'not_found' }, 404);
  });

  app.get('/api/jobs/:id/events', (c) => {
    const id = c.req.param('id');
    return streamSSE(c, async (stream) => {
      for (;;) {
        const job = runner.get(id);
        if (!job) {
          await stream.writeSSE({ data: JSON.stringify({ error: 'not_found' }) });
          break;
        }
        await stream.writeSSE({ data: JSON.stringify(job) });
        if (job.status !== 'downloading') break;
        await stream.sleep(500);
      }
    });
  });

  return app;
}
