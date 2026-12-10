from typing import Optional
from sqlalchemy.orm import Session
from app.application.remote_integration_service import get_integration_service
from app.core.exceptions import NotFoundException
from app.core.utils import calculate_dynamic_pricing
from app.domain.schemas.pricing import TrailPricingResponse
from app.infrastructure.repositories.trail_repo import TrailRepository


class PricingService:
    def __init__(self, db: Session):
        self.trail_repo = TrailRepository(db)
        self.integration_service = get_integration_service()

    def calculate_price_for_trail(
        self,
        trail_id: str,
        visit_time: Optional[str] = None,
        visit_date: Optional[str] = None,
    ) -> TrailPricingResponse:
        trail = self.trail_repo.get_by_id(trail_id)
        if not trail:
            raise NotFoundException(
                code="TRAIL_NOT_FOUND",
                message=f"Rute jalan kaki dengan ID '{trail_id}' tidak ditemukan.",
            )

        num_waypoints = len(trail.waypoints)
        calc = calculate_dynamic_pricing(
            base_trail_price=trail.price_idr,
            waypoint_count=num_waypoints,
            visit_hour_str=visit_time,
        )

        lat, lon = self.integration_service._trail_coords(trail)
        rain_risk = self.integration_service.get_weather_risk(lat, lon, visit_date)
        event_demand = self.integration_service.get_event_demand(trail, visit_date)
        hazards, _, _ = self.integration_service.get_hazard_alerts(trail)
        hazard_active = len(hazards) > 0

        reschedule_free = hazard_active or (rain_risk.probability >= 70)

        final_price = calc["final_price_idr"]
        pricing_rule = calc["pricing_rule"]

        # Apply event_demand multiplier only if rain_risk is not high (< 70%)
        if rain_risk.probability < 70 and event_demand.multiplier > 1.0:
            final_price = int(round(final_price * event_demand.multiplier))
            pricing_rule = f"{pricing_rule} + event demand ({event_demand.multiplier}x)"

        return TrailPricingResponse(
            trail_id=trail.id,
            trail_title=trail.title,
            num_waypoints=num_waypoints,
            base_trail_price_idr=calc["base_trail_price"],
            waypoint_subtotal_idr=calc["waypoint_subtotal"],
            subtotal_idr=calc["base_subtotal"],
            visit_time_evaluated=visit_time or "Waktu Saat Ini",
            visit_date_evaluated=visit_date,
            is_off_peak=calc["is_off_peak"],
            discount_percentage=calc["discount_percent"],
            discount_amount_idr=calc["discount_amount"],
            final_price_idr=final_price,
            pricing_rule=pricing_rule,
            rain_risk=rain_risk,
            event_demand=event_demand,
            hazard_active=hazard_active,
            reschedule_free=reschedule_free,
        )
