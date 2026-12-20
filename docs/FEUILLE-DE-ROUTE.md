# Feuille de route

| Phase | Contenu | État V1 |
|---|---|---|
| 1. Architecture technique et pédagogique | Modèle de données, API, règles de déblocage, gabarit de chapitre, programme des 12 modules | Fait |
| 2. Frontend et tableau de bord | Accueil, connexion, tableau de bord, programme, modules, lecteur de chapitre, profil, mode sombre, responsive | Fait |
| 3. Backend et base de données | FastAPI, PostgreSQL, Alembic, authentification, rôles | Fait |
| 4. Progression et déblocage | Déblocage séquentiel, seuil, tentatives, délai, déblocage manuel, historique | Fait |
| 5. Quiz et exercices | Quiz formatif et final, éditeur Python, tests automatiques, corrections ligne par ligne | Fait (chapitre 1) |
| 6. Vidéos francophones | 4 vidéos vérifiées pour le chapitre 1, emplacement pour vidéo originale, import de fichiers | Fait (chapitre 1) |
| 7. Projets pratiques | TP, projets de chapitre, 12 projets majeurs décrits, rendus et correction | Fait |
| 8. Tests et corrections | 40 tests backend, 3 scénarios Playwright, build vérifié | Fait |
| 9. Déploiement | Dockerfiles, docker-compose, image unique et Blueprint Render + Neon (gratuit), garde-fous de production | Fichiers fournis, testés en mode production |

## Prochaines itérations de contenu

1. **Module 1, chapitres 2 à 7** : fonctions et POO, fichiers et exceptions, NumPy, pandas, visualisation, nettoyage de données réelles, avec le même gabarit (8 exercices, quiz, TP, projet) et des vidéos vérifiées.
2. **Modules 2 à 4** (fondations données) : SQL exécuté dans le navigateur (SQLite via Pyodide), schéma de démonstration, premiers DAG Airflow, tableaux de bord.
3. **Modules 5 à 8** : notebooks scikit-learn et PyTorch, jeux de données publics, projets évalués sur grille.
4. **Modules 9 à 12** : projets d'ingénierie (API, agents, serveur MCP connecté à SQL Server, déploiement) avec dépôts modèles.

## Évolutions techniques envisagées

- Stockage objet (S3 ou compatible) et URL signées pour les vidéos privées ; indispensable en ligne, car le disque de l'offre gratuite de Render est éphémère.
- Rafraîchissement de session et réinitialisation du mot de passe par e-mail.
- Cohortes, groupes et dates d'ouverture par semaine.
- Notifications (rendu corrigé, chapitre débloqué) et forum par chapitre.
- Limitation de débit partagée (Redis) et journalisation centralisée pour un déploiement multi-instance.
