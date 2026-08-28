export interface ParsedYouTubeUrl {
  videoId: string;
  kind: 'watch' | 'shorts';
  canonicalUrl: string;
}

export function parseYouTubeUrl(raw: string): ParsedYouTubeUrl | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.replace(/^www\./, '');
  if (host === 'youtu.be') {
    const videoId = url.pathname.slice(1).split('/')[0] ?? '';
    if (!videoId) return null;
    return { videoId, kind: 'watch', canonicalUrl: `https://www.youtube.com/watch?v=${videoId}` };
  }
  if (!host.endsWith('youtube.com')) return null;
  if (url.pathname === '/watch') {
    const videoId = url.searchParams.get('v');
    if (!videoId) return null;
    return { videoId, kind: 'watch', canonicalUrl: `https://www.youtube.com/watch?v=${videoId}` };
  }
  const shorts = url.pathname.match(/^\/shorts\/([^/]+)/);
  if (shorts?.[1]) {
    return { videoId: shorts[1], kind: 'shorts', canonicalUrl: `https://www.youtube.com/watch?v=${shorts[1]}` };
  }
  return null;
}
