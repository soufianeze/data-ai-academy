"""Point d'entrée FastAPI : DATA & AI ENGINEERING ACADEMY."""

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import IntegrityError

from app.api import auth, curriculum, learning, me, quizzes
from app.api.admin import content as admin_content
from app.api.admin import learners as admin_learners
from app.core.config import get_settings


def create_app() -> FastAPI:
    settings = get_settings()
    settings.check_production_safety()

    app = FastAPI(
        title=settings.APP_NAME,
        version="1.0.0",
        description="API de la plateforme de bootcamp Data Science & AI Engineering.",
        docs_url="/api/docs",
        redoc_url=None,
        openapi_url="/api/openapi.json",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("X-Frame-Options", "DENY")
        return response

    @app.exception_handler(IntegrityError)
    async def integrity_error(_: Request, __: IntegrityError):
        return JSONResponse(status_code=409, content={"detail": "Conflit : cette donnée existe déjà."})

    for router in (
        auth.router,
        curriculum.router,
        learning.router,
        quizzes.router,
        me.router,
        admin_content.router,
        admin_learners.router,
    ):
        app.include_router(router, prefix="/api")

    @app.get("/api/health", tags=["Système"])
    def health() -> dict:
        return {"status": "ok", "app": settings.APP_NAME}

    settings.MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    app.mount("/api/static", StaticFiles(directory=settings.STATIC_DIR), name="static")
    app.mount("/api/media", StaticFiles(directory=settings.MEDIA_DIR), name="media")
    return app


app = create_app()
