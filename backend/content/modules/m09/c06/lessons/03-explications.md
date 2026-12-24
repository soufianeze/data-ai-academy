---
title: Explications et exemples concrets
kind: explications
duration: 25
---

## Exemple 1 : l'attente exponentielle avec aléa

```python-run
import numpy as np

rng = np.random.default_rng(0)
base, plafond = 1.0, 20.0
print("essai  sans aléa   avec aléa (« full jitter »)")
for essai in range(6):
    attente = min(plafond, base * 2 ** essai)
    print(f"{essai + 1:>5}  {attente:>6.1f} s   {rng.uniform(0, attente):>6.1f} s")

clients = 1000                                                    # 1 000 clients reçoivent une erreur à la même seconde
sans_alea = np.full(clients, 2.0)
avec_alea = rng.uniform(0, 2.0, clients)
pic_sans = np.histogram(sans_alea, bins=np.arange(0, 2.2, 0.2))[0].max()
pic_avec = np.histogram(avec_alea, bins=np.arange(0, 2.2, 0.2))[0].max()
print(f"\nRequêtes de reprise dans la tranche de 0,2 s la plus chargée : {pic_sans} sans aléa, {pic_avec} avec aléa")
```

Sans aléa, tous les clients reviennent ensemble et recréent la surcharge qui a causé l'erreur. L'aléa étale les reprises : le pic passe de 1 000 à 117 requêtes, plus de huit fois moins.

## Exemple 2 : masquer les données personnelles avant l'appel

```python-run
import re

MOTIFS = [
    ("EMAIL", r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+"),
    ("IBAN", r"\bFR\d{2}(?: ?\d{4}){5} ?\d{3}\b"),
    ("TEL", r"(?<!\d)(?:\+33 ?|0)[1-9](?:[ .]?\d{2}){4}(?!\d)"),
    ("NIR", r"\b[12] ?\d{2} ?\d{2} ?\d{2} ?\d{3} ?\d{3} ?\d{2}\b"),
]


def masquer(texte):
    table = {}
    for etiquette, motif in MOTIFS:
        for valeur in re.findall(motif, texte):
            cle = f"[{etiquette}_{sum(k.startswith('[' + etiquette) for k in table) + 1}]"
            table[cle] = valeur
            texte = texte.replace(valeur, cle)
    return texte, table


message = ("Bonjour, je suis joignable au 06 12 34 56 78 ou à marie.durand@exemple.fr. "
           "Mon IBAN FR76 3000 6000 0112 3456 7890 189 a changé, mon numéro de sécurité sociale est 2 85 07 75 123 456 78.")
masque, table = masquer(message)
print(masque)
print(table)
reponse_modele = "C'est noté : le nouvel IBAN [IBAN_1] sera utilisé ; nous vous écrirons à [EMAIL_1]."
for cle, valeur in table.items():
    reponse_modele = reponse_modele.replace(cle, valeur)
print(reponse_modele)
```

Le modèle n'a pas besoin des vraies valeurs pour répondre : il manipule des **jetons de substitution**, que l'application remplace par les vraies valeurs dans la réponse. Les données sensibles ne quittent pas votre système et n'apparaissent pas dans les journaux du fournisseur. Les expressions régulières ne détectent pas tout (un nom propre, une adresse) : en production, on les complète par un détecteur d'entités nommées.

## Exemple 3 : un journal structuré

```python-run
import json
import time
import uuid


def journaliser(**champs):
    ligne = {"horodatage": time.strftime("%Y-%m-%dT%H:%M:%S"), "niveau": "INFO", **champs}
    print(json.dumps(ligne, ensure_ascii=False))


identifiant = str(uuid.uuid4())[:8]
journaliser(requete=identifiant, route="/v1/assistant", utilisateur="u-4821", prompt="repondre@2", modele="grand",
            jetons_entree=1840, jetons_sortie=212, cout_eur=0.0087, latence_ms=2310, premier_jeton_ms=640, statut=200, essais=1)
journaliser(requete=str(uuid.uuid4())[:8], route="/v1/assistant", utilisateur="u-0077", niveau="WARNING", statut=503,
            erreur="fournisseur indisponible", essais=3, repli="recherche_seule")
```

Une ligne JSON par requête, avec des champs **toujours nommés pareil** : on peut filtrer, agréger et alerter sans analyser du texte libre. L'utilisateur est un identifiant pseudonyme ; ni la question ni la réponse ne sont journalisées en clair par défaut (on les conserve, si nécessaire, dans un stockage séparé, protégé et à durée limitée). L'identifiant de requête permet de relier ce journal aux traces et aux journaux des autres services.
