"""Commandes d'administration.

    python -m app.cli init            # migrations + contenu + admin + données de démo
    python -m app.cli migrate         # applique les migrations Alembic
    python -m app.cli load-content    # (re)charge le contenu pédagogique (--force pour tout réécrire)
    python -m app.cli create-admin --email ... --password ... --name ...
    python -m app.cli reset --yes     # efface la base puis réinitialise (développement uniquement)
"""

import argparse
import hashlib
import sys
from pathlib import Path

from alembic import command
from alembic.config import Config

from app.core.config import BACKEND_DIR, get_settings
from app.db import Base, SessionLocal, engine
from app.models import AppSetting
from app.seed import ensure_admin, ensure_rules, seed_demo
from app.services.content_loader import load_all


def alembic_config() -> Config:
    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    return cfg


def migrate() -> None:
    command.upgrade(alembic_config(), "head")
    print("Migrations appliquées.")


def content_hash(content_dir: Path) -> str:
    digest = hashlib.sha256()
    for path in sorted(p for p in content_dir.rglob("*") if p.is_file()):
        digest.update(str(path.relative_to(content_dir)).encode())
        digest.update(path.read_bytes())
    return digest.hexdigest()


def seed(force_content: bool = False, demo: bool | None = None, skip_if_unchanged: bool = False) -> None:
    """Charge le contenu, les règles, l'administrateur et la démo.

    Avec skip_if_unchanged (démarrage du serveur), le contenu n'est rechargé que si les fichiers ont
    changé depuis le dernier chargement : les redémarrages sont rapides et les modifications faites
    dans l'espace administrateur ne sont pas écrasées.
    """
    settings = get_settings()
    demo = settings.DEMO_DATA if demo is None else demo
    current = content_hash(settings.CONTENT_DIR)
    with SessionLocal() as db:
        stored = db.get(AppSetting, "content_hash")
        if skip_if_unchanged and not force_content and stored and stored.value.get("sha256") == current:
            print("Contenu inchangé depuis le dernier chargement.")
        else:
            summary = load_all(db, settings.CONTENT_DIR, force=force_content)
            if stored is None:
                db.add(AppSetting(key="content_hash", value={"sha256": current}))
            else:
                stored.value = {"sha256": current}
            print(
                f"Contenu chargé : {summary['modules']} modules, {summary['chapters']} chapitres "
                f"({summary['full_chapters']} complets)."
            )
        ensure_rules(db)
        admin = ensure_admin(db)
        created = seed_demo(db) if demo else 0
        db.commit()
    print(f"Administrateur : {admin.email}")
    if demo and created:
        print(f"Données de démonstration : {created} apprenant(s) créé(s) (mot de passe : Demo123!).")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    sub = parser.add_subparsers(dest="command", required=True)
    p_init = sub.add_parser("init", help="Migrations + contenu + admin + démo")
    p_init.add_argument("--no-demo", action="store_true", help="Ne pas créer les apprenants de démonstration")
    sub.add_parser("migrate", help="Appliquer les migrations")
    p_load = sub.add_parser("load-content", help="Charger le contenu pédagogique")
    p_load.add_argument("--force", action="store_true", help="Réécrire les chapitres déjà chargés")
    p_admin = sub.add_parser("create-admin", help="Créer ou promouvoir un administrateur")
    p_admin.add_argument("--email", required=True)
    p_admin.add_argument("--password", required=True)
    p_admin.add_argument("--name", default="Administrateur")
    p_reset = sub.add_parser("reset", help="Tout effacer et réinitialiser (développement)")
    p_reset.add_argument("--yes", action="store_true")
    args = parser.parse_args(argv)

    if args.command == "init":
        migrate()
        seed(demo=False if args.no_demo else None, skip_if_unchanged=True)
    elif args.command == "migrate":
        migrate()
    elif args.command == "load-content":
        seed(force_content=args.force, demo=False)
    elif args.command == "create-admin":
        with SessionLocal() as db:
            user = ensure_admin(db, args.email, args.password, args.name)
            db.commit()
            print(f"Administrateur prêt : {user.email}")
    elif args.command == "reset":
        if get_settings().is_production or not args.yes:
            print("Refusé : ajoutez --yes (et jamais en production).")
            return 1
        Base.metadata.drop_all(engine)
        with engine.begin() as conn:
            conn.exec_driver_sql("DROP TABLE IF EXISTS alembic_version")
        migrate()
        seed()
    return 0


if __name__ == "__main__":
    sys.exit(main())
