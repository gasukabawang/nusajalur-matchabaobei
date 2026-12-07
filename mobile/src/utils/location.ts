import { Platform } from 'react-native';
import * as Location from 'expo-location';

export type Coords = { lat: number; lon: number; accuracy?: number | null };

export type LocationFailure = 'denied' | 'services_off' | 'insecure' | 'timeout' | 'unavailable';

export type LocationResult = { ok: true; coords: Coords } | { ok: false; reason: LocationFailure };

const toCoords = (loc: Location.LocationObject): Coords => ({
  lat: loc.coords.latitude,
  lon: loc.coords.longitude,
  accuracy: loc.coords.accuracy,
});

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([promise, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

/** Browsers only expose geolocation on https:// or localhost. */
function isInsecureWeb(): boolean {
  return Platform.OS === 'web' && typeof window !== 'undefined' && window.isSecureContext === false;
}

/** Asks for permission (if needed) and returns a reason when location can't be used. */
export async function ensureLocationPermission(): Promise<LocationFailure | null> {
  if (isInsecureWeb()) return 'insecure';

  if (Platform.OS !== 'web') {
    const enabled = await Location.hasServicesEnabledAsync().catch(() => true);
    if (!enabled) return 'services_off';
  }

  const current = await Location.getForegroundPermissionsAsync().catch(() => null);
  if (current?.granted) return null;

  const requested = await Location.requestForegroundPermissionsAsync().catch(() => null);
  return requested?.granted ? null : 'denied';
}

/**
 * One-shot position: tries a fresh fix first, then falls back to the last known position
 * so the UI never hangs when the GPS is slow (indoors, emulators, desktop browsers).
 */
export async function getCurrentCoords(): Promise<LocationResult> {
  const failure = await ensureLocationPermission();
  if (failure) return { ok: false, reason: failure };

  try {
    const fresh = await withTimeout(
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      12000,
    );
    if (fresh) return { ok: true, coords: toCoords(fresh) };
  } catch {
    // fall through to last known position
  }

  const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 }).catch(() => null);
  if (last) return { ok: true, coords: toCoords(last) };
  return { ok: false, reason: 'timeout' };
}

/** Live position updates. Returns an unsubscribe function. */
export async function watchCoords(
  onUpdate: (coords: Coords) => void,
  onError: (reason: LocationFailure) => void,
): Promise<() => void> {
  const failure = await ensureLocationPermission();
  if (failure) {
    onError(failure);
    return () => {};
  }

  try {
    const sub = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, distanceInterval: 3, timeInterval: 3000 },
      (loc) => onUpdate(toCoords(loc)),
      () => onError('unavailable'),
    );
    return () => sub.remove();
  } catch {
    onError('unavailable');
    return () => {};
  }
}

/** Great-circle distance in meters (Haversine). */
export function distanceMeters(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatDistance(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;
}
