---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Deux programmes complets, commentés ligne par ligne. Lisez chaque commentaire, prédisez l'affichage, puis exécutez.

## Programme 1 : rapport de ventes hebdomadaire

Objectif : calculer le chiffre d'affaires, la moyenne par jour ouvert, le panier moyen, le meilleur jour et les jours sous l'objectif.

```python-run
# Données : une semaine de ventes, une entrée par jour (une liste de dictionnaires = une table)
ventes = [
    {"jour": "lundi", "montant": 1250.0, "commandes": 18},     # chaque dictionnaire est une ligne
    {"jour": "mardi", "montant": 980.5, "commandes": 14},      # chaque clé est une colonne
    {"jour": "mercredi", "montant": 1430.0, "commandes": 21},
    {"jour": "jeudi", "montant": 760.0, "commandes": 11},
    {"jour": "vendredi", "montant": 2110.0, "commandes": 29},
    {"jour": "samedi", "montant": 2540.5, "commandes": 33},
    {"jour": "dimanche", "montant": 0.0, "commandes": 0},      # boutique fermée le dimanche
]
OBJECTIF_JOURNALIER = 1000.0          # constante : nom en majuscules (convention PEP 8)

total = 0.0                           # accumulateur du chiffre d'affaires
total_commandes = 0                   # accumulateur du nombre de commandes
jours_ouverts = 0                     # compteur des jours avec activité
meilleur_jour = None                  # aucun meilleur jour au départ
meilleur_montant = 0.0                # montant de référence pour la comparaison

for ligne in ventes:                  # on parcourt les 7 jours, un dictionnaire à la fois
    montant = ligne["montant"]        # lecture d'une valeur par sa clé
    total += montant                  # équivaut à : total = total + montant
    total_commandes += ligne["commandes"]   # on cumule aussi les commandes
    if montant == 0:                  # jour sans vente ?
        continue                      # on passe directement au jour suivant
    jours_ouverts += 1                # ce jour compte comme jour ouvert
    if montant > meilleur_montant:    # nouveau record ?
        meilleur_montant = montant    # on mémorise le montant record
        meilleur_jour = ligne["jour"] # et le jour correspondant

moyenne = total / jours_ouverts       # moyenne sur les seuls jours ouverts
panier_moyen = total / total_commandes   # montant moyen d'une commande

print(f"Chiffre d'affaires : {total:.2f} MAD")        # .2f : deux décimales
print(f"Moyenne par jour ouvert : {moyenne:.2f} MAD")
print(f"Panier moyen : {panier_moyen:.2f} MAD")
print(f"Meilleur jour : {meilleur_jour} ({meilleur_montant:.2f} MAD)")

print("Jours sous l'objectif :")      # titre de la section suivante du rapport
for ligne in ventes:                  # deuxième parcours des données
    if 0 < ligne["montant"] < OBJECTIF_JOURNALIER:    # ouvert ET sous l'objectif
        ecart = OBJECTIF_JOURNALIER - ligne["montant"]  # manque à gagner du jour
        print(f"- {ligne['jour']} : {ecart:.2f} MAD manquants")  # guillemets simples dans la f-string
```

**Points clés**

- La boucle principale calcule **plusieurs indicateurs en un seul parcours** : c'est plus efficace que de parcourir la liste une fois par indicateur.
- `continue` évite qu'un jour fermé fausse la moyenne et le meilleur jour, tout en le comptant dans le total.
- La comparaison chaînée `0 < montant < OBJECTIF_JOURNALIER` se lit comme en mathématiques.

## Programme 2 : nettoyer des relevés saisis à la main

Objectif : transformer des relevés de température hétérogènes en valeurs numériques fiables, en comptant les rejets par motif.

```python-run
releves_bruts = ["21.5", " 22,1 ", "", "erreur", "-3.0", "24.8", "120", "23.0"]  # saisie manuelle
MIN_PLAUSIBLE, MAX_PLAUSIBLE = -10.0, 50.0   # affectation multiple : deux constantes en une ligne

valides = []                                 # liste qui recevra les valeurs propres
rejets = {"vide": 0, "non numérique": 0, "hors bornes": 0}   # un compteur par motif de rejet

for brut in releves_bruts:                   # on traite chaque relevé brut
    texte = brut.strip().replace(",", ".")   # retire les espaces, virgule -> point décimal
    if texte == "":                          # chaîne vide après nettoyage ?
        rejets["vide"] += 1                  # on comptabilise le rejet
        continue                             # et on passe au relevé suivant
    chiffres = texte.replace(".", "", 1).lstrip("-")   # on retire un point et un signe moins
    if not chiffres.isdigit():               # reste-t-il autre chose que des chiffres ?
        rejets["non numérique"] += 1
        continue
    valeur = float(texte)                    # conversion sûre : le texte est bien un nombre
    if not MIN_PLAUSIBLE <= valeur <= MAX_PLAUSIBLE:   # valeur physiquement improbable ?
        rejets["hors bornes"] += 1
        continue
    valides.append(valeur)                   # la valeur a passé tous les contrôles

print("Valeurs conservées :", valides)
print("Rejets :", rejets)
print(f"Moyenne : {sum(valides) / len(valides):.2f} °C")   # calcul directement dans la f-string
```

**Points clés**

- Chaque contrôle qui échoue **compte le rejet puis passe au suivant** avec `continue` : le code reste plat et lisible, sans `if` imbriqués.
- La vérification `isdigit()` est une astuce de débutant. Au chapitre 3, vous la remplacerez par `try` / `except`, plus robuste.
- Garder la trace des rejets est une bonne pratique : un nettoyage de données doit toujours être **mesuré**.
