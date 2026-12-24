---
title: Démonstrations pratiques
kind: demo
duration: 20
---

## Démonstration 1 : relancer, corriger, échouer

On charge une journée, on la relance, on reçoit une version corrigée, puis un fichier dont le format change au milieu.

```python-run
# Pédalia, étape 2 : les sources brutes, le pipeline et l'entrepôt (SQLite, pour tout exécuter dans la page).
import hashlib
import json
import math
import random
import sqlite3
from datetime import date, timedelta

AGENCES = {1: ("Gare", "centre", 1.5), 2: ("Mairie", "centre", 1.1), 3: ("Plage", "littoral", 1.3), 4: ("Campus", "nord", 1.0), 5: ("Parc", "nord", 0.8)}
DEBUT = date(2026, 3, 2)                                                   # un lundi


def meteo_du(jour):
    r = random.Random(f"meteo{jour}")
    i = (jour - DEBUT).days
    return {"jour": jour.isoformat(), "temperature": round(11 + 9 * math.sin(i / 40) + r.gauss(0, 2.5), 1), "pluie_mm": round(max(0.0, r.gauss(-1.5, 4)), 1)}


def locations_du(jour, defauts=True):
    """Les lignes brutes d'une journée, comme un export de caisse : du texte, des doublons et quelques erreurs."""
    r, m, lignes = random.Random(f"loc{jour}"), meteo_du(jour), []
    for agence, (_, zone, taille) in AGENCES.items():
        attendu = 14 * taille * (1.6 if jour.weekday() >= 5 else 1.0) * (1 + 0.035 * (m["temperature"] - 12)) * (0.6 if m["pluie_mm"] > 2 else 1)
        if zone == "littoral" and jour.weekday() >= 5:
            attendu *= 1.3
        for n in range(max(1, round(r.gauss(attendu, 1.6)))):
            lignes.append({"id": f"{jour:%m%d}-{agence}-{n:03d}", "agence": str(agence), "jour": jour.isoformat(),
                           "duree_min": str(r.randint(20, 240)), "client": f"client{r.randint(1, 900)}@example.org"})
    if defauts:
        lignes += r.sample(lignes, 2)                                      # la caisse renvoie parfois deux fois la même ligne
        lignes.append({"id": f"{jour:%m%d}-9-000", "agence": "9", "jour": jour.isoformat(), "duree_min": "60", "client": "client1@example.org"})
        if r.random() < 0.3:
            lignes.append({**lignes[0], "id": lignes[0]["id"] + "x", "duree_min": "-15"})
    return lignes


SCHEMA = """
CREATE TABLE IF NOT EXISTS brut_locations (jour TEXT, contenu TEXT);
CREATE TABLE IF NOT EXISTS dim_agence (agence_id INTEGER PRIMARY KEY, nom TEXT, zone TEXT);
CREATE TABLE IF NOT EXISTS dim_jour (jour TEXT PRIMARY KEY, jour_semaine INTEGER, week_end INTEGER, temperature REAL, pluie_mm REAL);
CREATE TABLE IF NOT EXISTS fait_location (location_id TEXT PRIMARY KEY, agence_id INTEGER REFERENCES dim_agence, jour TEXT REFERENCES dim_jour,
                                          duree_min INTEGER, client_hash TEXT);
CREATE TABLE IF NOT EXISTS rejets (jour TEXT, raison TEXT, contenu TEXT);
CREATE TABLE IF NOT EXISTS executions (jour TEXT PRIMARY KEY, lues INTEGER, chargees INTEGER, doublons INTEGER, rejetees INTEGER);
"""


def anonymiser(client, sel="sel-du-cours"):                                # un identifiant stable, sans l'adresse
    return hashlib.sha256((sel + client).encode()).hexdigest()[:12]


def controler(ligne):
    if int(ligne["agence"]) not in AGENCES:
        return "agence inconnue"
    if not ligne["duree_min"].lstrip("-").isdigit() or not 0 < int(ligne["duree_min"]) <= 1440:
        return "durée impossible"
    return None


def ouvrir():
    con = sqlite3.connect(":memory:")
    con.executescript(SCHEMA)
    con.executemany("INSERT INTO dim_agence VALUES (?, ?, ?)", [(i, nom, zone) for i, (nom, zone, _) in AGENCES.items()])
    return con


def charger_jour(con, jour, lignes, meteo):
    """Charge une journée. Relancer la même journée donne exactement le même résultat (idempotence)."""
    j = jour.isoformat()
    with con:                                                              # tout ou rien : une erreur annule la journée entière
        for table in ("brut_locations", "fait_location", "rejets", "executions", "dim_jour"):
            con.execute(f"DELETE FROM {table} WHERE jour = ?", (j,))
        con.execute("INSERT INTO dim_jour VALUES (?, ?, ?, ?, ?)", (j, jour.weekday(), int(jour.weekday() >= 5), meteo["temperature"], meteo["pluie_mm"]))
        vus, chargees, doublons, rejetees = set(), 0, 0, 0
        for l in lignes:
            con.execute("INSERT INTO brut_locations VALUES (?, ?)", (j, json.dumps({**l, "client": anonymiser(l["client"])})))
            raison = controler(l)
            if raison:
                con.execute("INSERT INTO rejets VALUES (?, ?, ?)", (j, raison, l["id"]))
                rejetees += 1
            elif l["id"] in vus:
                doublons += 1
            else:
                vus.add(l["id"])
                con.execute("INSERT INTO fait_location VALUES (?, ?, ?, ?, ?)", (l["id"], int(l["agence"]), j, int(l["duree_min"]), anonymiser(l["client"])))
                chargees += 1
        con.execute("INSERT INTO executions VALUES (?, ?, ?, ?, ?)", (j, len(lignes), chargees, doublons, rejetees))
    return chargees


# ---------------------------------------------------------------------------- relancer, corriger, échouer : l'entrepôt reste juste
con = ouvrir()
jour = DEBUT
compter = lambda: con.execute("SELECT COUNT(*) FROM fait_location").fetchone()[0]
charger_jour(con, jour, locations_du(jour), meteo_du(jour)); print("premier chargement :", compter())
charger_jour(con, jour, locations_du(jour), meteo_du(jour)); print("relancé à l'identique :", compter())
charger_jour(con, jour, locations_du(jour)[:40], meteo_du(jour)); print("source corrigée (40 lignes) :", compter())

abimees = locations_du(jour)
del abimees[25]["agence"]                                                  # la caisse a changé de format au milieu du fichier
try:
    charger_jour(con, jour, abimees, meteo_du(jour))
except KeyError as e:
    print("échec du chargement, colonne", e, "→ toujours", compter(), "lignes : la transaction a été annulée")
```

Le dernier cas est le plus instructif : l'erreur survient à la 26ᵉ ligne, après des suppressions et des insertions. La transaction annule tout, et l'entrepôt garde ses 40 lignes d'avant. Sans elle, il resterait une journée à moitié chargée, plus trompeuse qu'une journée absente.

## Démonstration 2 : cinq contrôles après chargement

Deux incidents se cachent dans ces quatre semaines : une agence n'a rien envoyé un jour, et une journée n'a jamais été chargée.

```python-run
# Pédalia, étape 2 : les sources brutes, le pipeline et l'entrepôt (SQLite, pour tout exécuter dans la page).
import hashlib
import json
import math
import random
import sqlite3
from datetime import date, timedelta

AGENCES = {1: ("Gare", "centre", 1.5), 2: ("Mairie", "centre", 1.1), 3: ("Plage", "littoral", 1.3), 4: ("Campus", "nord", 1.0), 5: ("Parc", "nord", 0.8)}
DEBUT = date(2026, 3, 2)                                                   # un lundi


def meteo_du(jour):
    r = random.Random(f"meteo{jour}")
    i = (jour - DEBUT).days
    return {"jour": jour.isoformat(), "temperature": round(11 + 9 * math.sin(i / 40) + r.gauss(0, 2.5), 1), "pluie_mm": round(max(0.0, r.gauss(-1.5, 4)), 1)}


def locations_du(jour, defauts=True):
    """Les lignes brutes d'une journée, comme un export de caisse : du texte, des doublons et quelques erreurs."""
    r, m, lignes = random.Random(f"loc{jour}"), meteo_du(jour), []
    for agence, (_, zone, taille) in AGENCES.items():
        attendu = 14 * taille * (1.6 if jour.weekday() >= 5 else 1.0) * (1 + 0.035 * (m["temperature"] - 12)) * (0.6 if m["pluie_mm"] > 2 else 1)
        if zone == "littoral" and jour.weekday() >= 5:
            attendu *= 1.3
        for n in range(max(1, round(r.gauss(attendu, 1.6)))):
            lignes.append({"id": f"{jour:%m%d}-{agence}-{n:03d}", "agence": str(agence), "jour": jour.isoformat(),
                           "duree_min": str(r.randint(20, 240)), "client": f"client{r.randint(1, 900)}@example.org"})
    if defauts:
        lignes += r.sample(lignes, 2)                                      # la caisse renvoie parfois deux fois la même ligne
        lignes.append({"id": f"{jour:%m%d}-9-000", "agence": "9", "jour": jour.isoformat(), "duree_min": "60", "client": "client1@example.org"})
        if r.random() < 0.3:
            lignes.append({**lignes[0], "id": lignes[0]["id"] + "x", "duree_min": "-15"})
    return lignes


SCHEMA = """
CREATE TABLE IF NOT EXISTS brut_locations (jour TEXT, contenu TEXT);
CREATE TABLE IF NOT EXISTS dim_agence (agence_id INTEGER PRIMARY KEY, nom TEXT, zone TEXT);
CREATE TABLE IF NOT EXISTS dim_jour (jour TEXT PRIMARY KEY, jour_semaine INTEGER, week_end INTEGER, temperature REAL, pluie_mm REAL);
CREATE TABLE IF NOT EXISTS fait_location (location_id TEXT PRIMARY KEY, agence_id INTEGER REFERENCES dim_agence, jour TEXT REFERENCES dim_jour,
                                          duree_min INTEGER, client_hash TEXT);
CREATE TABLE IF NOT EXISTS rejets (jour TEXT, raison TEXT, contenu TEXT);
CREATE TABLE IF NOT EXISTS executions (jour TEXT PRIMARY KEY, lues INTEGER, chargees INTEGER, doublons INTEGER, rejetees INTEGER);
"""


def anonymiser(client, sel="sel-du-cours"):                                # un identifiant stable, sans l'adresse
    return hashlib.sha256((sel + client).encode()).hexdigest()[:12]


def controler(ligne):
    if int(ligne["agence"]) not in AGENCES:
        return "agence inconnue"
    if not ligne["duree_min"].lstrip("-").isdigit() or not 0 < int(ligne["duree_min"]) <= 1440:
        return "durée impossible"
    return None


def ouvrir():
    con = sqlite3.connect(":memory:")
    con.executescript(SCHEMA)
    con.executemany("INSERT INTO dim_agence VALUES (?, ?, ?)", [(i, nom, zone) for i, (nom, zone, _) in AGENCES.items()])
    return con


def charger_jour(con, jour, lignes, meteo):
    """Charge une journée. Relancer la même journée donne exactement le même résultat (idempotence)."""
    j = jour.isoformat()
    with con:                                                              # tout ou rien : une erreur annule la journée entière
        for table in ("brut_locations", "fait_location", "rejets", "executions", "dim_jour"):
            con.execute(f"DELETE FROM {table} WHERE jour = ?", (j,))
        con.execute("INSERT INTO dim_jour VALUES (?, ?, ?, ?, ?)", (j, jour.weekday(), int(jour.weekday() >= 5), meteo["temperature"], meteo["pluie_mm"]))
        vus, chargees, doublons, rejetees = set(), 0, 0, 0
        for l in lignes:
            con.execute("INSERT INTO brut_locations VALUES (?, ?)", (j, json.dumps({**l, "client": anonymiser(l["client"])})))
            raison = controler(l)
            if raison:
                con.execute("INSERT INTO rejets VALUES (?, ?, ?)", (j, raison, l["id"]))
                rejetees += 1
            elif l["id"] in vus:
                doublons += 1
            else:
                vus.add(l["id"])
                con.execute("INSERT INTO fait_location VALUES (?, ?, ?, ?, ?)", (l["id"], int(l["agence"]), j, int(l["duree_min"]), anonymiser(l["client"])))
                chargees += 1
        con.execute("INSERT INTO executions VALUES (?, ?, ?, ?, ?)", (j, len(lignes), chargees, doublons, rejetees))
    return chargees


# ---------------------------------------------------------------------------- les contrôles de qualité, après chargement
con = ouvrir()
for i in range(28):
    jour = DEBUT + timedelta(days=i)
    lignes = locations_du(jour)
    if i == 17:
        lignes = [l for l in lignes if l["agence"] != "3"]                 # l'agence Plage n'a rien envoyé
    if i == 20:
        continue                                                           # journée jamais chargée
    charger_jour(con, jour, lignes, meteo_du(jour))

CONTROLES = {
    "jours manquants": """WITH RECURSIVE c(j) AS (SELECT MIN(jour) FROM dim_jour UNION ALL SELECT date(j, '+1 day') FROM c WHERE j < (SELECT MAX(jour) FROM dim_jour))
                          SELECT j FROM c LEFT JOIN dim_jour ON jour = j WHERE jour IS NULL""",
    "agences muettes": """SELECT j.jour, a.nom FROM dim_jour j CROSS JOIN dim_agence a LEFT JOIN fait_location f ON f.jour = j.jour AND f.agence_id = a.agence_id
                          GROUP BY j.jour, a.nom HAVING COUNT(f.location_id) = 0""",
    "locations sans agence": "SELECT location_id FROM fait_location WHERE agence_id NOT IN (SELECT agence_id FROM dim_agence)",
    "plus de 5 % de rejets": "SELECT jour, rejetees FROM executions WHERE rejetees > 0.05 * lues",
    "adresses en clair": "SELECT jour FROM brut_locations WHERE contenu LIKE '%@%' LIMIT 1",
}
for nom, requete in CONTROLES.items():
    trouves = con.execute(requete).fetchall()
    print(f"{'ÉCHEC' if trouves else 'ok':<6} {nom:<24} {trouves or ''}")
```

- Chaque contrôle est une requête qui renvoie **les anomalies** : vide, tout va bien ; sinon, on sait où regarder.
- Le « plus de 5 % de rejets » du 19 mars n'est pas une nouvelle panne : sans la Plage, il y a moins de lignes, donc les deux rejets habituels pèsent plus lourd. Une seule cause peut déclencher plusieurs alertes.
- Le contrôle des agences muettes part d'un `CROSS JOIN` : on ne peut pas trouver une absence dans une table qui ne contient que des présences.
