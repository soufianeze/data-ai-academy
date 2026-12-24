---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## Exactitude : correspondance et F1 sur les mots

```python-run
import re
import unicodedata
from collections import Counter

VIDES = {"le", "la", "les", "l", "de", "d", "du", "des", "un", "une", "et", "à", "est", "en", "par", "vous", "pouvez"}


def normaliser(texte):
    texte = unicodedata.normalize("NFKC", texte.lower())
    return [m for m in re.findall(r"\w+", texte) if m not in VIDES]


def f1_mots(reponse, reference):
    r, ref = Counter(normaliser(reponse)), Counter(normaliser(reference))
    communs = sum((r & ref).values())
    if communs == 0:
        return 0.0
    precision, rappel = communs / sum(r.values()), communs / sum(ref.values())
    return round(2 * precision * rappel / (precision + rappel), 2)


reference = "Deux jours par semaine, après la période d'essai."
for reponse in ["Deux jours par semaine, après la période d'essai.",
                "Vous pouvez télétravailler deux jours par semaine une fois la période d'essai terminée.",
                "Trois jours par semaine.",
                "Le télétravail est possible 2 jours par semaine."]:
    print(f"F1 = {f1_mots(reponse, reference):.2f} | exacte : {normaliser(reponse) == normaliser(reference)!s:<5} | {reponse}")
```

La correspondance **exacte** ne reconnaît que la recopie de la référence. Le **F1 sur les mots** est plus souple, mais il a deux défauts visibles ici : « Trois jours par semaine », qui est **faux**, obtient un score non nul grâce aux mots communs, et « 2 jours », qui est **juste**, est pénalisé parce que « 2 » n'est pas « deux ». Résultat : la réponse fausse (0,44) obtient un meilleur score que la réponse juste (0,36). Le F1 convient pour suivre des réponses courtes et factuelles d'une version à l'autre ; pour juger l'exactitude, il faut un juge.

## Fidélité : chaque affirmation est-elle appuyée ?

```python-run
import re

contexte = ("Le télétravail est possible jusqu'à deux jours par semaine après la période d'essai. "
            "Une allocation de 2,50 euros est versée par jour télétravaillé, dans la limite de 40 euros par mois.")
reponse = ("Vous pouvez télétravailler deux jours par semaine après la période d'essai. "
           "Une allocation de 2,50 euros par jour vous est versée. "
           "Le matériel informatique est fourni par l'entreprise.")


def affirmations(texte):
    return [p.strip() for p in re.split(r"(?<=\.)\s+", texte) if p.strip()]


def appuyee(affirmation, contexte, seuil=0.6):
    mots = {m for m in re.findall(r"\w+", affirmation.lower()) if len(m) > 2}
    presents = {m for m in mots if m in contexte.lower()}
    return len(presents) / len(mots) >= seuil, round(len(presents) / len(mots), 2)


resultats = [(a, *appuyee(a, contexte)) for a in affirmations(reponse)]
for a, ok, part in resultats:
    print(f"{'appuyée    ' if ok else 'NON appuyée'} ({part:.2f}) | {a}")
print(f"Fidélité = {sum(ok for _, ok, _ in resultats)}/{len(resultats)}")
```

La **fidélité** découpe la réponse en affirmations et vérifie que chacune est appuyée par les passages fournis. La troisième affirmation (le matériel fourni) est peut-être vraie, mais **rien dans les passages ne la soutient** : le modèle l'a tirée de ses connaissances ou inventée. Ici, la vérification se fait par recouvrement de mots ; en pratique, un juge LLM vérifie chaque affirmation (c'est ce que fait RAGAS).

## Un juge LLM et sa validation

```python-run
import numpy as np

humain = np.array([1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1])     # annotations d'experts (1 = correcte)
juge   = np.array([1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1])     # verdicts du juge LLM


def kappa(a, b):
    accord = np.mean(a == b)
    hasard = np.mean(a) * np.mean(b) + (1 - np.mean(a)) * (1 - np.mean(b))
    return (accord - hasard) / (1 - hasard)


print(f"Accord brut : {np.mean(humain == juge):.0%}")
print(f"Kappa de Cohen : {kappa(humain, juge):.2f}")
print(f"Réponses jugées correctes : humains {humain.mean():.0%}, juge {juge.mean():.0%}")
print("Désaccords :", [i for i in range(len(humain)) if humain[i] != juge[i]], "→ le juge accepte des réponses que les experts refusent")
```

90 % d'accord semble excellent, mais quand 70 % des réponses sont correctes, deux annotateurs qui répondraient au hasard selon ces proportions seraient déjà d'accord souvent. Le **kappa** corrige cet effet : 0,74 indique un accord substantiel. Les désaccords vont tous dans le même sens : le juge est **trop indulgent**, ce qui surestime la qualité de 10 points. On corrige la grille du juge, ou on en tient compte en comparant les versions entre elles.

## Le code réel

```python
import json
import anthropic

client = anthropic.Anthropic()
GRILLE = """Tu évalues la réponse d'un assistant RH.
Question : {question}
Réponse de référence : {reference}
Réponse à évaluer : {reponse}
La réponse est-elle correcte sur tous les faits importants (chiffres, conditions, délais) ?
Réponds uniquement en JSON : {{"correct": true ou false, "justification": "une phrase"}}"""


def juger(question, reference, reponse):
    message = client.messages.create(model="claude-sonnet-5-5", max_tokens=200, temperature=0,
                                     messages=[{"role": "user", "content": GRILLE.format(question=question, reference=reference, reponse=reponse)}])
    return json.loads(message.content[0].text)
```

```python
from datasets import Dataset
from ragas import evaluate
from ragas.metrics import answer_relevancy, context_recall, faithfulness

donnees = Dataset.from_dict({"question": questions, "answer": reponses, "contexts": contextes, "ground_truth": references})
print(evaluate(donnees, metrics=[faithfulness, answer_relevancy, context_recall]))
```
