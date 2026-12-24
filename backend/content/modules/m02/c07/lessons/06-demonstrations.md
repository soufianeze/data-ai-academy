---
title: Démonstrations pratiques
kind: demo
duration: 35
---

Quatre démonstrations qui reproduisent des situations réelles d'orchestration. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : le parallélisme gagné par un DAG

```python-run
from graphlib import TopologicalSorter

durees = {"extraire_ventes": 12, "extraire_stocks": 8, "extraire_meteo": 3,
          "transformer": 10, "charger": 5, "agreger": 4, "rapport": 1}
dag = {"extraire_ventes": set(), "extraire_stocks": set(), "extraire_meteo": set(),
       "transformer": {"extraire_ventes", "extraire_stocks", "extraire_meteo"},
       "charger": {"transformer"}, "agreger": {"charger"}, "rapport": {"agreger"}}

fin = {}
for tache in TopologicalSorter(dag).static_order():
    debut = max((fin[a] for a in dag[tache]), default=0)       # démarre quand tous ses amonts sont finis
    fin[tache] = debut + durees[tache]
    print(f"{tache:<16} de {debut:>2} à {fin[tache]:>2} min")
print(f"Séquentiel : {sum(durees.values())} min ; avec le DAG : {max(fin.values())} min")
```

Les trois extractions s'exécutent en même temps : le pipeline dure 32 minutes au lieu de 43. Le **chemin critique** (extraire_ventes → transformer → charger → agreger → rapport) fixe la durée minimale.

**Défi** : rendez `agreger` indépendante de `charger` (elle lit directement le staging) et recalculez la durée.

## Démonstration 2 : le piège de `date.today()`

```python-run
from datetime import date

def tache_naive(ds):
    jour = date.today().isoformat()                 # ignore la date logique
    return f"traite la partition {jour}"

def tache_correcte(ds):
    return f"traite la partition {ds}"

for ds in ["2026-04-01", "2026-04-02", "2026-04-03"]:          # backfill d'avril
    print(f"ds={ds} | naïve : {tache_naive(ds)} | correcte : {tache_correcte(ds)}")
```

Lors d'un backfill, la version naïve traite trois fois la partition d'aujourd'hui et jamais celles d'avril.

**Défi** : écrivez une version qui reçoit l'intervalle de données (`debut`, `fin`) et construit la requête SQL correspondante.

## Démonstration 3 : un capteur qui attend un fichier

```python-run
import itertools

arrivee = 4                                         # le fichier arrive au 4e contrôle
def fichier_present(controle):
    return controle >= arrivee

def capteur(condition, intervalle_min=10, delai_max_min=60):
    for controle in itertools.count(1):
        attente = (controle - 1) * intervalle_min
        if condition(controle):
            print(f"contrôle {controle} (t+{attente} min) : fichier présent, la suite du DAG peut démarrer")
            return True
        if attente >= delai_max_min:
            print(f"contrôle {controle} : délai dépassé, le capteur échoue")
            return False
        print(f"contrôle {controle} (t+{attente} min) : pas encore là")

capteur(fichier_present)
```

Dans Airflow, un `FileSensor` (ou un capteur S3) fait ce travail, avec `poke_interval` et `timeout`. Le mode `reschedule` libère le worker entre deux contrôles.

**Défi** : faites arriver le fichier au 9e contrôle et observez l'échec par dépassement du délai.

## Démonstration 4 : superviser des exécutions

```python-run
import pandas as pd

historique = pd.DataFrame({
    "ds": pd.date_range("2026-06-01", periods=10).strftime("%Y-%m-%d").repeat(3),
    "tache": ["extraire", "transformer", "charger"] * 10,
    "etat": ["success"] * 30,
    "duree_s": [62, 140, 35, 60, 138, 37, 65, 145, 36, 58, 142, 34, 61, 410, 36,
                63, 139, 35, 60, 141, 33, 64, 137, 38, 59, 143, 35, 62, 140, 36],
})
historique.loc[(historique["ds"] == "2026-06-08") & (historique["tache"] == "charger"), "etat"] = "failed"

print(historique.pivot(index="ds", columns="tache", values="etat").loc[lambda d: (d != "success").any(axis=1)])
stats = historique.groupby("tache")["duree_s"].agg(["median", "max"])
print(stats)
lents = historique.merge(stats, on="tache").query("duree_s > 2 * median")
print("Exécutions anormalement lentes :")
print(lents[["ds", "tache", "duree_s", "median"]])
```

L'interface d'Airflow donne ces informations (vue grille, durées des tâches). Surveiller les **durées** permet de détecter une dérive avant qu'elle ne devienne une panne : ici, la transformation du 5 juin a pris trois fois plus de temps que d'habitude.

**Défi** : calculez le taux de succès par tâche.
