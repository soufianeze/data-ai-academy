---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations : comparer des stratégies de découpage sur un jeu de questions, mesurer l'effet de la taille des chunks, et réaliser une ingestion incrémentale par empreintes.

## Démonstration 1 : quelle stratégie de découpage ?

On construit un guide de 40 rubriques, chacune de quatre phrases factuelles, et 160 questions dont on connaît la phrase-réponse. Une question est réussie si le premier chunk retrouvé contient la phrase-réponse **entière**.

```python-run
import re
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

rng = np.random.default_rng(12)
objets = ["badge", "ordinateur", "téléphone", "véhicule", "casier", "parking", "écran", "imprimante", "clé", "carte carburant",
          "tablette", "casque", "vélo", "logiciel", "messagerie", "salle de réunion", "mutuelle", "prévoyance", "titre-restaurant", "formation",
          "astreinte", "prime", "note de frais", "congé parental", "télétravail", "déménagement", "covoiturage", "visite médicale", "accident", "badgeuse",
          "archivage", "signature", "courrier", "stagiaire", "alternant", "tuteur", "entretien annuel", "mobilité", "retraite", "épargne"]
gabarits = ["La demande de {o} se fait auprès du service {s}.", "Le délai de traitement pour {o} est de {n} jours ouvrés.",
            "Le coût de {o} est pris en charge à {p} % par l'entreprise.", "En cas de problème avec {o}, contactez le poste {t}."]
services = ["achats", "logistique", "paie", "informatique", "juridique", "accueil", "sécurité", "formation"]
rubriques, questions = [], []
for o in objets:
    phrases = [g.format(o=o, s=rng.choice(services), n=int(rng.integers(2, 30)), p=int(rng.choice([50, 60, 75, 100])),
                        t=int(rng.integers(1000, 9999))) for g in gabarits]
    rubriques.append((f"Rubrique {o}", phrases))
    questions += [(f"Qui gère la demande de {o} ?", phrases[0]), (f"Quel délai de traitement pour {o} ?", phrases[1]),
                  (f"Quelle prise en charge du coût de {o} ?", phrases[2]), (f"Quel poste contacter pour un problème avec {o} ?", phrases[3])]
texte = "\n\n".join(f"{titre}\n" + " ".join(p) for titre, p in rubriques)


def taille_fixe(t, taille, chevauchement=0):
    return [t[i:i + taille] for i in range(0, len(t), taille - chevauchement)]


def par_phrases(t, nb):
    phrases = re.split(r"(?<=\.)\s+", t)
    return [" ".join(phrases[i:i + nb]) for i in range(0, len(phrases), nb)]


def par_rubrique(t):
    return t.split("\n\n")


def evaluer(chunks):
    v = TfidfVectorizer(sublinear_tf=True).fit(chunks)
    m = v.transform(chunks)
    scores = (m @ v.transform([q for q, _ in questions]).T).toarray()
    meilleurs = scores.argmax(axis=0)
    return np.mean([reponse in chunks[i] for i, (_, reponse) in zip(meilleurs, questions)])


strategies = {"taille fixe 150": taille_fixe(texte, 150), "taille fixe 150, chevauchement 50": taille_fixe(texte, 150, 50),
              "taille fixe 400": taille_fixe(texte, 400), "2 phrases": par_phrases(texte, 2), "1 phrase": par_phrases(texte, 1),
              "rubrique entière": par_rubrique(texte)}
for nom, chunks in strategies.items():
    print(f"{nom:<34} : {len(chunks):>4} chunks, {np.mean([len(c) for c in chunks]):>4.0f} car. en moyenne, réussite {evaluer(chunks):.0%}")
```

Les découpages **à taille fixe** coupent les phrases : avec 150 caractères, la phrase-réponse n'est entière dans le chunk retrouvé que pour 41 % des questions. Le **chevauchement** fait monter ce taux à 56 %, au prix de 50 % de chunks en plus. Les découpages qui **respectent les unités de sens** l'emportent : 89 % par paires de phrases, 100 % par phrase ou par rubrique. Ici les rubriques sont courtes : une rubrique entière forme un excellent chunk. Sur des sections longues, il faudrait la redécouper.

**Défi** : ajoutez le titre de la rubrique en tête de chaque chunk « 1 phrase » et mesurez l'effet.

## Démonstration 2 : la taille des chunks, un compromis

```python-run
import numpy as np

rng = np.random.default_rng(1)
tailles = [100, 200, 400, 800, 1600]
print("taille (jetons) | rappel@3 simulé | jetons envoyés au LLM | part utile du contexte")
for taille in tailles:
    # petits chunks : précis mais contexte souvent incomplet ; grands chunks : contexte complet mais dilué
    contexte_complet = 1 - np.exp(-taille / 250)
    dilution = np.exp(-taille / 2500)
    rappel = contexte_complet * (0.55 + 0.45 * dilution)
    utile = min(1.0, 120 / taille)
    print(f"{taille:>15} | {rappel:>15.0%} | {3 * taille:>21,} | {utile:>22.0%}")
```

Ce modèle simplifié résume ce qu'on observe en pratique : de **petits chunks** sont précis mais coupent souvent l'information nécessaire, de **grands chunks** la contiennent mais noient la réponse (l'embedding d'un long texte mélange plusieurs sujets) et coûtent cher en jetons. Dans cette simulation, le rappel culmine vers 800 jetons puis redescend ; en pratique, l'optimum se situe souvent entre 200 et 800 jetons, et se mesure sur vos documents.

## Démonstration 3 : l'ingestion incrémentale

```python-run
import hashlib

def empreinte(texte):
    return hashlib.sha256(texte.encode("utf-8")).hexdigest()[:16]


index_actuel = {"reglement.pdf": empreinte("v1 du règlement"), "charte-it.pdf": empreinte("charte 2025"),
                "note-mutuelle.pdf": empreinte("mutuelle 2025")}
sources = {"reglement.pdf": "v2 du règlement", "charte-it.pdf": "charte 2025", "guide-teletravail.pdf": "guide 2026"}

nouveaux = sorted(set(sources) - set(index_actuel))
supprimes = sorted(set(index_actuel) - set(sources))
modifies = sorted(d for d in set(sources) & set(index_actuel) if empreinte(sources[d]) != index_actuel[d])
inchanges = sorted(d for d in set(sources) & set(index_actuel) if empreinte(sources[d]) == index_actuel[d])
print("À ajouter            :", nouveaux)
print("À réindexer          :", modifies, "(supprimer les anciens chunks, puis ajouter)")
print("À retirer de l'index :", supprimes)
print("Inchangés            :", inchanges)
```

Comparer des **empreintes** évite de relire et de revectoriser tout le corpus. Les **suppressions** sont l'oubli classique : sans elles, l'assistant continue de citer une note de mutuelle qui n'existe plus. Une ingestion bien faite est aussi **journalisée** : date, documents traités, erreurs d'extraction.
