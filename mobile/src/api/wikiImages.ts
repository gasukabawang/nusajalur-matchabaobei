/**
 * Photos for partner content that comes without images (Kel 3 events and stories).
 *
 * Kel 3 stories are written from Indonesian Wikipedia articles, so the article photo
 * (Wikimedia Commons, freely licensed) usually shows the very subject. Events are
 * illustrated with a photo of their venue.
 *
 * Lookups are cheap: one batched exact-title request, then a search only for misses.
 * A search hit is accepted only if every word of the article title is in the query,
 * so "Pasar Cihapit" never comes back as a photo of a bus.
 */
import { Platform } from 'react-native';

const API = 'https://id.wikipedia.org/w/api.php';
const THUMB_PX = 500;
const TIMEOUT_MS = 6000;

const cache = new Map<string, string | null>();

async function query(params: Record<string, string>): Promise<any | null> {
  const qs = new URLSearchParams({ action: 'query', format: 'json', origin: '*', ...params }).toString();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    // Wikimedia asks API clients to identify themselves; browsers may not set User-Agent.
    const headers: Record<string, string> =
      Platform.OS === 'web' ? {} : { 'Api-User-Agent': 'NusaJalur/1.0 (student project)' };
    const res = await fetch(`${API}?${qs}`, { headers, signal: controller.signal });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9À-ɏ\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter((w) => w.length > 1);

/** True when every word of the article title also appears in what we searched for. */
const titleFits = (title: string, q: string) => {
  const qw = new Set(words(q));
  const tw = words(title);
  return tw.length > 0 && tw.every((w) => qw.has(w));
};

/** Exact article titles → thumbnail, in one request (follows redirects). */
async function byTitles(titles: string[]): Promise<void> {
  const todo = titles.filter((t) => t && !cache.has(t));
  if (todo.length === 0) return;
  const data = await query({
    titles: todo.slice(0, 50).join('|'),
    redirects: '1',
    prop: 'pageimages',
    piprop: 'thumbnail',
    pithumbsize: String(THUMB_PX),
  });
  const q = data?.query;
  if (!q) return;
  const norm: Record<string, string> = {};
  for (const n of q.normalized ?? []) norm[n.from] = n.to;
  const redir: Record<string, string> = {};
  for (const r of q.redirects ?? []) redir[r.from] = r.to;
  const pages: Record<string, any> = {};
  for (const p of Object.values<any>(q.pages ?? {})) pages[p.title] = p;
  for (const t of todo) {
    const n = norm[t] ?? t;
    const src = pages[redir[n] ?? n]?.thumbnail?.source;
    if (src) cache.set(t, src);
  }
}

/** Full-text search; first result with a photo whose title fits the query. */
async function bySearch(q: string): Promise<string | null> {
  if (cache.has(q)) return cache.get(q) ?? null;
  const data = await query({
    generator: 'search',
    gsrsearch: q,
    gsrlimit: '4',
    prop: 'pageimages',
    piprop: 'thumbnail',
    pithumbsize: String(THUMB_PX),
  });
  const pages = Object.values<any>(data?.query?.pages ?? {}).sort((a, b) => a.index - b.index);
  const hit = pages.find((p) => p.thumbnail?.source && titleFits(p.title, q));
  const src = hit?.thumbnail?.source ?? null;
  cache.set(q, src);
  return src;
}

/** Photo URLs keyed by the given queries (null when nothing fitting was found). */
export async function wikiImages(queries: string[]): Promise<Record<string, string | null>> {
  const uniq = [...new Set(queries.map((q) => q.trim()).filter(Boolean))];
  await byTitles(uniq);
  const out: Record<string, string | null> = {};
  for (const q of uniq) {
    // One at a time keeps us well inside Wikipedia's rate limits.
    out[q] = cache.has(q) ? cache.get(q) ?? null : await bySearch(q);
  }
  return out;
}
