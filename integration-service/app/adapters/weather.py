"""Open-Meteo: daily rain probability for a visit date."""
from datetime import datetime
from typing import Optional

from app.config import settings
from app.geo import today_wib
from app.partner_client import Result, cached_call, get_json

TTL = 1800  # 30 minutes


def rain_level(probability: int) -> str:
    return "high" if probability >= 70 else ("medium" if probability >= 40 else "low")


async def rain_risk(lat: float, lon: float, visit_date: Optional[str]) -> Result:
    day = visit_date or today_wib().isoformat()
    try:
        delta = (datetime.strptime(day, "%Y-%m-%d").date() - today_wib()).days
    except ValueError:
        return Result("skipped", error="INVALID_DATE")
    if delta < 0 or delta > 15:
        # Open-Meteo only forecasts 16 days ahead; outside that there is nothing to report.
        return Result("skipped", error="OUT_OF_FORECAST_RANGE")

    async def fetch():
        data, err = await get_json(
            "open-meteo",
            settings.WEATHER_BASE_URL,
            params={
                "latitude": round(lat, 4),
                "longitude": round(lon, 4),
                "daily": "precipitation_probability_max",
                "timezone": "Asia/Jakarta",
                "start_date": day,
                "end_date": day,
            },
        )
        if err:
            return None, err
        values = (data or {}).get("daily", {}).get("precipitation_probability_max") if isinstance(data, dict) else None
        if not values or values[0] is None:
            return None, "NO_FORECAST"
        prob = int(values[0])
        return {"probability": prob, "level": rain_level(prob)}, None

    return await cached_call(f"weather:{round(lat, 3)}:{round(lon, 3)}:{day}", TTL, fetch)
