---
title: Code source commenté ligne par ligne
kind: code
duration: 35
---

Une mini-bibliothèque qui reproduit les abstractions des deux frameworks : des `Document`, un découpeur, un magasin vectoriel, un retriever, un gabarit de prompt, un « modèle » et un parseur, composés avec `|` et **tracés** étape par étape (style LangChain), puis la même chose derrière une façade `Index` / `QueryEngine` (style LlamaIndex). Le « modèle » est extractif : il renvoie la phrase du contexte la plus proche de la question, avec sa source.

```python-run
import re
import time
from dataclasses import dataclass, field
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

TRACE = []                                                                  # 1. le journal de traçage


@dataclass
class Document:                                                             # 2. du texte et des métadonnées
    page_content: str
    metadata: dict = field(default_factory=dict)


class Runnable:
    nom = "étape"

    def invoke(self, x):
        debut = time.perf_counter()
        sortie = self._executer(x)
        TRACE.append((self.nom, type(x).__name__, type(sortie).__name__, round((time.perf_counter() - debut) * 1000, 2)))
        return sortie

    def __or__(self, suivant):
        return Sequence(self, comme_runnable(suivant))

    def __ror__(self, precedent):
        return Sequence(comme_runnable(precedent), self)


class Sequence(Runnable):
    def __init__(self, a, b):
        self.a, self.b, self.nom = a, b, f"{a.nom} | {b.nom}"

    def invoke(self, x):                                                    # une séquence ne se trace pas elle-même
        return self.b.invoke(self.a.invoke(x))


class Parallele(Runnable):
    nom = "parallèle"

    def __init__(self, branches):
        self.branches = {k: comme_runnable(v) for k, v in branches.items()}

    def _executer(self, x):
        return {k: r.invoke(x) for k, r in self.branches.items()}


class Fonction(Runnable):
    def __init__(self, f, nom):
        self.f, self.nom = f, nom

    def _executer(self, x):
        return self.f(x)


def comme_runnable(objet):
    if isinstance(objet, Runnable):
        return objet
    if isinstance(objet, dict):
        return Parallele(objet)
    return Fonction(objet, getattr(objet, "__name__", "fonction"))


def decouper(documents, taille=120):                                       # 3. le découpeur : phrases regroupées
    chunks = []
    for d in documents:
        courant = ""
        for phrase in re.split(r"(?<=\.)\s+", d.page_content):
            if courant and len(courant) + len(phrase) > taille:
                chunks.append(Document(courant, dict(d.metadata)))
                courant = ""
            courant = f"{courant} {phrase}".strip()
        if courant:
            chunks.append(Document(courant, dict(d.metadata)))
    return chunks


class MagasinVectoriel:                                                     # 4. le magasin vectoriel et son retriever
    def __init__(self, documents):
        self.documents = documents
        vides = ["le", "la", "les", "l", "d", "de", "du", "des", "un", "une", "est", "il", "à", "par", "sur", "quel", "combien"]
        self.vectoriseur = TfidfVectorizer(sublinear_tf=True, stop_words=vides).fit([d.page_content for d in documents])
        self.matrice = self.vectoriseur.transform([d.page_content for d in documents])

    def chercher(self, question, k):
        scores = (self.matrice @ self.vectoriseur.transform([question]).T).toarray().ravel()
        return [self.documents[i] for i in np.argsort(-scores, kind="stable")[:k]]

    def as_retriever(self, k=2):
        return Fonction(lambda q: self.chercher(q, k), "retriever")


class Gabarit(Runnable):                                                    # 5. le gabarit de prompt
    nom = "prompt"

    def __init__(self, modele):
        self.modele = modele

    def _executer(self, variables):
        return self.modele.format(**variables)


class ModeleExtractif(Runnable):                                            # 6. le « LLM » : la phrase la plus proche de la question
    nom = "modèle"

    def _executer(self, prompt):
        contexte, question = prompt.split("Question :")
        phrases = [(source, phrase) for source, texte in re.findall(r"\[(.*?)\] ([^\[]+)", contexte)
                   for phrase in re.split(r"(?<=\.)\s+", texte.strip()) if phrase]
        mots = {m[:5] for m in re.findall(r"\w{4,}", question.lower())}          # racines de 5 lettres
        source, phrase = max(phrases, key=lambda p: len(mots & {m[:5] for m in re.findall(r"\w{4,}", p[1].lower())}))
        return f"{phrase} (source : {source})"


DOCUMENTS = [
    Document("Le télétravail est possible jusqu'à deux jours par semaine. Il est ouvert après la période d'essai. "
             "Une allocation de 2,50 euros est versée par jour télétravaillé.", {"source": "accord-teletravail.pdf", "page": 2}),
    Document("Les frais de déplacement sont remboursés sur justificatifs sous trente jours. "
             "Les nuits d'hôtel sont plafonnées à 120 euros à Paris.", {"source": "note-frais.pdf", "page": 1}),
]
retriever = MagasinVectoriel(decouper(DOCUMENTS)).as_retriever(k=2)
formater = Fonction(lambda docs: " ".join(f"[{d.metadata['source']} p.{d.metadata['page']}] {d.page_content}" for d in docs), "formater")
chaine = ({"contexte": retriever | formater, "question": lambda q: q}          # 7. la chaîne, comme en LCEL
          | Gabarit("Réponds à partir des extraits : {contexte}\nQuestion : {question}") | ModeleExtractif()
          | (lambda texte: texte.strip()))

print(chaine.invoke("Quel est le plafond d'une nuit d'hôtel ?"))
print("\nTrace :")
for nom, entree, sortie, ms in TRACE:
    print(f"  {nom:<10} {entree:>5} → {sortie:<5}")


class QueryEngine:                                                          # 8. la façade « LlamaIndex »
    def __init__(self, magasin, k):
        self.chaine = ({"contexte": magasin.as_retriever(k) | formater, "question": lambda q: q}
                       | Gabarit("Extraits : {contexte}\nQuestion : {question}") | ModeleExtractif())
        self.magasin, self.k = magasin, k

    def query(self, question):
        return {"reponse": self.chaine.invoke(question),
                "source_nodes": [d.metadata for d in self.magasin.chercher(question, self.k)]}


class Index:
    @classmethod
    def from_documents(cls, documents):
        index = cls()
        index.magasin = MagasinVectoriel(decouper(documents))
        return index

    def as_query_engine(self, similarity_top_k=2):
        return QueryEngine(self.magasin, similarity_top_k)


moteur = Index.from_documents(DOCUMENTS).as_query_engine(similarity_top_k=2)
resultat = moteur.query("Combien de jours de télétravail par semaine ?")
print("\n", resultat["reponse"], "\n", resultat["source_nodes"])
```

**Ce qu'il faut remarquer**

- La chaîne s'écrit **exactement** comme en LCEL : un dictionnaire parallèle, un gabarit, un modèle, un parseur, reliés par `|`. Chaque brique ne connaît que son entrée et sa sortie.
- Le **traçage** est fait une seule fois, dans `Runnable.invoke` : toutes les étapes sont journalisées sans que chacune s'en occupe. C'est ce que font les *callbacks* de LangChain et les outils comme LangSmith ; on y lit l'ordre d'exécution et le type des données à chaque étape (une liste de `Document`, une chaîne, un dictionnaire).
- Les **métadonnées** suivent les chunks depuis le document d'origine : la réponse peut citer le fichier et la page.
- La façade `Index.from_documents(...).as_query_engine(...).query(...)` cache la même chaîne derrière une interface orientée **données** : c'est la philosophie de LlamaIndex. On écrit moins de code, mais on voit moins ce qui se passe.
- Remplacer `ModeleExtractif` par un vrai modèle de chat, ou `MagasinVectoriel` par ChromaDB, ne change rien au reste de la chaîne : c'est tout l'intérêt des interfaces communes.
