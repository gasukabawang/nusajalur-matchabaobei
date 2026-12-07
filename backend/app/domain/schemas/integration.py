from typing import List, Optional
from pydantic import BaseModel


class CulturalEventItem(BaseModel):
    id: str
    name: str
    start_date: Optional[str] = None
    setting: Optional[str] = None
    expected_attendance: Optional[int] = None
    location_name: Optional[str] = None
    end_date: Optional[str] = None
    description: Optional[str] = None
    lat: Optional[float] = None
    lon: Optional[float] = None
    source_url: Optional[str] = None


class CulturalStoryItem(BaseModel):
    id: str
    title: str
    type: Optional[str] = None
    summary: Optional[str] = None
    content: Optional[str] = None
    author: Optional[str] = None
    lat: Optional[float] = None
    lon: Optional[float] = None


class CulturalContextResponse(BaseModel):
    trail_id: str
    district_code: Optional[str] = None
    events: List[CulturalEventItem] = []
    stories: List[CulturalStoryItem] = []
    source: str = "fallback"  # live, cache, fallback, skipped
    stale: bool = False


class PharmacyStockInfo(BaseModel):
    p3k: bool = False
    obat_umum: bool = False
    confidence: float = 0.0
    updated_at: Optional[str] = None


class PharmacySupportItem(BaseModel):
    name: str
    address: Optional[str] = None
    distance_m: Optional[float] = None
    lat: Optional[float] = None
    lon: Optional[float] = None
    stock: Optional[PharmacyStockInfo] = None


class HazardAlertItem(BaseModel):
    id: Optional[str] = None
    title: str
    severity: str = "medium"
    description: Optional[str] = None
    district_code: Optional[str] = None
    lat: Optional[float] = None
    lon: Optional[float] = None


class HealthSupportResponse(BaseModel):
    trail_id: str
    district_code: Optional[str] = None
    pharmacies: List[PharmacySupportItem] = []
    hazard_alerts: List[HazardAlertItem] = []
    hazard_label: Optional[str] = None
    source: str = "fallback"  # live, cache, fallback
    stale: bool = False


class NearbyPlaceItem(BaseModel):
    id: str
    name: str
    category: Optional[str] = None
    lat: float
    lon: float
    distance_m: Optional[float] = None  # from the trail's last stop
    outdoor: bool = True
    opens: Optional[str] = None
    closes: Optional[str] = None
    closed_today: bool = False
    visit_min: Optional[int] = None
    photo_url: Optional[str] = None
    photo_credit: Optional[str] = None


class NearbyPlacesResponse(BaseModel):
    trail_id: str
    places: List[NearbyPlaceItem] = []
    source: str = "fallback"  # live, cache, fallback, skipped
