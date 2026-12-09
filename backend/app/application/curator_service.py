import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import List

from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestException, ConflictException, ForbiddenException, NotFoundException
from app.domain.models import Curator, Trail, User, Waypoint
from app.domain.schemas.curator import (
    CuratorActivity,
    CuratorDashboardResponse,
    CuratorProfileUpdate,
    CuratorTrailEditResponse,
    CuratorTrailSummary,
    NewTrailRequest,
    NewWaypointRequest,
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
                    status=t.status or "ACTIVE",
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

    def _check_theme(self, theme: str) -> str:
        theme = theme.lower().strip()
        if theme not in THEMES:
            raise BadRequestException(code="INVALID_THEME", message=f"Tema harus salah satu dari: {', '.join(sorted(THEMES))}.")
        return theme

    @staticmethod
    def _voucher_code(umkm_name: str, suffix: str, i: int) -> str:
        # Unique, readable code the UMKM can recognise at the counter.
        return f"{re.sub(r'[^A-Z0-9]', '', umkm_name.upper())[:8] or 'NUSA'}{suffix[:4].upper()}{i}"

    def _new_waypoint(self, trail: Trail, w: NewWaypointRequest, i: int, suffix: str) -> Waypoint:
        return Waypoint(
            id=f"wp-c-{suffix}-{i:02d}",
            trail_id=trail.id,
            sequence=i,
            name=w.name.strip(),
            category=w.category,
            description=w.description.strip(),
            lat=w.lat,
            lon=w.lon,
            district_code=trail.district_code,
            radius_m=w.radius_m,
            story_text=w.story_text.strip(),
            umkm_name=w.umkm_name.strip(),
            promo_teaser=w.promo_teaser.strip(),
            voucher_code=self._voucher_code(w.umkm_name, suffix, i),
            voucher_desc=w.voucher_desc.strip(),
        )

    @staticmethod
    def _apply_trail_fields(trail: Trail, req: NewTrailRequest, theme: str) -> None:
        trail.title = req.title.strip()
        trail.theme = theme
        trail.description = req.description.strip()
        trail.district_code = req.district_code
        trail.distance_km = req.distance_km
        trail.est_duration_min = req.est_duration_min
        trail.est_steps = int(round(req.distance_km * STEPS_PER_KM))
        trail.est_kcal = req.est_kcal
        trail.price_idr = req.price_idr
        trail.difficulty = "Mudah" if req.distance_km <= 3 else "Sedang"

    def create_trail(self, user: User, req: NewTrailRequest) -> Trail:
        curator = self._curator_of(user)
        theme = self._check_theme(req.theme)
        suffix = uuid.uuid4().hex[:6]
        trail = Trail(
            id=f"trail-c-{suffix}",
            slug=f"{_slugify(req.title)}-{suffix}",
            city="Bandung",
            curator_id=curator.id,
            status="ACTIVE",
        )
        self._apply_trail_fields(trail, req, theme)
        self.db.add(trail)
        for i, w in enumerate(req.waypoints, start=1):
            self.db.add(self._new_waypoint(trail, w, i, suffix))
        self.db.commit()
        self.db.refresh(trail)
        return trail

    # ------------------------------------------------------------------ edit / archive / delete

    def _own_trail(self, user: User, trail_id: str) -> Trail:
        curator = self._curator_of(user)
        trail = self.db.query(Trail).filter(Trail.id == trail_id).first()
        if not trail:
            raise NotFoundException(code="TRAIL_NOT_FOUND", message=f"Rute dengan ID '{trail_id}' tidak ditemukan.")
        if trail.curator_id != curator.id:
            raise ForbiddenException(code="TRAIL_NOT_OWNED", message="Rute ini milik kurator lain.")
        return trail

    def get_trail_for_edit(self, user: User, trail_id: str) -> CuratorTrailEditResponse:
        trail = self._own_trail(user, trail_id)
        sold = len(trail.passes)
        return CuratorTrailEditResponse(
            id=trail.id,
            status=trail.status or "ACTIVE",
            passes_sold=sold,
            stops_locked=sold > 0,
            title=trail.title,
            theme=trail.theme,
            description=trail.description,
            district_code=trail.district_code,
            distance_km=trail.distance_km,
            est_duration_min=trail.est_duration_min,
            est_kcal=trail.est_kcal,
            price_idr=trail.price_idr,
            waypoints=[
                NewWaypointRequest.model_construct(
                    name=w.name, category=w.category, description=w.description, lat=w.lat, lon=w.lon,
                    radius_m=w.radius_m, story_text=w.story_text, umkm_name=w.umkm_name,
                    promo_teaser=w.promo_teaser, voucher_desc=w.voucher_desc,
                )
                for w in trail.waypoints
            ],
        )

    def update_trail(self, user: User, trail_id: str, req: NewTrailRequest) -> Trail:
        trail = self._own_trail(user, trail_id)
        theme = self._check_theme(req.theme)
        current = list(trail.waypoints)

        if trail.passes:
            # Walkers already hold tickets (and may have checked in) for these exact stops:
            # the wording can change, the places themselves cannot.
            same_stops = len(req.waypoints) == len(current) and all(
                abs(n.lat - o.lat) < 1e-6 and abs(n.lon - o.lon) < 1e-6 and n.radius_m == o.radius_m
                for n, o in zip(req.waypoints, current)
            )
            if not same_stops:
                raise ConflictException(
                    code="TRAIL_STOPS_LOCKED",
                    message="Tiket rute ini sudah terjual: jumlah pos, koordinat, dan radius tidak bisa diubah. Teks pos tetap bisa diedit.",
                )

        self._apply_trail_fields(trail, req, theme)

        suffix = uuid.uuid4().hex[:6]
        for i, w in enumerate(req.waypoints, start=1):
            if i <= len(current):
                wp = current[i - 1]
                wp.sequence = i
                wp.name = w.name.strip()
                wp.category = w.category
                wp.description = w.description.strip()
                wp.lat, wp.lon, wp.radius_m = w.lat, w.lon, w.radius_m
                wp.district_code = trail.district_code
                wp.story_text = w.story_text.strip()
                wp.promo_teaser = w.promo_teaser.strip()
                wp.voucher_desc = w.voucher_desc.strip()
                if wp.umkm_name != w.umkm_name.strip():
                    # A new partner gets its own code; the old one would point to the previous shop.
                    wp.umkm_name = w.umkm_name.strip()
                    wp.voucher_code = self._voucher_code(wp.umkm_name, suffix, i)
            else:
                self.db.add(self._new_waypoint(trail, w, i, suffix))
        for wp in current[len(req.waypoints):]:
            self.db.delete(wp)

        self.db.commit()
        self.db.refresh(trail)
        return trail

    def set_status(self, user: User, trail_id: str, status: str) -> CuratorTrailSummary:
        trail = self._own_trail(user, trail_id)
        trail.status = status
        self.db.commit()
        self.db.refresh(trail)
        return CuratorTrailSummary(
            id=trail.id, title=trail.title, theme=trail.theme, status=trail.status,
            waypoint_count=len(trail.waypoints), price_idr=trail.price_idr, est_kcal=trail.est_kcal,
            distance_km=trail.distance_km, passes_sold=len(trail.passes),
            completed=sum(1 for p in trail.passes if p.status == "COMPLETED"),
            checkins=sum(len(p.checkins) for p in trail.passes),
            commission_idr=sum(p.curator_allocation_idr for p in trail.passes),
        )

    def delete_trail(self, user: User, trail_id: str) -> None:
        trail = self._own_trail(user, trail_id)
        if trail.passes:
            raise ConflictException(
                code="TRAIL_HAS_PASSES",
                message="Rute ini sudah punya tiket terjual sehingga tidak bisa dihapus. Nonaktifkan saja agar tidak tampil di katalog.",
            )
        self.db.delete(trail)  # waypoints go with it (cascade)
        self.db.commit()

