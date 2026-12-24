# Feuille de route

| Phase | Contenu | État |
|---|---|---|
| 1. Architecture technique et pédagogique | Modèle de données, API, règles de déblocage, gabarit de chapitre, programme des 12 modules | Fait |
| 2. Frontend et tableau de bord | Accueil, connexion, tableau de bord, programme, modules, lecteur de chapitre, profil, mode sombre, responsive | Fait |
| 3. Backend et base de données | FastAPI, PostgreSQL, Alembic, authentification, rôles | Fait |
| 4. Progression et déblocage | Déblocage séquentiel, seuil, tentatives, délai, déblocage manuel, historique | Fait |
| 5. Quiz et exercices | Quiz formatif et final, éditeur Python, tests automatiques, corrections ligne par ligne | Fait (81 chapitres) |
| 6. Vidéos francophones | 4 vidéos vérifiées pour le chapitre 1, un emplacement réservé dans chacun des 81 chapitres, import de fichiers | **À compléter** : 80 chapitres n'ont que l'emplacement |
| 7. Projets pratiques | TP, projets de chapitre, 12 projets majeurs décrits, rendus et correction | Fait |
| 8. Tests et corrections | 1 748 tests backend, 3 scénarios Playwright, build vérifié | Fait |
| 9. Déploiement | Dockerfiles, docker-compose, image unique et Blueprint Render + Neon (gratuit), garde-fous de production | Fichiers fournis, testés en mode production |

## Contenu

Les 12 modules (81 chapitres) sont rédigés. Il reste à :

1. **Ajouter les vidéos** : tourner ou sélectionner une vidéo par chapitre, en suivant la règle de vérification de [CONTENU.md](CONTENU.md).
2. **Faire relire** chaque module par un formateur du domaine, puis ajuster durées et difficulté après une première promotion.
3. **Prolonger hors du navigateur** : les sujets qui demandent un serveur, une carte graphique ou une clé d'API (PyTorch, Airflow, Docker, cloud, modèles de langage) sont **simulés** dans les exercices ; le code réel est montré dans les leçons. Des dépôts modèles permettraient de l'exécuter sur la machine de l'apprenant.

## Modèle économique

L'accès est gratuit et aucun code de paiement n'est présent. Une offre payante éventuelle serait une évolution distincte.

## Évolutions techniques envisagées

- Stockage objet (S3 ou compatible) et URL signées pour les vidéos privées ; indispensable en ligne, car le disque de l'offre gratuite de Render est éphémère.
- Rafraîchissement de session et réinitialisation du mot de passe par e-mail.
- Cohortes, groupes et dates d'ouverture par semaine.
- Notifications (rendu corrigé, chapitre débloqué) et forum par chapitre.
- Limitation de débit partagée (Redis) et journalisation centralisée pour un déploiement multi-instance.
