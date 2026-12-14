import { access, constants } from 'node:fs/promises';
import path from 'node:path';

const NAMES = process.platform === 'win32'
  ? { ytdlp: 'yt-dlp.exe', ffmpeg: 'ffmpeg.exe' }
  : { ytdlp: 'yt-dlp', ffmpeg: 'ffmpeg' };

export type BinaryName = keyof typeof NAMES;

export function defaultBinDir(): string {
  return process.env.YVD_BIN_DIR ?? path.join(process.cwd(), 'bin');
}

async function isExecutable(p: string): Promise<boolean> {
  try {
    await access(p, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export async function findBinary(name: BinaryName, binDir: string): Promise<string | null> {
  const filename = NAMES[name];
  const local = path.join(binDir, filename);
  if (await isExecutable(local)) return local;
  for (const dir of (process.env.PATH ?? '').split(path.delimiter)) {
    const candidate = path.join(dir, filename);
    if (await isExecutable(candidate)) return candidate;
  }
  return null;
}
