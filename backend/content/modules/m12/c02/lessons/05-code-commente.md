---
title: Code source commenté ligne par ligne
kind: code
duration: 25
---

Le pipeline de Pédalia, complet : des exports de caisse simulés avec leurs défauts, un entrepôt en étoile et un chargement journalier idempotent. On charge quatre semaines.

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


# ---------------------------------------------------------------------------- quatre semaines de données
con = ouvrir()
for i in range(28):
    jour = DEBUT + timedelta(days=i)
    charger_jour(con, jour, locations_du(jour), meteo_du(jour))

lues, chargees, doublons, rejetees = con.execute("SELECT SUM(lues), SUM(chargees), SUM(doublons), SUM(rejetees) FROM executions").fetchone()
print(f"{lues} lignes lues = {chargees} chargées + {doublons} doublons + {rejetees} rejets :", lues == chargees + doublons + rejetees)
print("rejets par raison :", dict(con.execute("SELECT raison, COUNT(*) FROM rejets GROUP BY raison ORDER BY 1")))

print("\nlocations moyennes par jour :")
for nom, semaine, week_end in con.execute("""
        SELECT a.nom, 1.0 * SUM(CASE WHEN j.week_end = 0 THEN 1 ELSE 0 END) / 20, 1.0 * SUM(j.week_end) / 8
        FROM fait_location f JOIN dim_agence a USING (agence_id) JOIN dim_jour j USING (jour) GROUP BY a.nom ORDER BY 3 DESC"""):
    print(f"  {nom:<8} semaine {semaine:5.1f}   week-end {week_end:5.1f}")

print("\nune ligne de faits :", con.execute("SELECT * FROM fait_location LIMIT 1").fetchone())
```

## Lecture guidée

1. **`locations_du`** imite un vrai export : tout est du texte, des lignes reviennent deux fois, une agence 9 inconnue apparaît chaque jour, certaines durées sont négatives. Le hasard dépend de la date : relancer donne les mêmes données.
2. **`anonymiser`** est appelée **avant** toute écriture, y compris dans la couche brute : aucune adresse n'entre dans l'entrepôt. Dans votre projet, le sel vient d'un coffre de secrets, pas du code.
3. **`controler`** renvoie une raison plutôt qu'un simple faux : un rejet sans explication ne se corrige pas.
4. **`with con:`** ouvre une transaction. Les suppressions et les insertions de la journée réussissent ensemble ou sont annulées ensemble.
5. **La table `executions`** compte ce qui est lu, chargé, en double et rejeté. L'égalité affichée en première ligne prouve que rien n'a disparu.
6. **Le résultat métier** apparaît déjà : la Plage dépasse la Gare le week-end, alors qu'elle est derrière en semaine. C'est exactement ce que le modèle devra apprendre.
