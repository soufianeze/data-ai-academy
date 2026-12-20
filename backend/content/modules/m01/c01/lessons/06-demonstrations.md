---
title: Démonstrations pratiques
kind: demo
duration: 40
---

Quatre démonstrations qui ressemblent à de vraies demandes métier. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : des statistiques descriptives à la main

Températures maximales d'une semaine (valeurs fictives). Avant d'utiliser NumPy, on calcule soi-même moyenne, minimum, maximum, étendue et écart moyen.

```python-run
jours = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"]
temperatures = [21.4, 23.1, 22.8, 26.5, 24.0, 19.7, 20.3]

n = len(temperatures)
moyenne = sum(temperatures) / n
etendue = max(temperatures) - min(temperatures)

ecarts = 0
for t in temperatures:
    ecarts += abs(t - moyenne)          # écart absolu à la moyenne
ecart_moyen = ecarts / n

print(f"Moyenne {moyenne:.2f} °C | min {min(temperatures)} | max {max(temperatures)}")
print(f"Étendue {etendue:.1f} °C | écart moyen {ecart_moyen:.2f} °C")
for jour, t in zip(jours, temperatures):
    repere = "au-dessus" if t > moyenne else "en dessous"
    print(f"{jour} : {t:>5} °C ({repere} de la moyenne)")
```

**Défi** : ajoutez le calcul de la médiane. Indice : triez la liste avec `sorted()` puis prenez la valeur du milieu.

## Démonstration 2 : compter des fréquences

Catégories des tickets reçus par un service client. On veut le nombre de tickets par catégorie et leur part.

```python-run
tickets = ["facturation", "livraison", "technique", "livraison", "facturation",
           "livraison", "compte", "technique", "livraison", "facturation"]

frequences = {}
for categorie in tickets:
    frequences[categorie] = frequences.get(categorie, 0) + 1

total = len(tickets)
for categorie, nombre in sorted(frequences.items(), key=lambda paire: paire[1], reverse=True):
    print(f"{categorie:<12} {nombre:>2}  {nombre / total:>6.1%}  " + "█" * nombre)
```

Le tri utilise `key=lambda paire: paire[1]` : « trier les paires selon leur deuxième élément ». Les fonctions `lambda` seront expliquées au chapitre suivant.

**Défi** : n'affichez que les catégories qui représentent au moins 20 % des tickets.

## Démonstration 3 : segmenter des clients

Le service marketing veut classer les clients selon leurs achats annuels : *Premium* à partir de 5 000 MAD, *Fidèle* à partir de 2 000 MAD, *Occasionnel* sinon.

```python-run
achats = {"Amal": 6200, "Driss": 1450, "Hind": 2890, "Ilyas": 5100, "Nora": 640, "Saad": 2300}

segments = {"Premium": [], "Fidèle": [], "Occasionnel": []}
for client, montant in achats.items():
    if montant >= 5000:
        segment = "Premium"
    elif montant >= 2000:
        segment = "Fidèle"
    else:
        segment = "Occasionnel"
    segments[segment].append(client)

for segment, clients in segments.items():
    print(f"{segment:<12} {len(clients)} client(s) : {', '.join(clients)}")
```

**Défi** : calculez aussi le chiffre d'affaires total de chaque segment.

## Démonstration 4 : simuler jusqu'à atteindre un objectif

Une start-up compte 2 000 utilisateurs. Chaque mois, elle en gagne 8 % mais en perd 100. En combien de mois dépassera-t-elle 3 000 utilisateurs ?

```python-run
utilisateurs = 2000
mois = 0
while utilisateurs < 3000 and mois < 120:          # garde-fou : 10 ans au maximum
    utilisateurs = max(0, utilisateurs * 1.08 - 100)
    mois += 1

if utilisateurs >= 3000:
    print(f"Objectif atteint au mois {mois} avec {utilisateurs:.0f} utilisateurs")
else:
    print(f"Objectif non atteint après {mois} mois ({utilisateurs:.0f} utilisateurs)")
```

**Défi** : remplacez la perte mensuelle par 200 utilisateurs. Que se passe-t-il, et pourquoi la condition `mois < 120` est-elle indispensable ?
