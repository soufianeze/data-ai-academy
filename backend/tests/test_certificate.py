from sqlalchemy import select

from app.db import utcnow
from app.models import Chapter, ChapterProgress, User
from tests.conftest import register


def test_certificat_verrouille_puis_delivre(client, admin_client, db):
    learner = register(client)
    assert client.get("/api/certificates/me").json()["eligible"] is False
    assert client.get("/api/certificates/me/pdf").status_code == 403

    preview = admin_client.get(f"/api/admin/learners/{learner['id']}/certificate.pdf")
    assert preview.status_code == 200 and preview.content.startswith(b"%PDF")

    user = db.scalar(select(User).where(User.id == learner["id"]))
    for chapter in db.scalars(select(Chapter)):
        db.add(ChapterProgress(user_id=user.id, chapter_id=chapter.id, validated_at=utcnow(), validation_score=90.0,
                               attempts_count=1, time_spent_seconds=0))
    db.commit()

    status = client.get("/api/certificates/me").json()
    assert status["eligible"] is True and status["progress_pct"] == 100.0
    pdf = client.get("/api/certificates/me/pdf")
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")

    code = client.get("/api/certificates/me").json()["certificate"]["code"]
    verified = client.get(f"/api/certificates/verify/{code}").json()
    assert verified == {"valid": True, "full_name": "Lina Haddad", "issued_at": verified["issued_at"]}
    assert client.get("/api/certificates/verify/FAUX-CODE").json() == {"valid": False}

    dashboard = client.get("/api/me/dashboard").json()
    assert dashboard["certificate"]["issued"] is True
