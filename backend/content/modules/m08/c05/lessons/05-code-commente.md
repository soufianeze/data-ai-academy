---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un moteur de recherche en **trois étages** sur une base de 100 fiches de support informatique : BM25, recherche « sémantique », fusion RRF, puis reranking des 20 meilleurs candidats. Les questions sont de deux sortes : des **codes d'erreur** exacts (« erreur E822 ») et des formulations **familières** (« j'ai égaré mon portable », alors que la fiche parle de « la perte d'ordinateur »).

```python-run
import math
import re
from collections import Counter
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

rng = np.random.default_rng(5)
SYNONYMES = {"voiture": "véhicule", "auto": "véhicule", "portable": "ordinateur", "pc": "ordinateur", "laptop": "ordinateur",
             "souci": "problème", "panne": "problème", "bug": "problème", "perdu": "perte", "égaré": "perte", "rembourser": "remboursement",
             "imprimer": "imprimante", "écran": "moniteur", "téléphone": "mobile", "smartphone": "mobile", "code": "mot de passe",
             "congés": "vacances", "absence": "vacances", "salaire": "paie", "rémunération": "paie", "badge": "carte d'accès"}
objets = ["véhicule", "ordinateur", "imprimante", "moniteur", "mobile", "carte d'accès", "mot de passe", "paie", "vacances", "messagerie",
          "casque", "clavier", "souris", "visioconférence", "wifi", "vpn", "logiciel comptable", "scanner", "tablette", "station d'accueil"]
passages, questions = [], []
for o in objets:
    for code in rng.choice(range(100, 999), 3, replace=False):
        passages.append(f"Erreur E{code} sur {o} : redémarrez puis contactez le support informatique.")
    passages.append(f"Pour signaler un problème de {o}, ouvrez un ticket dans le portail du support.")
    passages.append(f"La perte de {o} doit être déclarée sous 24 heures au service sécurité.")
inv = {}
for s, c in SYNONYMES.items(): inv.setdefault(c, []).append(s)
for i, p in enumerate(passages):
    o = next(o for o in objets if o in p)
    syn = inv.get(o, [o])
    if p.startswith("Erreur"):
        code = re.search(r"E\d+", p).group()
        questions.append((f"que faire pour l'erreur {code} ?", i))
    elif p.startswith("Pour signaler"):
        questions.append((f"j'ai une panne de {rng.choice(syn)}", i))
    else:
        questions.append((f"j'ai égaré mon {rng.choice(syn)}", i))

VIDES = {"de", "la", "le", "les", "l", "d", "un", "une", "des", "du", "à", "au", "sur", "pour", "que", "faire", "j", "ai", "mon", "ma",
         "puis", "et", "dans", "doit", "être", "sous", "ouvrez", "contactez"}


def mots(texte):
    return re.findall(r"\w+", texte.lower())


def normaliser(texte):                                                     # 1. le « sens » : synonymes ramenés à un concept
    texte = texte.lower()
    for synonyme, concept in SYNONYMES.items():
        texte = re.sub(rf"\b{synonyme}\b", concept, texte)
    return texte


class BM25:                                                                # 2. la recherche par mots-clés
    def __init__(self, documents, k1=1.5, b=0.75):
        self.docs = [Counter(mots(d)) for d in documents]
        self.longueurs = [sum(d.values()) for d in self.docs]
        self.moyenne = np.mean(self.longueurs)
        presence, n = Counter(t for d in self.docs for t in d), len(documents)
        self.idf = {t: math.log(1 + (n - c + 0.5) / (c + 0.5)) for t, c in presence.items()}
        self.k1, self.b = k1, b

    def scores(self, question):
        resultat = np.zeros(len(self.docs))
        for i, d in enumerate(self.docs):
            for t in mots(question):
                if t in d:
                    norme = self.k1 * (1 - self.b + self.b * self.longueurs[i] / self.moyenne)
                    resultat[i] += self.idf[t] * d[t] * (self.k1 + 1) / (d[t] + norme)
        return resultat


bm25 = BM25(passages)
vectoriseur = TfidfVectorizer(token_pattern=r"(?u)\b[^\W\d_]{2,}\b", stop_words=list(VIDES))   # 3. comme un embedding : insensible aux codes
matrice = vectoriseur.fit_transform([normaliser(p) for p in passages])


def semantique(question):
    return (matrice @ vectoriseur.transform([normaliser(question)]).T).toarray().ravel()


def rrf(listes, k=60):                                                     # 4. la fusion par les rangs
    scores = {}
    for liste in listes:
        for rang, doc in enumerate(liste, start=1):
            scores[doc] = scores.get(doc, 0) + 1 / (k + rang)
    return sorted(scores, key=scores.get, reverse=True)


def reranker(question, passage):                                           # 5. lecture conjointe de la question et du passage
    concepts = {m for m in mots(normaliser(question)) if m not in VIDES}
    contenu = set(mots(normaliser(passage)))
    codes = set(re.findall(r"e\d+", question.lower()))
    return len(concepts & contenu) / len(concepts) + 2 * len(codes & contenu) - 0.01 * len(contenu)


def evaluer(classements, indices):
    rangs = [c.index(questions[i][1]) + 1 if questions[i][1] in c else None for c, i in zip(classements, indices)]
    return (np.mean([r == 1 for r in rangs]), np.mean([r is not None and r <= 5 for r in rangs]),
            np.mean([1 / r if r else 0 for r in rangs]))


N_CANDIDATS = 20
etages = {"BM25": [], "sémantique": [], "hybride RRF": [], "hybride + reranker": []}
for question, _ in questions:
    lexical = np.argsort(-bm25.scores(question), kind="stable")[:N_CANDIDATS].tolist()
    sens = np.argsort(-semantique(question), kind="stable")[:N_CANDIDATS].tolist()
    hybride = rrf([lexical, sens])[:N_CANDIDATS]
    etages["BM25"].append(lexical)
    etages["sémantique"].append(sens)
    etages["hybride RRF"].append(hybride)
    etages["hybride + reranker"].append(sorted(hybride, key=lambda i: -reranker(question, passages[i])))   # 6. reclasser les candidats

types = {"codes": [i for i, (q, _) in enumerate(questions) if "erreur" in q],
         "formulations": [i for i, (q, _) in enumerate(questions) if "erreur" not in q]}
print(f"{'étage':<20} | rappel@1 | rappel@5 |  MRR  | MRR codes | MRR formulations")
for nom, classements in etages.items():
    r1, r5, mrr = evaluer(classements, range(len(questions)))
    mrr_types = [evaluer([classements[i] for i in idx], idx)[2] for idx in types.values()]
    print(f"{nom:<20} |   {r1:4.0%}   |   {r5:4.0%}   | {mrr:.3f} |   {mrr_types[0]:.3f}   |      {mrr_types[1]:.3f}")
```

**Ce qu'il faut remarquer**

- **BM25** excelle sur les codes d'erreur : « E822 » est un mot rare, donc très discriminant. Il échoue sur les formulations familières, qui ne partagent aucun mot important avec la bonne fiche.
- La recherche **sémantique** fait l'inverse : elle relie « égaré » à « perte » et « portable » à « ordinateur », mais ignore les codes (ici, par construction ; un vrai modèle d'embeddings les représente mal lui aussi) et ne distingue pas les trois fiches d'erreur d'un même équipement.
- La **fusion RRF** combine les deux sans aucun réglage de scores et dépasse chacune des deux méthodes.
- Le **reranker** relit les 20 candidats avec la question et remet la bonne fiche en tête presque à chaque fois. Il ne peut reclasser que ce que la recherche lui a transmis : d'où l'importance du rappel des étages précédents.
- Ce reranker est une fonction écrite à la main pour l'exemple ; un cross-encoder entraîné joue ce rôle sur n'importe quel corpus.
