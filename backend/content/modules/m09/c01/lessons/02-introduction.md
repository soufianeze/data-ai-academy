---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Une application IA est d'abord une application

Le modèle n'est qu'un composant. Autour de lui, une application IA en production contient les mêmes briques que toute application web, plus quelques-unes qui lui sont propres.

```text
 Utilisateur
     │
 ┌───▼──────────┐   ┌──────────────────────────────────────────────┐
 │  Interface   │   │                  Back-end                    │
 │ web, mobile, │──►│  API (FastAPI)  →  Orchestration             │
 │ chat, Slack  │   │  auth, quotas      prompts, RAG, outils      │
 └──────────────┘   │       │                 │                    │
                    │  ┌────▼────┐   ┌────────▼───────┐  ┌───────┐ │
                    │  │  Cache  │   │ Fournisseur LLM│  │ File  │ │
                    │  └─────────┘   │ ou modèle local│  │ tâches│ │
                    │  ┌──────────┐  └────────────────┘  └───────┘ │
                    │  │ Base SQL │  ┌────────────────┐            │
                    │  │ + vecteurs│ │ Stockage objets│            │
                    │  └──────────┘  └────────────────┘            │
                    └──────────────────────────────────────────────┘
                     Observabilité : journaux, métriques, traces, coûts
```

| Composant | Rôle | Exemples |
|---|---|---|
| Interface | Saisie, affichage, streaming, retours utilisateur | Next.js, Streamlit, bot Slack |
| API | Point d'entrée unique : authentification, validation, quotas | FastAPI |
| Orchestration | Construit les prompts, appelle le RAG, les outils, les modèles | Code maison, LangChain, LlamaIndex |
| Modèles | Génération, embeddings, reranking, classification | API d'un fournisseur, modèle auto-hébergé |
| Données | Documents, historique des conversations, vecteurs, utilisateurs | PostgreSQL + pgvector, stockage objets |
| Cache | Éviter de recalculer les réponses et les embeddings | Redis |
| File de tâches | Traitements longs ou différés : ingestion, lots | Celery, RQ, files du cloud |
| Observabilité | Savoir ce qui se passe, combien ça coûte, ce qui échoue | Journaux structurés, métriques, traces |

## 2. Le flux d'une requête

Une question posée à un assistant RAG traverse : l'**authentification**, la **validation**, le **cache**, l'**embedding** de la question, la **recherche** vectorielle, le **reranking**, la **construction du prompt**, l'**appel au LLM** (souvent l'étape la plus longue et la plus chère), le **post-traitement** (vérification des citations, filtres), la **journalisation**. Chaque étape a une latence, un coût et un mode d'échec.

## 3. Synchrone, asynchrone, par lots

| Mode | Principe | Quand |
|---|---|---|
| Synchrone | L'utilisateur attend la réponse dans la même requête HTTP | Chat, recherche : quelques secondes au plus, avec streaming |
| Asynchrone | La requête crée une tâche ; le résultat est récupéré plus tard (sondage, webhook, notification) | Analyse d'un long document, génération d'un rapport |
| Par lots | Un grand nombre d'éléments traités ensemble, hors ligne | Classer 100 000 tickets la nuit ; les API par lots coûtent souvent moins cher |

## 4. Le triangle coût, latence, qualité

On ne maximise jamais les trois à la fois.

- **Qualité** : un modèle plus grand, plus de passages, un reranker, plusieurs appels (vérification, auto-critique).
- **Latence** : un modèle plus petit, moins de jetons en sortie, le streaming, le cache, les appels en parallèle.
- **Coût** : un modèle plus petit, des prompts plus courts, le cache, les lots, le **routage** (un petit modèle par défaut, un grand pour les cas difficiles).

Le bon point dépend du cas d'usage : une aide à la saisie doit répondre en moins d'une seconde ; un rapport mensuel peut prendre dix minutes. On formalise ces attentes dans les **exigences non fonctionnelles** : latence au 95ᵉ percentile, disponibilité, coût maximal par requête ou par mois, confidentialité des données.

## 5. Les choix structurants

- **API d'un fournisseur ou modèle auto-hébergé** : simplicité et qualité contre maîtrise des données et coût fixe (module 8, chapitre 1).
- **Où vivent les données** : région d'hébergement, données personnelles, durée de conservation.
- **Monolithe ou services** : commencer simple (une API, une base) et séparer quand un composant a des besoins propres (ingestion lourde, GPU).
- **Dépendances** : chaque fournisseur est un point de panne ; prévoir délais d'expiration, reprises et solution de repli (chapitre 6).

## 6. Documenter une architecture

- Le **modèle C4** décrit le système à quatre niveaux de zoom : **Contexte** (le système, ses utilisateurs, ses systèmes voisins), **Conteneurs** (applications, bases, services), **Composants** (l'intérieur d'un conteneur), **Code**. Les deux premiers niveaux suffisent souvent.
- Les **ADR** (*Architecture Decision Records*) consignent chaque décision importante : contexte, options, décision, conséquences. Une page par décision, datée, jamais réécrite (on en ajoute une nouvelle qui la remplace).
- Les **exigences non fonctionnelles**, chiffrées et vérifiables.
- Les **flux de données sensibles** : quelles données sortent vers quel fournisseur.

## À retenir

- Le modèle est un composant parmi d'autres ; l'API, les données, le cache, la file et l'observabilité comptent autant.
- Chaque étape du flux a une latence, un coût et un mode d'échec.
- Synchrone pour l'interactif, asynchrone pour le long, par lots pour le volume.
- Coût, latence, qualité : choisir le point adapté au cas d'usage, et le chiffrer.
- Documenter avec C4, des ADR et des exigences non fonctionnelles chiffrées.
