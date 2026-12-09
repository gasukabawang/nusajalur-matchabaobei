import { useCallback, useEffect, useState } from 'react';
import { apiService } from '../api/apiService';
import { culturalContextDirect, nearbyPlacesDirect } from '../api/partners';
import { CulturalContextResponse, HealthSupportResponse, NearbyPlacesResponse, Trail } from '../types';

/**
 * Partner data around a trail: culture (Kel 3), nearby places (Kel 1) and health support (Kel 2).
 *
 * It is optional: screens work without it. The backend is asked first; when it has nothing
 * (e.g. an older server), the public Kel 1 / Kel 3 APIs are read directly.
 */
export function usePartnerData(trail: Trail | null) {
  const [culture, setCulture] = useState<CulturalContextResponse | null>(null);
  const [health, setHealth] = useState<HealthSupportResponse | null>(null);
  const [places, setPlaces] = useState<NearbyPlacesResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(() => {
    if (!trail) return;
    setLoading(true);
    Promise.all([
      apiService
        .getTrailCulturalContext(trail.id)
        .catch(() => null)
        .then(async (c) => {
          if (!c || (c.events.length === 0 && c.stories.length === 0)) {
            const direct = await culturalContextDirect(trail);
            if (direct && (direct.events.length > 0 || direct.stories.length > 0)) return setCulture(direct);
          }
          setCulture(c);
        }),
      apiService.getTrailHealthSupport(trail.id).then(setHealth).catch(() => setHealth(null)),
      apiService
        .getTrailNearbyPlaces(trail.id)
        .catch(() => null)
        .then(async (p) => {
          if (!p || (p.places.length === 0 && p.source === 'fallback')) {
            const direct = await nearbyPlacesDirect(trail);
            if (direct) return setPlaces(direct);
          }
          setPlaces(p);
        }),
    ]).finally(() => setLoading(false));
  }, [trail]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { culture, health, places, loading, reload };
}
