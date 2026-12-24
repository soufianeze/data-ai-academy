---
title: Introduction théorique
kind: theorie
duration: 35
---

## 1. Un modèle peut échouer en silence

Une API en panne se voit : elle répond 500. Un modèle dépassé, lui, répond toujours 200, rapidement… et faux. Superviser un service d'IA demande donc deux niveaux :

| Niveau | Question | Mesures |
|---|---|---|
| Service | L'API répond-elle, vite et sans erreur ? | trafic, taux d'erreurs, latence, saturation |
| Modèle | Les prédictions sont-elles encore bonnes ? | dérive des entrées, dérive des prédictions, erreur réelle, effet métier |

## 2. Journaux, métriques, traces

- **Journaux** : des événements détaillés, pour comprendre *un* cas. Écrivez-les en **JSON** sur la sortie standard, avec un identifiant de requête. Jamais de mot de passe, de jeton ni de donnée personnelle inutile.
- **Métriques** : des nombres agrégés dans le temps, pour voir une *tendance* et alerter. Peu coûteuses à conserver.
- **Traces** : le parcours d'une requête à travers plusieurs services, pour savoir *où* le temps passe (OpenTelemetry).

```python
from prometheus_client import Counter, Histogram

REQUETES = Counter("predictions_total", "Prédictions servies", ["version", "statut"])
LATENCE = Histogram("prediction_secondes", "Durée d'une prédiction", buckets=[.025, .05, .1, .2, .4, .8])

@app.post("/predire")
def predire(entree: Entree):
    with LATENCE.time():
        resultat = etat["modele"].predict(entree.en_tableau())
    REQUETES.labels(version=config.version, statut="ok").inc()
    return {"prediction": float(resultat[0]), "version": config.version}
```

N'utilisez pas d'étiquette à valeurs illimitées (identifiant client, texte libre) : chaque combinaison crée une série à stocker.

**Pourquoi des centiles plutôt que des moyennes ?** Si 95 requêtes prennent 50 ms et 5 prennent 3 secondes, la moyenne vaut environ 200 ms et ne décrit personne. Le 95ᵉ centile (p95) montre ce que vivent les utilisateurs les moins bien servis.

## 3. Objectifs de service et budget d'erreur

Un **objectif de service** (SLO) s'énonce simplement : « 99,5 % des requêtes réussissent sur 30 jours ». Les 0,5 % restants forment le **budget d'erreur** : un droit à l'échec, à dépenser en déploiements et en expériences. Budget épuisé ? On ralentit les nouveautés et on fiabilise.

Une bonne **alerte** demande une action humaine immédiate. Alerter sur la **vitesse de consommation du budget**, avec une fenêtre longue (le problème est important) et une fenêtre courte (il est toujours en cours), évite de réveiller quelqu'un pour un pic d'une minute.

```yaml
- alert: BudgetErreurConsommeTropVite
  expr: |
    (sum(rate(predictions_total{statut="erreur"}[1h])) / sum(rate(predictions_total[1h])) > 14.4 * 0.005)
    and
    (sum(rate(predictions_total{statut="erreur"}[5m])) / sum(rate(predictions_total[5m])) > 14.4 * 0.005)
  labels: {gravite: astreinte}
  annotations: {guide: "https://wiki.example.org/predictions/erreurs"}
```

## 4. Les dérives

- **Dérive des données** : la distribution des entrées change (nouvelle clientèle, capteur remplacé, colonne vide). Le modèle peut rester juste.
- **Dérive du concept** : la relation entre entrées et cible change (hausse des prix, nouvelle concurrence). Les entrées peuvent sembler normales, mais le modèle se trompe.
- **Dérive des prédictions** : la distribution des sorties change ; c'est un signal précoce, disponible sans attendre les étiquettes.

L'**indice de stabilité de population** (PSI) compare deux distributions découpées en seaux :

$$\text{PSI} = \sum_i (q_i - p_i)\,\ln\frac{q_i}{p_i}$$

où $p_i$ est la part de la référence dans le seau $i$ et $q_i$ la part actuelle. Repères d'usage : moins de 0,10 stable ; de 0,10 à 0,25 à surveiller ; au-delà, dérive nette. Ce sont des conventions, pas des lois : étalonnez-les sur vos données.

Le juge de paix reste l'**erreur réelle**, quand la vérité finit par être connue (le client a-t-il résilié ?). Elle arrive souvent avec retard : d'ici là, on surveille entrées et prédictions.

| Constat | Réaction |
|---|---|
| Colonne vide ou valeurs aberrantes | Réparer la source ; ne pas réentraîner sur des données cassées |
| Entrées décalées, erreur stable | Surveiller, comprendre, compléter le jeu d'entraînement |
| Erreur en hausse | Réentraîner sur des données récentes, valider, promouvoir (chapitre 3) |
| Erreur en forte hausse juste après un déploiement | Retour arrière d'abord, analyse ensuite |

## 5. La procédure de mise en production

1. **Avant** : tests verts, modèle validé sur données récentes et par segment, tableau de bord et alertes en place, retour arrière **testé**, guide d'intervention rédigé, responsable désigné.
2. **Pendant** : déploiement progressif, hors période de gel, avec quelqu'un qui regarde.
3. **Après** : vérification à chaud (erreurs, latence, prédictions), puis à froid (effet métier).
4. **En cas d'incident** : rétablir d'abord, comprendre ensuite. Un compte rendu **sans reproche** décrit les faits, la chronologie, les causes et des actions datées avec un responsable.

## À retenir

- Superviser le service **et** le modèle : un modèle faux répond 200.
- Journaux JSON sans donnée personnelle ; métriques en centiles ; peu d'étiquettes.
- Alerter sur la consommation du budget d'erreur, pas sur chaque pic.
- Dérive des données ≠ dérive du concept : la première s'observe, la seconde se corrige.
- Une mise en production se prépare : critères d'entrée, retour arrière testé, responsable, compte rendu.
