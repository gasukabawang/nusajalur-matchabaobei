export interface User {
  id: string;
  email: string;
  full_name: string;
  created_at: string;
  /** Set when the account belongs to a local curator. */
  curator_id?: string | null;
}

export interface CuratorTrailSummary {
  id: string;
  title: string;
  theme: string;
  status: string;
  waypoint_count: number;
  price_idr: number;
  est_kcal: number;
  distance_km: number;
  passes_sold: number;
  completed?: number;
  checkins: number;
  commission_idr: number;
}

export interface CuratorActivity {
  kind: 'SALE' | 'CHECKIN';
  at: string;
  trail_id: string;
  trail_title: string;
  waypoint_name?: string | null;
  amount_idr?: number | null;
}

export interface CuratorProfileInfo {
  id: string;
  name: string;
  bio: string;
  avatar_url: string;
  badge?: string | null;
}

export interface CuratorDashboard {
  curator: CuratorProfileInfo;
  trails_count: number;
  passes_sold: number;
  completed?: number;
  walkers?: number;
  checkins: number;
  commission_idr: number;
  commission_month_idr?: number;
  trails: CuratorTrailSummary[];
  recent_activity?: CuratorActivity[];
}

export interface CuratorTrailEdit extends NewTrailPayload {
  id: string;
  status: 'ACTIVE' | 'ARCHIVED';
  passes_sold: number;
  /** Tickets sold: stop count, coordinates and radius can no longer change. */
  stops_locked: boolean;
}

export interface NewWaypointPayload {
  name: string;
  category: string;
  description: string;
  lat: number;
  lon: number;
  radius_m: number;
  story_text: string;
  umkm_name: string;
  promo_teaser: string;
  voucher_desc: string;
}

export interface NewTrailPayload {
  title: string;
  theme: string;
  description: string;
  district_code?: string;
  distance_km: number;
  est_duration_min: number;
  est_kcal: number;
  price_idr: number;
  waypoints: NewWaypointPayload[];
}

export interface Curator {
  id: string;
  name: string;
  bio: string;
  avatar_url: string;
  badge?: string;
}

export interface Waypoint {
  id: string;
  sequence: number;
  name: string;
  category: string;
  description: string;
  lat: float;
  lon: float;
  radius_m: number;
  umkm_name: string;
  promo_teaser: string;
}

export type float = number;

export interface Trail {
  id: string;
  title: string;
  slug: string;
  theme: string;
  description: string;
  city: string;
  distance_km: number;
  est_duration_min: number;
  est_steps: number;
  est_kcal: number;
  price_idr: number;
  difficulty: string;
  /** ACTIVE: bookable. ARCHIVED: hidden by its curator. */
  status?: 'ACTIVE' | 'ARCHIVED';
  distance_from_user_km?: number | null;
  curator: Curator;
  waypoints?: Waypoint[];
}

export interface RainRiskInfo {
  probability: number;
  level: 'low' | 'medium' | 'high' | 'unknown';
  source: 'live' | 'cache' | 'fallback';
}

export interface EventDemandInfo {
  event_id?: string | null;
  event_name?: string | null;
  expected_attendance: number;
  multiplier: number;
  source: 'live' | 'cache' | 'fallback' | 'skipped';
}

export interface PricingCalculation {
  trail_id: string;
  trail_title: string;
  num_waypoints: number;
  base_trail_price_idr: number;
  waypoint_subtotal_idr: number;
  subtotal_idr: number;
  visit_time_evaluated: string;
  visit_date_evaluated?: string | null;
  is_off_peak: boolean;
  discount_percentage: number;
  discount_amount_idr: number;
  final_price_idr: number;
  pricing_rule: string;
  rain_risk?: RainRiskInfo | null;
  event_demand?: EventDemandInfo | null;
  hazard_active?: boolean;
  reschedule_free?: boolean;
}

export interface CulturalEventItem {
  id: string;
  name: string;
  start_date?: string | null;
  setting?: string | null;
  expected_attendance?: number | null;
  location_name?: string | null;
  end_date?: string | null;
  description?: string | null;
  lat?: number | null;
  lon?: number | null;
  source_url?: string | null;
}

export interface CulturalStoryItem {
  id: string;
  title: string;
  type?: string | null;
  summary?: string | null;
  content?: string | null;
  author?: string | null;
  lat?: number | null;
  lon?: number | null;
}

export interface CulturalContextResponse {
  trail_id: string;
  district_code?: string | null;
  events: CulturalEventItem[];
  stories: CulturalStoryItem[];
  source: 'live' | 'cache' | 'fallback' | 'skipped';
  stale: boolean;
}

export interface NearbyPlaceItem {
  id: string;
  name: string;
  category?: string | null;
  lat: number;
  lon: number;
  distance_m?: number | null;
  outdoor: boolean;
  opens?: string | null;
  closes?: string | null;
  closed_today: boolean;
  visit_min?: number | null;
  photo_url?: string | null;
  photo_credit?: string | null;
}

export interface NearbyPlacesResponse {
  trail_id: string;
  places: NearbyPlaceItem[];
  source: 'live' | 'cache' | 'fallback' | 'skipped';
}

export interface PharmacyStockInfo {
  p3k: boolean;
  obat_umum: boolean;
  confidence: number;
  updated_at?: string | null;
}

export interface PharmacySupportItem {
  name: string;
  address?: string | null;
  distance_m?: number | null;
  lat?: number | null;
  lon?: number | null;
  stock?: PharmacyStockInfo | null;
}

export interface HazardAlertItem {
  id?: string | null;
  title: string;
  severity: string;
  description?: string | null;
  district_code?: string | null;
  lat?: number | null;
  lon?: number | null;
}

export interface HealthSupportResponse {
  trail_id: string;
  district_code?: string | null;
  pharmacies: PharmacySupportItem[];
  hazard_alerts: HazardAlertItem[];
  hazard_label?: string | null;
  source: 'live' | 'cache' | 'fallback';
  stale: boolean;
}

export interface WaypointProgress {
  waypoint_id: string;
  waypoint_name: string;
  sequence: number;
  category: string;
  is_checked_in: boolean;
  checked_in_at?: string | null;
  story_text?: string | null;
  umkm_name?: string | null;
  voucher_code?: string | null;
}

export interface PassDetail {
  id: string;
  trail_id: string;
  trail_title: string;
  purchase_date: string;
  visit_date: string;
  status: 'ACTIVE' | 'COMPLETED' | 'EXPIRED';
  total_price_idr: number;
  allocation: {
    total_price_idr: number;
    umkm_allocation_idr: number;
    curator_allocation_idr: number;
    platform_fee_idr: number;
  };
  total_waypoints: number;
  checked_in_count: number;
  completion_percentage: number;
  est_steps: number;
  est_kcal: number;
  waypoints_progress: WaypointProgress[];
}

export interface UserTripHistory {
  user_id: string;
  user_name: string;
  total_passes_purchased: number;
  total_completed_trips: number;
  total_steps_achieved: number;
  total_kcal_burned: number;
  passes: PassDetail[];
}

export interface CheckinResult {
  checkin_id: string;
  pass_id: string;
  waypoint_id: string;
  waypoint_name: string;
  checked_in_at: string;
  user_lat: number;
  user_lon: number;
  waypoint_lat: number;
  waypoint_lon: number;
  distance_m: number;
  radius_m: number;
  is_valid: boolean;
  message: string;
  story_text: string;
  umkm_name: string;
  voucher_code: string;
  voucher_desc: string;
}
