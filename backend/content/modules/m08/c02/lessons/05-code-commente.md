---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un système RAG complet, en deux classes : un **index** (découpage, vectorisation, recherche) et un **assistant** (seuil de pertinence, prompt, génération, citations). La génération est extractive : elle renvoie la phrase des passages qui répond le mieux, avec sa source. Remplacer `generer` par un appel de LLM suffit à passer en production.

```python-run
import re
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

DOCUMENTS = {
    "Guide des congés": "Les congés payés sont acquis à raison de 2,5 jours ouvrables par mois de travail. "
                        "Ils sont posés au moins un mois à l'avance dans l'outil de gestion des temps. "
                        "Le report des congés non pris est limité à cinq jours, à utiliser avant le 31 mars.",
    "Accord télétravail": "Le télétravail est ouvert après la période d'essai, jusqu'à deux jours par semaine. "
                          "Une allocation de 2,50 euros est versée par jour télétravaillé, dans la limite de 40 euros par mois. "
                          "Le salarié télétravaille depuis son domicile déclaré, en France.",
    "Note frais professionnels": "Les frais de déplacement sont remboursés sur justificatifs transmis sous trente jours. "
                                 "Le train est privilégié pour les trajets de moins de quatre heures. "
                                 "Les repas d'affaires sont plafonnés à 35 euros par personne.",
}
MOTS_VIDES = ["de", "la", "le", "les", "l", "d", "est", "sont", "un", "une", "des", "du", "à", "en", "et", "par", "sur",
              "au", "ils", "je", "combien", "quel", "quelle", "comment", "puis", "on", "pour", "il", "y"]


class Index:
    def __init__(self, documents, phrases_par_passage=1):
        self.passages = []
        for source, texte in documents.items():                       # 1. découpage en passages
            phrases = re.split(r"(?<=\.)\s+", texte)
            for i in range(0, len(phrases), phrases_par_passage):
                self.passages.append({"source": source, "texte": " ".join(phrases[i:i + phrases_par_passage])})
        self.vectoriseur = TfidfVectorizer(stop_words=MOTS_VIDES, ngram_range=(1, 2), sublinear_tf=True)
        self.matrice = self.vectoriseur.fit_transform([p["texte"] for p in self.passages])   # 2. vectorisation

    def rechercher(self, question, k=3):                              # 3. les k passages les plus proches
        scores = (self.matrice @ self.vectoriseur.transform([question]).T).toarray().ravel()
        ordre = np.argsort(-scores)[:k]
        return [dict(self.passages[i], score=float(scores[i])) for i in ordre]


class Assistant:
    REFUS = "Je ne trouve pas cette information dans les documents."

    def __init__(self, index, seuil=0.15, k=3):
        self.index, self.seuil, self.k = index, seuil, k

    def construire_prompt(self, question, extraits):                 # 4. le prompt augmenté (envoyé au LLM en production)
        blocs = "\n".join(f"[{i}] ({e['source']}) {e['texte']}" for i, e in enumerate(extraits, start=1))
        return f"Réponds uniquement à partir des extraits, cite-les.\n<extraits>\n{blocs}\n</extraits>\nQuestion : {question}"

    def generer(self, question, extraits):                           # 5. génération extractive, à remplacer par un LLM
        return f"{extraits[0]['texte']} [1]"

    def repondre(self, question):
        extraits = [e for e in self.index.rechercher(question, self.k) if e["score"] >= self.seuil]   # 6. seuil de pertinence
        if not extraits:
            return {"reponse": self.REFUS, "sources": []}
        prompt = self.construire_prompt(question, extraits)
        return {"reponse": self.generer(question, extraits), "sources": [e["source"] for e in extraits[:1]],
                "jetons_prompt": round(len(prompt) / 3.5)}


assistant = Assistant(Index(DOCUMENTS))
print(f"{len(assistant.index.passages)} passages indexés\n")
for q in ["Combien de jours de télétravail par semaine ?", "Quel est le plafond d'un repas d'affaires ?",
          "Jusqu'à quand puis-je reporter mes congés ?", "Quelle est la prime d'ancienneté ?"]:
    r = assistant.repondre(q)
    print(f"Q : {q}\nR : {r['reponse']}\n   sources : {r['sources']}  {('prompt ≈ ' + str(r['jetons_prompt']) + ' jetons') if r['sources'] else ''}\n")
```

**Ce qu'il faut remarquer**

- Les **deux phases** sont séparées : `Index` se construit une fois (indexation), `Assistant.repondre` s'exécute à chaque question (interrogation).
- Le **découpage** se fait ici à la phrase : un passage court est précis, mais il perd parfois le contexte (« Ils sont posés… » ne dit pas de quoi il s'agit). Le chapitre 4 compare les stratégies.
- Les **bigrammes** (`ngram_range=(1, 2)`) aident à retrouver « repas d'affaires » ou « jours télétravail » ; un modèle d'embeddings ferait mieux encore sur les reformulations.
- La troisième question échoue, et c'est instructif : la recherche lexicale ne relie pas « reporter » à « report », et c'est le mot « jusqu' » (de « jusqu'à deux jours ») qui fait remonter l'accord télétravail. La réponse est fausse **mais sourcée** : l'utilisateur voit tout de suite qu'elle parle de télétravail. Selon le tableau des défaillances, l'étape en cause est la **recherche** : des embeddings, une racinisation des mots ou une recherche hybride (chapitre 5) corrigent ce cas, pas le prompt.
- Le **seuil de pertinence** décide du refus : la question sur la prime d'ancienneté, absente des documents, reçoit la réponse de secours au lieu d'une invention.
- La **source** accompagne chaque réponse : l'utilisateur peut vérifier, et c'est la première défense contre les hallucinations.
- Seule `generer` change en production : le prompt construit par `construire_prompt` est envoyé au LLM, et `verifier_citations` (vu dans les explications) contrôle sa réponse.
