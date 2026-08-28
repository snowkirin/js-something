import os from 'node:os';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { defaultBinDir, findBinary } from './bins.js';

const port = Number(process.env.YVD_PORT ?? 8765);
const downloadDir = process.env.YVD_DOWNLOAD_DIR ?? path.join(os.homedir(), 'Downloads');
const binDir = defaultBinDir();
const ytdlpPath = await findBinary('ytdlp', binDir);
const ffmpegPath = await findBinary('ffmpeg', binDir);

console.log(`youtube-video-downloader 서버 시작 — http://127.0.0.1:${port}`);
console.log(`  yt-dlp: ${ytdlpPath ?? '미설치 (setup.mjs 실행 필요)'}`);
console.log(`  ffmpeg: ${ffmpegPath ?? '미설치 (setup.mjs 실행 필요)'}`);
console.log(`  저장 위치: ${downloadDir}`);

const server = serve({ fetch: createApp({ ytdlpPath, ffmpegPath, downloadDir }).fetch, port, hostname: '127.0.0.1' });
server.on('error', (err: Error & { code?: string }) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`포트 ${port}가 이미 사용 중입니다. YVD_PORT 환경변수로 다른 포트를 지정하세요.`);
  } else {
    console.error(`서버 시작 실패: ${err.message}`);
  }
  process.exit(1);
});
