---
title: Démonstrations pratiques
kind: demo
duration: 25
---

Trois services que les frameworks apportent, reproduits pour les mesurer : le cache, le streaming, et le risque d'un réglage par défaut qui change lors d'une mise à jour.

## Démonstration 1 : le cache des appels au modèle

```python-run
import hashlib
import numpy as np

rng = np.random.default_rng(3)
questions_frequentes = [f"question fréquente {i}" for i in range(40)]
flux = [questions_frequentes[min(int(rng.zipf(1.6)) - 1, 39)] if rng.random() < 0.7 else f"question rare {i}"
        for i in range(2000)]                                       # 70 % de questions fréquentes, très inégalement réparties


class ModeleAvecCache:
    def __init__(self, cout_appel=0.004):
        self.cache, self.appels, self.cout_appel = {}, 0, cout_appel

    def invoke(self, prompt):
        cle = hashlib.sha256(prompt.encode()).hexdigest()           # la clé : le prompt complet, réglages compris
        if cle not in self.cache:
            self.appels += 1
            self.cache[cle] = f"réponse à « {prompt} »"
        return self.cache[cle]


modele = ModeleAvecCache()
for q in flux:
    modele.invoke(q)
print(f"{len(flux)} requêtes, {modele.appels} appels réels au modèle ({1 - modele.appels / len(flux):.0%} servies par le cache)")
print(f"Coût : {modele.appels * modele.cout_appel:.2f} € au lieu de {len(flux) * modele.cout_appel:.2f} €")
```

Dans un assistant interne, beaucoup de questions reviennent à l'identique : ici, le cache sert 68 % des requêtes et divise le coût par trois. La clé doit inclure **tout** ce qui influence la réponse (prompt, modèle, température, passages) ; et le cache doit être **vidé** quand les documents changent, sinon il servira des réponses périmées. Les deux frameworks proposent des caches en mémoire, sur disque ou dans une base.

## Démonstration 2 : le streaming

```python-run
import numpy as np

rng = np.random.default_rng(1)
latence_premier_jeton = 0.6                                         # secondes avant le premier jeton (fictif)
debit = 30                                                          # jetons par seconde (fictif)
reponse = ("Vous pouvez télétravailler jusqu'à deux jours par semaine après la période d'essai, "
           "et vous recevez une allocation de 2,50 euros par jour télétravaillé, plafonnée à 40 euros par mois.").split()


def generer_en_flux():
    horloge = latence_premier_jeton
    for mot in reponse:
        horloge += 1.6 / debit                                      # environ 1,6 jeton par mot
        yield horloge, mot


affiche = []
for instant, mot in generer_en_flux():
    affiche.append(mot)
    if len(affiche) in (1, 10, len(reponse)):
        print(f"t = {instant:.2f} s : {len(affiche):>2} mots affichés sur {len(reponse)}")
print(f"Sans streaming, l'utilisateur attendrait {instant:.2f} s devant un écran vide, puis verrait tout d'un coup.")
```

Le streaming ne rend pas la génération plus rapide, mais l'utilisateur voit le début de la réponse après 0,65 s au lieu d'attendre 2,15 s : le temps **perçu** change complètement. Les chaînes LangChain l'offrent avec `stream`, les moteurs LlamaIndex avec `streaming=True`. Contrepartie : les contrôles sur la réponse complète (vérification des citations, filtres) se font à la fin, ou au fil de l'eau.

## Démonstration 3 : un réglage par défaut qui change

Une mise à jour de framework modifie parfois une valeur par défaut, par exemple la taille des chunks. Sans jeu d'évaluation, le changement passe inaperçu.

```python-run
import re
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

rng = np.random.default_rng(10)
sujets = ["badge", "parking", "mutuelle", "congés", "télétravail", "formation", "frais", "matériel", "astreinte", "prime",
          "retraite", "mobilité", "stage", "visite médicale", "salle", "courrier", "archives", "vélo", "covoiturage", "cantine"]
phrases, questions = [], []
for s in sujets:
    for attribut, valeur in [("délai", f"{int(rng.integers(2, 30))} jours"), ("contact", f"poste {int(rng.integers(1000, 9999))}"),
                             ("service", rng.choice(["paie", "achats", "accueil", "juridique"]))]:
        phrases.append(f"Pour {s}, le {attribut} est : {valeur}.")
        questions.append((f"Quel est le {attribut} pour {s} ?", valeur))
texte = " ".join(phrases)


def evaluer(taille, chevauchement):
    chunks = [texte[i:i + taille] for i in range(0, len(texte), taille - chevauchement)]
    v = TfidfVectorizer().fit(chunks)
    scores = (v.transform(chunks) @ v.transform([q for q, _ in questions]).T).toarray()
    return np.mean([valeur in chunks[i] for i, (_, valeur) in zip(scores.argmax(axis=0), questions)])


for version, taille, chevauchement in [("version 1.0 (défaut : 1 000 / 200)", 1000, 200), ("version 1.1 (défaut : 120 / 0)", 120, 0)]:
    print(f"{version:<36} → réussite {evaluer(taille, chevauchement):.0%}")
```

Le même code, les mêmes questions, une autre version de la bibliothèque : la réussite de la recherche passe de 100 % à 65 %, car les petits chunks coupent les phrases entre le sujet et la valeur. D'où trois réflexes : **épingler les versions** (`langchain-core==…`, `llama-index-core==…`), **passer explicitement** les réglages importants au lieu de compter sur les valeurs par défaut, et **relancer l'évaluation** avant chaque mise à jour.
