/**
 * Resolve a public media path against PUBLIC_MEDIA_BASE.
 * An empty value falls back to the site's own base (GitHub Pages).
 * Absolute URLs are returned unchanged.
 */
const configuredMediaBase = (import.meta.env.PUBLIC_MEDIA_BASE ?? '').trim().replace(/\/+$/, '');
const siteBase = import.meta.env.BASE_URL.replace(/\/$/, '');

export function mediaUrl(path: string) {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return configuredMediaBase ? configuredMediaBase + normalizedPath : siteBase + normalizedPath;
}
