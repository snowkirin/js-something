import { execSync } from 'node:child_process';
import { access, chmod, cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const stage = path.join(root, 'dist', 'youtube-video-downloader');
const zipPath = path.join(root, 'dist', 'youtube-video-downloader.zip');

console.log('1) 확장 프로그램 빌드');
execSync('pnpm --filter @js-something/youtube-video-downloader-extension build', { stdio: 'inherit', cwd: root });

console.log('2) 서버 단일 번들');
await rm(stage, { recursive: true, force: true });
execSync('pnpm --filter @js-something/youtube-video-downloader exec esbuild server/src/index.ts --bundle --platform=node --format=esm --outfile=' + JSON.stringify(path.join(stage, 'server.mjs')), { stdio: 'inherit', cwd: root });

console.log('3) 스테이징 구성');
await mkdir(path.join(stage, 'extension'), { recursive: true });
await cp(path.join(root, 'extension', 'dist'), path.join(stage, 'extension'), { recursive: true });
await cp(path.join(root, 'packaging', 'setup.mjs'), path.join(stage, 'setup.mjs'));
await cp(path.join(root, 'packaging', 'start-mac.command'), path.join(stage, 'start-mac.command'));
await cp(path.join(root, 'packaging', 'start-windows.bat'), path.join(stage, 'start-windows.bat'));
await cp(path.join(root, 'server'), path.join(stage, 'server'), { recursive: true });
await rm(path.join(stage, 'server', 'node_modules'), { recursive: true, force: true });
await rm(path.join(stage, 'server', 'dist'), { recursive: true, force: true });
try {
  await cp(path.join(root, 'docs', 'README.md'), path.join(stage, 'README.md'));
  await cp(path.join(root, 'docs', 'AGENTS.md'), path.join(stage, 'AGENTS.md'));
} catch {
  console.warn('경고: docs/README.md 또는 docs/AGENTS.md가 없습니다. Task 12 완료 후 다시 package 하세요.');
}

console.log('4) 실행 권한 부여');
if (process.platform !== 'win32') {
  await chmod(path.join(stage, 'start-mac.command'), 0o755);
  await chmod(path.join(stage, 'setup.mjs'), 0o755);
}

console.log('5) 필수 파일 검증');
const required = ['server.mjs', 'setup.mjs', 'start-mac.command', 'start-windows.bat', 'extension/manifest.json'];
for (const rel of required) {
  await access(path.join(stage, rel)).catch(() => {
    throw new Error(`필수 파일 누락: ${rel}`);
  });
}

console.log('6) zip 생성');
await rm(zipPath, { force: true });
execSync(`ditto -c -k --keepParent ${JSON.stringify(stage)} ${JSON.stringify(zipPath)}`, { stdio: 'inherit', cwd: root });

console.log(`완료: ${zipPath}`);
