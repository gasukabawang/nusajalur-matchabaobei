import { Linking } from 'react-native';

type Point = { lat: number; lon: number };

const DIR = 'https://www.google.com/maps/dir/?api=1&travelmode=walking';

/** Walking directions from the user's current location to one stop (opens the Maps app on phones). */
export function openDirectionsTo(stop: Point) {
  Linking.openURL(`${DIR}&destination=${stop.lat},${stop.lon}`);
}

/**
 * The whole trail as one walking route: first stop → stops in between → last stop.
 * Google Maps takes up to 9 stops in between, far more than any trail has.
 */
export function openRouteInMaps(stops: (Point & { sequence: number })[]) {
  const ordered = [...stops].sort((a, b) => a.sequence - b.sequence);
  if (ordered.length === 0) return;
  if (ordered.length === 1) return openDirectionsTo(ordered[0]);
  const at = (p: Point) => `${p.lat},${p.lon}`;
  const middle = ordered.slice(1, -1).slice(0, 9).map(at).join('|');
  Linking.openURL(
    `${DIR}&origin=${at(ordered[0])}&destination=${at(ordered[ordered.length - 1])}` +
      (middle ? `&waypoints=${encodeURIComponent(middle)}` : ''),
  );
}
