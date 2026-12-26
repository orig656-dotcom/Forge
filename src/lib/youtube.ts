/**
 * YouTube links in the exercise library come in two shapes:
 * - a real video: `youtube.com/watch?v=<id>` / `youtu.be/<id>` / `/embed/<id>`
 * - a search: `youtube.com/results?search_query=...` (no specific video)
 *
 * Only real videos are embedded. Search links are never presented as a
 * specific video — they stay an honest "search on YouTube" link.
 * No video IDs are invented here; only IDs already stored in the data are used.
 */

export type YouTubeLink = { kind: 'video'; id: string } | { kind: 'search'; query: string };

export function parseYouTubeUrl(url: string): YouTubeLink | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.replace(/^www\./, '');
  if (host === 'youtu.be') {
    const id = parsed.pathname.slice(1).split('/')[0];
    return id ? { kind: 'video', id } : null;
  }
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (parsed.pathname === '/watch') {
      const id = parsed.searchParams.get('v');
      return id ? { kind: 'video', id } : null;
    }
    if (parsed.pathname.startsWith('/embed/')) {
      const id = parsed.pathname.split('/')[2];
      return id ? { kind: 'video', id } : null;
    }
    if (parsed.pathname === '/results') {
      const query = parsed.searchParams.get('search_query');
      return query ? { kind: 'search', query } : null;
    }
  }
  return null;
}

/** Privacy-enhanced embed (no cookies until the user plays). No autoplay. */
export function youtubeEmbedUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`;
}

export function youtubeThumbnailUrl(id: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
}
