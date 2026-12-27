const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const WATCH_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com']);
const OEMBED_TIMEOUT_MS = 2500;

export interface YoutubeMetadata {
  title: string;
  authorName: string;
  thumbnailUrl: string;
}

export function extractYoutubeId(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  let candidate: string | null = null;

  if (host === 'youtu.be') {
    candidate = parsed.pathname.replace(/^\/+|\/+$/g, '');
  } else if (WATCH_HOSTS.has(host)) {
    if (parsed.pathname === '/watch') {
      candidate = parsed.searchParams.get('v');
    } else {
      const match = parsed.pathname.match(/^\/(?:shorts|embed)\/([^/]+)\/?$/);
      candidate = match ? match[1] : null;
    }
  } else {
    return null;
  }

  if (!candidate || !YOUTUBE_ID_PATTERN.test(candidate)) {
    return null;
  }

  return candidate;
}

export async function fetchYoutubeMetadata(youtubeId: string): Promise<YoutubeMetadata> {
  const fallback: YoutubeMetadata = {
    title: 'YouTube Tutorial Classroom',
    authorName: 'TubeShelf Creator',
    thumbnailUrl: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OEMBED_TIMEOUT_MS);

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${youtubeId}&format=json`;
    const response = await fetch(oembedUrl, { signal: controller.signal });
    if (!response.ok) {
      return fallback;
    }

    const data: unknown = await response.json();
    if (!data || typeof data !== 'object') {
      return fallback;
    }

    const record = data as Record<string, unknown>;
    return {
      title:
        typeof record.title === 'string' && record.title.trim().length > 0
          ? record.title.trim()
          : fallback.title,
      authorName:
        typeof record.author_name === 'string' && record.author_name.trim().length > 0
          ? record.author_name.trim()
          : fallback.authorName,
      thumbnailUrl:
        typeof record.thumbnail_url === 'string' && record.thumbnail_url.trim().length > 0
          ? record.thumbnail_url.trim()
          : fallback.thumbnailUrl,
    };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}
