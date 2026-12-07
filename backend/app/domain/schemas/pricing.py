from typing import Optional
from pydantic import BaseModel, Field


class RainRiskInfo(BaseModel):
    probability: int = 0
    level: str = "unknown"  # low, medium, high, unknown
    source: str = "fallback"  # live, cache, fallback


class EventDemandInfo(BaseModel):
    event_id: Optional[str] = None
    event_name: Optional[str] = None
    expected_attendance: int = 0
    multiplier: float = 1.0
    source: str = "fallback"  # live, cache, fallback, skipped


class TrailPricingResponse(BaseModel):
    trail_id: str
    trail_title: str
    num_waypoints: int
    base_trail_price_idr: int
    waypoint_subtotal_idr: int
    subtotal_idr: int
    visit_time_evaluated: Optional[str]
    visit_date_evaluated: Optional[str] = None
    is_off_peak: bool
    discount_percentage: int
    discount_amount_idr: int
    final_price_idr: int
    pricing_rule: str
    rain_risk: Optional[RainRiskInfo] = None
    event_demand: Optional[EventDemandInfo] = None
    hazard_active: bool = False
    reschedule_free: bool = False
