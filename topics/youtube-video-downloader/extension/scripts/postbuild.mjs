import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
await mkdir(path.join(root, 'dist'), { recursive: true });
await copyFile(path.join(root, 'manifest.json'), path.join(root, 'dist', 'manifest.json'));
console.log('manifest.json → dist/ 복사 완료');
