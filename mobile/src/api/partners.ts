/**
 * Direct reads from partner APIs that are public (no API key needed).
 *
 * The backend is the normal path (it caches and shapes partner data). These are
 * only used when the connected backend does not provide the data yet, e.g. a
 * production server that still runs an older version.
 */
import { CulturalContextResponse, NearbyPlaceItem, NearbyPlacesResponse, Trail } from '../types';
import { distanceMeters } from '../utils/location';

const KEL1_URL = 'https://bertigasamatitut.stei.fun'; // Bolang API · Katalog Tempat (public read)
const KEL3_URL = 'https://ciciclaypot.stei.fun'; // Kisah & Kalender Budaya (public read)

const PLACE_RADIUS_M = 2500;
const PLACE_SAME_AS_STOP_M = 150;
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const TIMEOUT_MS = 8000;

const isBandung = (trail: Trail) => (trail.city || '').toLowerCase().includes('bandung');

async function getJson(url: string): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const listOf = (data: any): any[] =>
  Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : Array.isArray(data?.data) ? data.data : [];

/** Kel 1: places from the catalogue within 2.5 km of the route, nearest to the last stop first. */
export async function nearbyPlacesDirect(trail: Trail): Promise<NearbyPlacesResponse | null> {
  const stops = [...(trail.waypoints ?? [])].sort((a, b) => a.sequence - b.sequence);
  if (!isBandung(trail) || stops.length === 0) return null;

  const data = await getJson(`${KEL1_URL}/api/places?limit=100`);
  if (!data) return null;

  const last = stops[stops.length - 1];
  const dayKey = DAY_KEYS[new Date().getDay()];
  const places: NearbyPlaceItem[] = [];
  for (const p of listOf(data)) {
    if (p?.lat == null || p?.lon == null) continue;
    const nearest = Math.min(...stops.map((w) => distanceMeters(w, p)));
    if (nearest < PLACE_SAME_AS_STOP_M || nearest > PLACE_RADIUS_M) continue;
    const hours: string[] | undefined = p.opening_hours?.[dayKey];
    places.push({
      id: String(p.id),
      name: p.name ?? '',
      category: p.category ?? null,
      lat: p.lat,
      lon: p.lon,
      distance_m: Math.round(distanceMeters(last, p)),
      outdoor: !!p.outdoor,
      opens: hours?.[0] ?? null,
      closes: hours?.[1] ?? null,
      closed_today: !!p.opening_hours && !hours,
      visit_min: p.default_visit_min ?? null,
      photo_url: p.photo?.url ?? null,
      photo_credit: p.photo?.credit ?? null,
    });
  }
  places.sort((a, b) => (a.distance_m ?? 0) - (b.distance_m ?? 0));
  return { trail_id: trail.id, places: places.slice(0, 6), source: 'live' };
}

/** Kel 3: the full text of one story (the nearby list only carries a shortened summary). */
export async function storyBodyDirect(id: string): Promise<string | null> {
  if (!id) return null;
  const data = await getJson(`${KEL3_URL}/api/stories/${encodeURIComponent(id)}`);
  const body = data?.body ?? data?.content ?? null;
  return typeof body === 'string' && body.trim() ? body.trim() : null;
}

/** Kel 3: events (3 km) and stories (2 km) around the start of the route. */
export async function culturalContextDirect(trail: Trail): Promise<CulturalContextResponse | null> {
  const start = [...(trail.waypoints ?? [])].sort((a, b) => a.sequence - b.sequence)[0];
  if (!isBandung(trail) || !start) return null;

  const at = `lat=${start.lat}&lon=${start.lon}`;
  const [ev, st] = await Promise.all([
    getJson(`${KEL3_URL}/api/events?${at}&radius_km=3`),
    getJson(`${KEL3_URL}/api/stories/nearby?${at}&radius_km=2`),
  ]);
  if (!ev && !st) return null;

  const seen = new Set<string>();
  const events = listOf(ev)
    .filter((e) => {
      const id = String(e.id ?? e.event_id ?? e.name);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .slice(0, 5)
    .map((e) => ({
      id: String(e.id ?? e.event_id ?? ''),
      name: String(e.name ?? e.title ?? ''),
      start_date: e.start_date ?? e.date ?? null,
      setting: e.setting ?? null,
      expected_attendance: e.expected_attendance ?? null,
      location_name: e.location_text ?? e.location_name ?? null,
      end_date: e.end_date ?? null,
      description: e.description ?? null,
      lat: e.location?.lat ?? e.lat ?? null,
      lon: e.location?.lon ?? e.lon ?? null,
      source_url: e.source_url ?? null,
    }));
  const stories = listOf(st)
    .slice(0, 5)
    .map((s) => ({
      id: String(s.id ?? s.story_id ?? ''),
      title: String(s.title ?? ''),
      type: s.type ?? s.category ?? null,
      summary: s.summary ?? s.excerpt ?? null,
      content: s.content ?? s.body ?? null,
      author: s.author_display ?? null,
      lat: s.location?.lat ?? s.lat ?? null,
      lon: s.location?.lon ?? s.lon ?? null,
    }));

  return { trail_id: trail.id, district_code: null, events, stories, source: 'live', stale: false };
}
