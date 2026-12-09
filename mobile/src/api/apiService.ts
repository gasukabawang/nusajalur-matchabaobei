import { api } from './client';
import {
  User,
  Trail,
  PricingCalculation,
  PassDetail,
  UserTripHistory,
  CheckinResult,
} from '../types';

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export const apiService = {
  // Health
  checkHealth: async () => {
    return api.get<{ status: string }>('/health');
  },

  // Auth
  login: async (email: string, password: string): Promise<LoginResponse> => {
    return api.post<LoginResponse>('/auth/login', { email, password });
  },

  register: async (email: string, password: string, full_name: string, as_curator = false): Promise<LoginResponse> => {
    return api.post<LoginResponse>('/auth/register', { email, password, full_name, as_curator });
  },

  // Trails
  getTrails: async (params?: {
    city?: string;
    theme?: string;
    max_duration_min?: number;
    lat?: number;
    lon?: number;
  }): Promise<{ total: number; trails: Trail[] }> => {
    const query = new URLSearchParams();
    if (params?.city) query.append('city', params.city);
    if (params?.theme) query.append('theme', params.theme);
    if (params?.max_duration_min) query.append('max_duration_min', params.max_duration_min.toString());
    if (params?.lat !== undefined) query.append('lat', params.lat.toString());
    if (params?.lon !== undefined) query.append('lon', params.lon.toString());

    const qs = query.toString();
    return api.get<{ total: number; trails: Trail[] }>(`/trails${qs ? `?${qs}` : ''}`);
  },

  getTrailDetail: async (trailId: string): Promise<Trail> => {
    return api.get<Trail>(`/trails/${trailId}`);
  },

  getTrailPricing: async (
    trailId: string,
    visitTime?: string,
    visitDate?: string
  ): Promise<PricingCalculation> => {
    const query = new URLSearchParams();
    if (visitTime) query.append('visit_time', visitTime);
    if (visitDate) query.append('visit_date', visitDate);
    const qs = query.toString();
    return api.get<PricingCalculation>(`/trails/${trailId}/pricing${qs ? `?${qs}` : ''}`);
  },

  getTrailCulturalContext: async (trailId: string): Promise<import('../types').CulturalContextResponse> => {
    return api.get(`/trails/${trailId}/cultural-context`);
  },

  getTrailHealthSupport: async (trailId: string): Promise<import('../types').HealthSupportResponse> => {
    return api.get(`/trails/${trailId}/health-support`);
  },

  getTrailNearbyPlaces: async (trailId: string): Promise<import('../types').NearbyPlacesResponse> => {
    return api.get(`/trails/${trailId}/nearby-places`);
  },

  // Passes & Checkins
  purchasePass: async (payload: {
    trail_id: string;
    visit_date?: string;
    visit_time?: string;
  }): Promise<PassDetail> => {
    return api.post<PassDetail>('/passes', payload);
  },

  verifyCheckin: async (
    passId: string,
    payload: {
      waypoint_id: string;
      user_lat: number;
      user_lon: number;
    }
  ): Promise<CheckinResult> => {
    return api.post<CheckinResult>(`/passes/${passId}/checkins`, payload);
  },

  // User Trips & Stats
  updateProfile: async (payload: { full_name?: string; email?: string }): Promise<import('../types').User> => {
    // PUT: the production gateway's CORS list allows PUT but not PATCH.
    return api.put('/users/me', payload);
  },

  changePassword: async (current_password: string, new_password: string): Promise<void> => {
    await api.put('/users/me/password', { current_password, new_password });
  },

  getMyTrips: async (): Promise<UserTripHistory> => {
    return api.get<UserTripHistory>('/users/me/trips');
  },

  // Curator (only for accounts with curator_id)
  getCuratorDashboard: async (): Promise<import('../types').CuratorDashboard> => {
    return api.get('/curator/me');
  },

  updateCuratorProfile: async (changes: { name?: string; bio?: string }): Promise<import('../types').CuratorProfileInfo> => {
    return api.patch('/curator/me', changes);
  },

  createCuratorTrail: async (payload: import('../types').NewTrailPayload): Promise<Trail> => {
    return api.post<Trail>('/curator/trails', payload);
  },

  getCuratorTrail: async (trailId: string): Promise<import('../types').CuratorTrailEdit> => {
    return api.get(`/curator/trails/${trailId}`);
  },

  updateCuratorTrail: async (trailId: string, payload: import('../types').NewTrailPayload): Promise<Trail> => {
    return api.put<Trail>(`/curator/trails/${trailId}`, payload);
  },

  setCuratorTrailStatus: async (trailId: string, status: 'ACTIVE' | 'ARCHIVED') => {
    return api.patch(`/curator/trails/${trailId}/status`, { status });
  },

  deleteCuratorTrail: async (trailId: string): Promise<void> => {
    await api.delete(`/curator/trails/${trailId}`);
  },
};
