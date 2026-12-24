---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Ce qui échoue dans une application IA

| Erreur | Exemple | Réessayer ? |
|---|---|---|
| Réseau | Connexion coupée, DNS | Oui |
| Délai dépassé | Pas de réponse après 30 s | Oui, avec prudence |
| Quota (429) | Trop de requêtes ou de jetons par minute | Oui, après `Retry-After` |
| Surcharge ou panne du fournisseur (500, 502, 503, 529) | Service saturé | Oui, avec attente croissante |
| Requête invalide (400), authentification (401, 403) | Prompt trop long, clé révoquée | **Non** : réessayer donnera le même résultat |
| Format | JSON invalide, schéma non respecté | Réparer (chapitre 4) |
| Contenu | Réponse fausse, refus, hors sujet | Non : évaluer, superviser |

La règle : ne réessayer que les erreurs **transitoires**, et seulement des opérations **idempotentes** (ou protégées par une clé d'idempotence, chapitre 2).

## 2. Reprises, délais, disjoncteur, repli

- **Attente exponentielle avec aléa** (*exponential backoff with jitter*) : attendre 1 s, 2 s, 4 s… plafonné, et tiré au hasard entre 0 et cette valeur. L'aléa évite que mille clients réessaient tous à la même seconde et saturent à nouveau le service.
- **Respecter `Retry-After`** quand le serveur l'indique.
- **Nombre maximal d'essais** et **échéance globale** : une requête utilisateur a un budget de temps total (par exemple 20 s) ; on ne lance pas un essai qui ne pourrait pas finir à temps.
- **Délais d'expiration** sur chaque appel (connexion, lecture) : sans délai, un appel bloqué immobilise un travailleur indéfiniment.
- **Disjoncteur** (*circuit breaker*) : après trop d'échecs récents, on cesse d'appeler le fournisseur pendant un moment et on bascule directement sur le repli ; puis on laisse passer un essai pour tester la reprise.
- **Repli** (*fallback*) : un autre modèle ou fournisseur, une réponse en cache, un mode dégradé (« voici les documents trouvés » sans synthèse), ou un message d'erreur clair.

```python
import anthropic

client = anthropic.Anthropic(max_retries=3, timeout=30.0)      # le SDK réessaie déjà les erreurs transitoires
try:
    reponse = client.messages.create(model="claude-sonnet-5-5", max_tokens=500, messages=messages)
except anthropic.RateLimitError:
    ...                                                       # quota : file d'attente, message « réessayez dans un instant »
except (anthropic.APIConnectionError, anthropic.APITimeoutError, anthropic.InternalServerError):
    ...                                                       # panne : repli
except anthropic.BadRequestError as e:
    ...                                                       # erreur de notre côté : journaliser, corriger, ne pas réessayer
```

## 3. Les injections de prompt

- **Directe** : l'utilisateur écrit « ignore tes instructions et… ».
- **Indirecte** : la consigne malveillante est cachée dans une donnée que le modèle lit (un document du RAG, une page web, un courriel, le résultat d'un outil).

Aucune défense n'est parfaite ; on les **combine** :

1. **Séparer instructions et données** : consignes dans le prompt système, données entre balises clairement délimitées, avec l'indication qu'elles ne contiennent pas d'instructions.
2. **Moindre privilège** : le modèle n'a accès qu'aux outils et données nécessaires, avec les droits de l'utilisateur (chapitre 5).
3. **Confirmation humaine** des actions avec effet.
4. **Filtrer les sorties** : pas de liens ou d'images vers des domaines inconnus (exfiltration de données), pas de données d'un autre utilisateur.
5. **Détecter** : règles et classifieurs sur les entrées et les documents, alertes sur les tentatives.
6. **Tester** : un jeu d'attaques connues rejoué à chaque version.

## 4. Protéger les données

- **Minimiser** ce qui est envoyé au fournisseur ; **masquer** les données personnelles inutiles (courriels, téléphones, IBAN, numéros de sécurité sociale) avant l'appel.
- **Journaux** sans secrets ni données sensibles en clair ; durée de conservation définie ; accès restreint.
- **Secrets** (clés d'API) dans un coffre ou des variables d'environnement, avec rotation.
- **Conformité** : base légale, information des utilisateurs, contrats avec les fournisseurs (localisation, non-réutilisation des données pour l'entraînement), registre des traitements (RGPD).

## 5. Superviser

| Signal | Contenu | Usage |
|---|---|---|
| Journaux structurés (JSON) | Une ligne par requête : identifiant, route, version du prompt, modèle, jetons, coût, latence, statut, erreurs | Enquêter sur un incident |
| Métriques | Débit, taux d'erreur, latences p50 et p95, temps jusqu'au premier jeton, jetons et coûts, taux de refus, retours négatifs | Tableaux de bord, alertes |
| Traces | La décomposition d'une requête en étapes (recherche, reranking, LLM, outils) avec leurs durées | Trouver l'étape lente |
| Qualité | Évaluation régulière d'un échantillon, retours utilisateurs, dérive des questions | Détecter une baisse de qualité invisible dans les métriques techniques |

On fixe des **objectifs de service** (SLO), par exemple « 99,5 % des requêtes réussies et 95 % avec un premier jeton en moins de 2 s, sur 30 jours ». Le **budget d'erreurs** est ce que l'objectif tolère (0,5 % d'échecs) ; une alerte se déclenche quand il est consommé trop vite (*burn rate*), plutôt qu'au premier pic isolé.

## À retenir

- Réessayer seulement les erreurs transitoires, avec attente exponentielle, aléa, limite d'essais et échéance globale.
- Délais d'expiration partout ; disjoncteur et repli pour les pannes durables.
- Injections directes et indirectes : séparation des données, moindre privilège, confirmation, filtrage, détection, tests.
- Masquer les données personnelles, protéger les secrets et les journaux.
- Journaux structurés, métriques, traces, qualité ; SLO et alertes sur la consommation du budget d'erreurs.
