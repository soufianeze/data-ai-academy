---
title: Code source commenté ligne par ligne
kind: code
duration: 35
---

Deux programmes complets, commentés ligne par ligne. Le premier est un **mini-orchestrateur** qui reproduit le cœur d'Airflow ; le second montre un backfill idempotent.

## Programme 1 : un mini-orchestrateur

```python-run
from graphlib import TopologicalSorter


class Tache:
    def __init__(self, nom, fonction, amont=(), retries=0, regle="all_success"):
        self.nom, self.fonction, self.amont = nom, fonction, set(amont)
        self.retries, self.regle = retries, regle


def executer_dag(taches, ds):
    """Exécute les tâches dans l'ordre topologique et renvoie l'état de chacune."""
    par_nom = {t.nom: t for t in taches}
    ordre = TopologicalSorter({t.nom: t.amont for t in taches}).static_order()
    etats = {}
    for nom in ordre:
        tache = par_nom[nom]
        amonts = [etats[a] for a in tache.amont]
        if tache.regle == "all_success" and any(e != "success" for e in amonts):
            etats[nom] = "upstream_failed"                      # on ne lance pas la tâche
            print(f"[{ds}] {nom:<12} upstream_failed")
            continue
        for tentative in range(1, tache.retries + 2):           # 1 essai + les reprises
            try:
                tache.fonction(ds)
                etats[nom] = "success"
                break
            except Exception as erreur:
                etats[nom] = "failed"
                print(f"[{ds}] {nom:<12} tentative {tentative} échouée : {erreur}")
        print(f"[{ds}] {nom:<12} {etats[nom]}")
    return etats


appels = {"api": 0}

def extraire(ds):
    appels["api"] += 1
    if appels["api"] < 3:                                       # deux pannes passagères
        raise ConnectionError("API indisponible")

def valider(ds):
    if ds == "2026-06-02":
        raise ValueError("fichier vide")                        # erreur de données : pas de reprise utile

def ne_rien_faire(ds):
    pass


dag = [
    Tache("extraire", extraire, retries=3),
    Tache("valider", valider, amont=["extraire"]),
    Tache("charger", ne_rien_faire, amont=["valider"]),
    Tache("nettoyer", ne_rien_faire, amont=["charger"], regle="all_done"),
]
for ds in ["2026-06-01", "2026-06-02"]:
    print(executer_dag(dag, ds))
```

**Ce qu'il faut remarquer**

- Une panne passagère (connexion) est absorbée par les reprises ; une erreur de **données** (fichier vide) échoue à nouveau à chaque tentative : les reprises ne la corrigent pas.
- `charger` n'est pas lancée quand `valider` échoue (`upstream_failed`), mais `nettoyer`, en règle `all_done`, s'exécute quoi qu'il arrive.
- Le vrai Airflow fait la même chose, en distribuant les tâches sur des workers et en enregistrant chaque état dans sa base.

## Programme 2 : un backfill idempotent

```python-run
import sqlite3
from datetime import date, timedelta

con = sqlite3.connect(":memory:")
con.execute("CREATE TABLE ventes_jour (ds TEXT PRIMARY KEY, ca REAL, maj INTEGER)")
execution = {"n": 0}                                            # numéro d'exécution, pour observer


def source(ds):
    """Simule la source : le CA d'un jour est toujours le même."""
    return 10000 + 100 * date.fromisoformat(ds).day


def tache_charger(ds):
    with con:                                                   # une partition = une ligne, remplacée en entier
        con.execute("INSERT OR REPLACE INTO ventes_jour VALUES (?, ?, ?)", (ds, source(ds), execution["n"]))


def backfill(debut, fin):
    execution["n"] += 1
    jour = debut
    while jour <= fin:                                          # une exécution par date logique
        tache_charger(jour.isoformat())
        jour += timedelta(days=1)


backfill(date(2026, 6, 1), date(2026, 6, 5))                   # premier chargement
backfill(date(2026, 6, 3), date(2026, 6, 4))                   # on rejoue deux jours après une correction
for ligne in con.execute("SELECT * FROM ventes_jour ORDER BY ds"):
    print(ligne)
print("Total :", con.execute("SELECT COUNT(*), SUM(ca) FROM ventes_jour").fetchone())
```

**Ce qu'il faut remarquer**

- Chaque exécution traite **sa** date logique, passée en paramètre : jamais `date.today()`.
- Rejouer les 3 et 4 juin remplace leurs lignes (colonne `maj` = 2) sans créer de doublon : le total reste celui de 5 jours.
- Dans Airflow, la commande `airflow dags backfill -s 2026-06-03 -e 2026-06-04 pipeline_ventes` (Airflow 2) lance ce rattrapage ; dans l'interface, on peut aussi « vider » (*clear*) des tâches pour les relancer.
