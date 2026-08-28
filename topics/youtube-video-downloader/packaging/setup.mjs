import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { access, chmod, mkdir, mkdtemp, readdir, rename, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';

const YTDLP_URLS = {
  darwin: 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos',
  win32: 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe',
};

const FFMPEG_URLS = {
  darwin: 'https://evermeet.cx/ffmpeg/getrelease/zip',
  win32: 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip',
};

export function selectDownloadPlan(platform) {
  if (platform !== 'darwin' && platform !== 'win32') return null;
  const isWin = platform === 'win32';
  return {
    'bin/yt-dlp.exe': isWin
      ? { url: YTDLP_URLS.win32, exec: true }
      : undefined,
    'bin/yt-dlp': isWin ? undefined : { url: YTDLP_URLS.darwin, exec: true },
    'bin/ffmpeg.exe': isWin ? { url: FFMPEG_URLS.win32, zip: true, member: 'ffmpeg.exe' } : undefined,
    'bin/ffmpeg': isWin ? undefined : { url: FFMPEG_URLS.darwin, zip: true, member: 'ffmpeg' },
  };
}

function run(cmd, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: options.capture ? 'pipe' : 'inherit', ...options });
    let stdout = '';
    if (options.capture) child.stdout.on('data', (c) => { stdout += String(c); });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(stdout) : reject(new Error(`${cmd} 종료 코드 ${code}`))));
  });
}

async function download(url, dest) {
  console.log(`  다운로드: ${url}`);
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`다운로드 실패 (HTTP ${res.status}): ${url}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest));
}

async function extractZip(zipPath, extractDir, member, dest) {
  if (process.platform === 'win32') {
    await run('powershell', ['-NoProfile', '-Command', `Expand-Archive -Force -Path '${zipPath}' -DestinationPath '${extractDir}'`]);
    const found = await findFile(extractDir, member);
    if (!found) throw new Error(`압축 해제 결과에서 ${member}를 찾지 못했습니다.`);
    await rename(found, dest);
  } else {
    await run('unzip', ['-o', zipPath, '-d', extractDir]);
    const found = await findFile(extractDir, member);
    if (!found) throw new Error(`압축 해제 결과에서 ${member}를 찾지 못했습니다.`);
    await rename(found, dest);
  }
}

async function findFile(dir, filename) {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  for (const entry of entries) {
    if (entry.isFile() && entry.name === filename) return path.join(entry.parentPath, entry.name);
  }
  return null;
}

async function verify(label, args) {
  const out = await run(args[0], args.slice(1), { capture: true }).catch(() => null);
  if (out === null) {
    console.log(`  ✗ ${label} 검증 실패`);
    return false;
  }
  console.log(`  ✓ ${label}: ${out.trim().split('\n')[0]}`);
  return true;
}

async function main() {
  const root = path.dirname(fileURLToPath(import.meta.url));
  const plan = selectDownloadPlan(process.platform);
  if (!plan) {
    console.error(`지원하지 않는 플랫폼입니다: ${process.platform} (macOS/Windows만 지원)`);
    process.exit(1);
  }
  await mkdir(path.join(root, 'bin'), { recursive: true });
  const temp = await mkdtemp(path.join(os.tmpdir(), 'yvd-setup-'));

  for (const [destRel, spec] of Object.entries(plan)) {
    if (!spec) continue;
    const dest = path.join(root, destRel);
    try {
      await access(dest);
      console.log(`건너뜀(이미 있음): ${destRel}`);
      continue;
    } catch {
      // 없으면 진행
    }
    if (spec.zip) {
      const zipPath = path.join(temp, path.basename(destRel) + '.zip');
      await download(spec.url, zipPath);
      await extractZip(zipPath, path.join(temp, 'extract'), spec.member, dest);
    } else {
      await download(spec.url, dest);
    }
    if (spec.exec && process.platform !== 'win32') await chmod(dest, 0o755);
  }

  await rm(temp, { recursive: true, force: true });

  console.log('\n검증:');
  const ytdlpOk = await verify('yt-dlp', [path.join(root, 'bin', process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp'), '--version']);
  const ffmpegOk = await verify('ffmpeg', [path.join(root, 'bin', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'), '-version']);
  console.log('\n셋업이 ' + (ytdlpOk && ffmpegOk ? '완료되었습니다. 런처로 서버를 시작하세요.' : '끝나지 않았습니다. 위 오류를 확인하세요.'));
  if (!ytdlpOk || !ffmpegOk) process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((err) => {
    console.error(`셋업 실패: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
