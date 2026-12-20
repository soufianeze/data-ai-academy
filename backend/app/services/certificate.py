"""Certificat de fin de formation : éligibilité, émission et rendu PDF (ReportLab)."""

import io
import secrets
from datetime import datetime

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfgen import canvas
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Certificate, User
from app.services.progression import Snapshot

INK = HexColor("#0D1B3E")
COBALT = HexColor("#2952E3")
SIGNAL = HexColor("#F2620F")
LINE = HexColor("#D5DEEE")
MUTED = HexColor("#5B6B8C")

MONTHS = [
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
]


def french_date(value: datetime) -> str:
    return f"{value.day} {MONTHS[value.month - 1]} {value.year}"


def is_eligible(snapshot: Snapshot) -> bool:
    return snapshot.total > 0 and snapshot.validated_count == snapshot.total


def get_or_issue(db: Session, user: User, snapshot: Snapshot) -> Certificate:
    cert = db.scalar(select(Certificate).where(Certificate.user_id == user.id))
    if cert:
        return cert
    code = f"DAIA-{secrets.token_hex(3).upper()}-{secrets.token_hex(3).upper()}"
    cert = Certificate(
        user_id=user.id,
        code=code,
        details={"chapters": snapshot.total, "modules": len(snapshot.modules), "global_pct": snapshot.global_pct},
    )
    db.add(cert)
    db.commit()
    return cert


def render_pdf(
    full_name: str,
    modules: list[str],
    chapters_count: int,
    issued_at: datetime,
    code: str,
    preview: bool = False,
) -> bytes:
    buffer = io.BytesIO()
    width, height = landscape(A4)
    c = canvas.Canvas(buffer, pagesize=(width, height))
    c.setTitle(f"Certificat - {full_name}")
    c.setAuthor("DATA & AI ENGINEERING ACADEMY")

    # Cadre fin
    c.setStrokeColor(LINE)
    c.setLineWidth(1)
    c.rect(28, 28, width - 56, height - 56)

    # Rail de progression : 12 étapes validées (signature visuelle de la plateforme)
    rail_x, top, bottom = 70, height - 80, 80
    c.setStrokeColor(COBALT)
    c.setLineWidth(2)
    c.line(rail_x, bottom, rail_x, top)
    step = (top - bottom) / 11
    for i in range(12):
        y = top - i * step
        c.setFillColor(COBALT if i < 11 else SIGNAL)
        c.circle(rail_x, y, 5.5, stroke=0, fill=1)
        c.setFillColor(MUTED)
        c.setFont("Helvetica", 7)
        c.drawRightString(rail_x - 12, y - 2.5, f"S{i + 1}")

    left = 120
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 13)
    c.drawString(left, height - 82, "DATA & AI ENGINEERING ACADEMY")
    c.setFillColor(MUTED)
    c.setFont("Helvetica", 10)
    c.drawString(left, height - 98, "Bootcamp intensif Data Science, Machine Learning et AI Engineering - 12 semaines")

    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 34)
    c.drawString(left, height - 170, "Certificat de réussite")

    c.setFillColor(MUTED)
    c.setFont("Helvetica", 13)
    c.drawString(left, height - 205, "Décerné à")
    c.setFillColor(COBALT)
    c.setFont("Helvetica-Bold", 30)
    c.drawString(left, height - 245, full_name)

    c.setFillColor(INK)
    c.setFont("Helvetica", 12)
    c.drawString(
        left,
        height - 280,
        f"pour avoir validé les {len(modules)} modules et les {chapters_count} chapitres du parcours, "
        "évaluations finales comprises.",
    )

    # Liste des modules sur deux colonnes
    c.setFont("Helvetica", 9)
    c.setFillColor(MUTED)
    col_width = 300
    for i, title in enumerate(modules):
        col, row = divmod(i, 6)
        c.drawString(left + col * col_width, height - 318 - row * 15, f"{i + 1}. {title}"[:62])

    # Pied : date, code de vérification, signature
    c.setStrokeColor(LINE)
    c.line(left, 118, width - 70, 118)
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 10)
    c.drawString(left, 98, "Date de délivrance")
    c.drawString(left + 200, 98, "Code de vérification")
    c.drawString(width - 260, 98, "Direction pédagogique")
    c.setFont("Helvetica", 10)
    c.setFillColor(MUTED)
    c.drawString(left, 82, french_date(issued_at))
    c.drawString(left + 200, 82, code)
    c.drawString(width - 260, 82, "DATA & AI ENGINEERING ACADEMY")

    if preview:
        c.saveState()
        c.setFillColor(HexColor("#F2620F"))
        c.setFillAlpha(0.12)
        c.setFont("Helvetica-Bold", 96)
        c.translate(width / 2, height / 2)
        c.rotate(24)
        c.drawCentredString(0, -30, "APERÇU")
        c.restoreState()

    c.showPage()
    c.save()
    return buffer.getvalue()
