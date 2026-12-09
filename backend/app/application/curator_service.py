import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import List

from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestException, ForbiddenException
from app.domain.models import Curator, Trail, User, Waypoint
from app.domain.schemas.curator import (
    CuratorActivity,
    CuratorDashboardResponse,
    CuratorProfileUpdate,
    CuratorTrailSummary,
    NewTrailRequest,
)
from app.domain.schemas.trail import CuratorProfile

THEMES = {"heritage", "kuliner", "arsitektur", "alam", "sejarah"}
STEPS_PER_KM = 1350  # same ratio the seeded trails use
WIB = timezone(timedelta(hours=7))


def _utc(dt: datetime) -> datetime:
    # SQLite hands back naive datetimes; they are stored in UTC.
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def _slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:60] or "rute"


class CuratorService:
    """Curator side of the Trail Composer context: own trails and the 15% commission they earn."""

    def __init__(self, db: Session):
        self.db = db

    def _curator_of(self, user: User) -> Curator:
        curator = self.db.query(Curator).filter(Curator.id == user.curator_id).first() if user.curator_id else None
        if not curator:
            raise ForbiddenException(code="NOT_A_CURATOR", message="Akun ini bukan akun kurator.")
        return curator

    def dashboard(self, user: User) -> CuratorDashboardResponse:
        curator = self._curator_of(user)
        trails: List[Trail] = (
            self.db.query(Trail).filter(Trail.curator_id == curator.id).order_by(Trail.created_at.desc()).all()
        )
        now_wib = datetime.now(WIB)
        month_start = now_wib.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

        items = []
        walkers = set()
        month_commission = 0
        activity: List[CuratorActivity] = []
        for t in trails:
            for p in t.passes:
                walkers.add(p.user_id)
                if p.purchase_date and _utc(p.purchase_date) >= month_start:
                    month_commission += p.curator_allocation_idr
                if p.purchase_date:
                    activity.append(
                        CuratorActivity(
                            kind="SALE", at=_utc(p.purchase_date), trail_id=t.id, trail_title=t.title,
                            amount_idr=p.curator_allocation_idr,
                        )
                    )
                for c in p.checkins:
                    if c.checked_in_at:
                        activity.append(
                            CuratorActivity(
                                kind="CHECKIN", at=_utc(c.checked_in_at), trail_id=t.id, trail_title=t.title,
                                waypoint_name=c.waypoint.name if c.waypoint else None,
                            )
                        )
            items.append(
                CuratorTrailSummary(
                    id=t.id,
                    title=t.title,
                    theme=t.theme,
                    waypoint_count=len(t.waypoints),
                    price_idr=t.price_idr,
                    est_kcal=t.est_kcal,
                    distance_km=t.distance_km,
                    passes_sold=len(t.passes),
                    completed=sum(1 for p in t.passes if p.status == "COMPLETED"),
                    checkins=sum(len(p.checkins) for p in t.passes),
                    commission_idr=sum(p.curator_allocation_idr for p in t.passes),
                )
            )
        activity.sort(key=lambda a: a.at, reverse=True)
        return CuratorDashboardResponse(
            curator=CuratorProfile.model_validate(curator, from_attributes=True),
            trails_count=len(items),
            passes_sold=sum(i.passes_sold for i in items),
            completed=sum(i.completed for i in items),
            walkers=len(walkers),
            checkins=sum(i.checkins for i in items),
            commission_idr=sum(i.commission_idr for i in items),
            commission_month_idr=month_commission,
            trails=items,
            recent_activity=activity[:8],
        )

    def update_profile(self, user: User, req: CuratorProfileUpdate) -> CuratorProfile:
        curator = self._curator_of(user)
        if req.name is not None:
            curator.name = req.name.strip()
        if req.bio is not None:
            curator.bio = req.bio.strip()
        self.db.commit()
        self.db.refresh(curator)
        return CuratorProfile.model_validate(curator, from_attributes=True)

    def create_trail(self, user: User, req: NewTrailRequest) -> Trail:
        curator = self._curator_of(user)
        theme = req.theme.lower().strip()
        if theme not in THEMES:
            raise BadRequestException(code="INVALID_THEME", message=f"Tema harus salah satu dari: {', '.join(sorted(THEMES))}.")

        suffix = uuid.uuid4().hex[:6]
        trail_id = f"trail-c-{suffix}"
        trail = Trail(
            id=trail_id,
            title=req.title.strip(),
            slug=f"{_slugify(req.title)}-{suffix}",
            theme=theme,
            description=req.description.strip(),
            city="Bandung",
            district_code=req.district_code,
            distance_km=req.distance_km,
            est_duration_min=req.est_duration_min,
            est_steps=int(round(req.distance_km * STEPS_PER_KM)),
            est_kcal=req.est_kcal,
            price_idr=req.price_idr,
            difficulty="Mudah" if req.distance_km <= 3 else "Sedang",
            curator_id=curator.id,
        )
        self.db.add(trail)
        for i, w in enumerate(req.waypoints, start=1):
            self.db.add(
                Waypoint(
                    id=f"wp-c-{suffix}-{i:02d}",
                    trail_id=trail_id,
                    sequence=i,
                    name=w.name.strip(),
                    category=w.category,
                    description=w.description.strip(),
                    lat=w.lat,
                    lon=w.lon,
                    district_code=req.district_code,
                    radius_m=w.radius_m,
                    story_text=w.story_text.strip(),
                    umkm_name=w.umkm_name.strip(),
                    promo_teaser=w.promo_teaser.strip(),
                    # Unique, readable code the UMKM can recognise at the counter.
                    voucher_code=f"{re.sub(r'[^A-Z0-9]', '', w.umkm_name.upper())[:8] or 'NUSA'}{suffix[:4].upper()}{i}",
                    voucher_desc=w.voucher_desc.strip(),
                )
            )
        self.db.commit()
        self.db.refresh(trail)
        return trail
