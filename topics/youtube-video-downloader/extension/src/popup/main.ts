import { parseYouTubeUrl } from '../shared/youtube-url.js';
import { PRESETS, type PresetId } from '../shared/presets.js';
import {
  getHealth,
  postInfo,
  postDownload,
  getJob,
  subscribeJobEvents,
  ServerUnavailableError,
  ApiError,
  type JobResponse,
} from '../shared/api.js';
import { formatDuration, formatSpeed, formatEta } from '../shared/format.js';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const screens = ['checking', 'server-off', 'setup', 'ready', 'progress', 'done', 'error'] as const;
type ScreenId = (typeof screens)[number];

function show(screen: ScreenId): void {
  for (const id of screens) {
    $(`screen-${id}`).classList.toggle('hidden', id !== screen);
  }
}

const COPY_COMMAND = 'node server.mjs';

let currentUrl: string | null = null;
let selectedPreset: PresetId = 'best';
let unsubscribe: (() => void) | null = null;

function stopEvents(): void {
  unsubscribe?.();
  unsubscribe = null;
}

async function checkSetupAndProceed(healthYtdlp: boolean, healthFfmpeg: boolean): Promise<void> {
  if (healthYtdlp && healthFfmpeg) {
    show('ready');
    return;
  }
  $('setup-detail').textContent = `yt-dlp: ${healthYtdlp ? '설치됨' : '미설치'} · ffmpeg: ${healthFfmpeg ? '설치됨' : '미설치'}`;
  show('setup');
}

async function loadCurrentTabUrl(): Promise<string | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return typeof tab?.url === 'string' ? tab.url : null;
}

async function enterReadyScreenWith(rawUrl: string | null): Promise<void> {
  show('ready');
  const parsed = rawUrl ? parseYouTubeUrl(rawUrl) : null;
  $('url-row').classList.toggle('hidden', parsed !== null);
  if (parsed) {
    await loadVideoInfo(parsed.canonicalUrl);
  } else {
    $('video-title').textContent = 'YouTube 링크를 붙여넣으세요';
  }
}

async function loadVideoInfo(url: string): Promise<void> {
  currentUrl = url;
  $('ready-error').classList.add('hidden');
  $<HTMLButtonElement>('btn-download').disabled = true;
  $('video-title').textContent = '불러오는 중…';
  try {
    const info = await postInfo(url);
    $('video-title').textContent = info.title;
    $('video-meta').textContent = [info.uploader, formatDuration(info.duration)].filter(Boolean).join(' · ');
    if (info.thumbnail) {
      $<HTMLImageElement>('thumb').src = info.thumbnail;
      $('thumb').classList.remove('hidden');
    }
    $<HTMLButtonElement>('btn-download').disabled = false;
  } catch (err) {
    $('video-title').textContent = '영상 정보를 가져올 수 없습니다';
    $('ready-error').textContent = err instanceof Error ? err.message : String(err);
    $('ready-error').classList.remove('hidden');
  }
}

function renderJob(job: JobResponse): void {
  if (job.status === 'done') {
    stopEvents();
    $('done-filename').textContent = job.filename ?? '파일명을 확인할 수 없습니다';
    show('done');
    return;
  }
  if (job.status === 'error') {
    stopEvents();
    $('error-message').textContent = job.error ?? '다운로드에 실패했습니다.';
    if (job.errorDetail) {
      $('error-detail').textContent = job.errorDetail;
      $('error-detail-box').classList.remove('hidden');
    }
    show('error');
    return;
  }
  $('bar-fill').style.width = `${job.percent}%`;
  $('progress-text').textContent = [
    `${job.percent}%`,
    formatSpeed(job.speedBytesPerSec),
    job.etaSeconds !== null ? `남은 시간 ${formatEta(job.etaSeconds)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

async function startDownload(): Promise<void> {
  if (!currentUrl) return;
  $('ready-error').classList.add('hidden');
  try {
    const { jobId } = await postDownload(currentUrl, selectedPreset);
    await chrome.storage.session.set({ lastJobId: jobId });
    stopEvents();
    unsubscribe = subscribeJobEvents(jobId, renderJob);
    show('progress');
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      const busyId = typeof err.body['jobId'] === 'string' ? err.body['jobId'] : null;
      if (busyId) {
        await chrome.storage.session.set({ lastJobId: busyId });
        stopEvents();
        unsubscribe = subscribeJobEvents(busyId, renderJob);
        show('progress');
        return;
      }
    }
    $('ready-error').textContent = err instanceof Error ? err.message : String(err);
    $('ready-error').classList.remove('hidden');
  }
}

async function resumeOngoingJob(): Promise<boolean> {
  const { lastJobId } = await chrome.storage.session.get('lastJobId');
  if (typeof lastJobId !== 'string') return false;
  try {
    const job = await getJob(lastJobId);
    if (job.status === 'done') {
      $('done-filename').textContent = job.filename ?? '파일명을 확인할 수 없습니다';
      show('done');
      return true;
    }
    if (job.status === 'error') {
      await chrome.storage.session.remove('lastJobId');
      return false;
    }
    stopEvents();
    unsubscribe = subscribeJobEvents(job.id, renderJob);
    show('progress');
    return true;
  } catch {
    await chrome.storage.session.remove('lastJobId');
    return false;
  }
}

async function boot(): Promise<void> {
  show('checking');
  try {
    const health = await getHealth();
    if (await resumeOngoingJob()) return;
    if (!health.ytdlp || !health.ffmpeg) {
      await checkSetupAndProceed(health.ytdlp, health.ffmpeg);
      return;
    }
    const tabUrl = await loadCurrentTabUrl();
    const parsed = tabUrl ? parseYouTubeUrl(tabUrl) : null;
    await enterReadyScreenWith(parsed ? tabUrl : null);
  } catch (err) {
    if (err instanceof ServerUnavailableError) {
      show('server-off');
      return;
    }
    $('error-message').textContent = err instanceof Error ? err.message : String(err);
    show('error');
  }
}

for (const preset of PRESETS) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = preset.label;
  if (preset.id === selectedPreset) button.classList.add('selected');
  button.addEventListener('click', () => {
    selectedPreset = preset.id;
    for (const child of $('preset-list').children) child.classList.remove('selected');
    button.classList.add('selected');
  });
  $('preset-list').append(button);
}

$('btn-download').addEventListener('click', () => void startDownload());
$('btn-load-url').addEventListener('click', () => {
  const value = $<HTMLInputElement>('url-input').value.trim();
  const parsed = parseYouTubeUrl(value);
  if (parsed) void loadVideoInfo(parsed.canonicalUrl);
  else {
    $('ready-error').textContent = '유효한 YouTube 링크가 아닙니다.';
    $('ready-error').classList.remove('hidden');
  }
});
$('btn-retry').addEventListener('click', () => void boot());
$('btn-retry-setup').addEventListener('click', () => void boot());
$('btn-copy-cmd').addEventListener('click', async () => {
  await navigator.clipboard.writeText(COPY_COMMAND);
  $('btn-copy-cmd').textContent = '복사됨';
  setTimeout(() => { $('btn-copy-cmd').textContent = '명령어 복사'; }, 1500);
});

void boot();
