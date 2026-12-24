---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## Retrouver les bons passages

```python-run
from sklearn.feature_extraction.text import TfidfVectorizer

passages = [
    ("Règlement intérieur, art. 12", "Les congés payés sont posés au moins un mois à l'avance dans l'outil de gestion des temps."),
    ("Accord télétravail, art. 3", "Le télétravail est possible jusqu'à deux jours par semaine après la période d'essai."),
    ("Accord télétravail, art. 5", "L'entreprise verse une allocation de télétravail de 2,50 euros par jour télétravaillé."),
    ("Règlement intérieur, art. 20", "Les frais de déplacement sont remboursés sur présentation des justificatifs sous trente jours."),
    ("Note mutuelle 2026", "La mutuelle d'entreprise couvre le salarié et, sur option, ses ayants droit."),
]
MOTS_VIDES = ["de", "la", "le", "les", "l", "d", "est", "sont", "un", "une", "des", "du", "à", "en", "et", "par", "sur",
              "me", "quelle", "quel", "combien", "comment", "faire", "au", "ses", "sous", "dans"]
vectoriseur = TfidfVectorizer(stop_words=MOTS_VIDES).fit([texte for _, texte in passages])
matrice = vectoriseur.transform([texte for _, texte in passages])


def rechercher(question, k=2):
    scores = (matrice @ vectoriseur.transform([question]).T).toarray().ravel()
    meilleurs = scores.argsort()[::-1][:k]
    return [(passages[i][0], round(float(scores[i]), 2)) for i in meilleurs]


for q in ["Combien de jours de télétravail par semaine ?", "Comment me faire rembourser un déplacement ?", "Quelle est la politique de voiture de fonction ?"]:
    print(q, "→", rechercher(q))
```

La recherche classe les passages par similarité avec la question, une fois les **mots vides** (« de », « la », « est »…) écartés : sans eux, la question sur la voiture de fonction obtenait près de 0,3 avec l'accord télétravail, uniquement grâce à ces petits mots communs. Les deux premières questions trouvent le bon article en tête. La troisième n'a pas de réponse dans les documents : tous les scores sont **nuls**, et c'est ce signal qui permet de refuser de répondre plutôt que d'halluciner. En production, un modèle d'embeddings remplace TF-IDF et trouve aussi les passages formulés autrement (« trajet professionnel » pour « déplacement »).

## Construire le prompt augmenté

```python-run
CONSIGNES = ("Tu es l'assistant RH. Réponds uniquement à partir des extraits. Cite l'extrait utilisé entre crochets. "
             "Si les extraits ne suffisent pas, réponds : « Je ne trouve pas cette information dans les documents. »")


def construire_prompt(question, extraits):
    blocs = "\n".join(f"[{i}] ({source}) {texte}" for i, (source, texte) in enumerate(extraits, start=1))
    return f"{CONSIGNES}\n\n<extraits>\n{blocs}\n</extraits>\n\nQuestion : {question}"


extraits = [("Accord télétravail, art. 3", "Le télétravail est possible jusqu'à deux jours par semaine après la période d'essai."),
            ("Accord télétravail, art. 5", "L'entreprise verse une allocation de télétravail de 2,50 euros par jour télétravaillé.")]
prompt = construire_prompt("Combien de jours de télétravail par semaine ?", extraits)
print(prompt)
print(f"\n≈ {len(prompt) / 3.5:.0f} jetons d'entrée")
```

Les extraits sont **numérotés** pour que le modèle puisse citer, et accompagnés de leur **source** pour que l'utilisateur puisse vérifier. Le prompt entier se compte en jetons : avec $k = 5$ passages de 300 jetons, l'entrée dépasse 1 500 jetons par question.

## Vérifier les citations

```python-run
import re


def verifier_citations(reponse, nb_extraits):
    citees = {int(n) for n in re.findall(r"\[(\d+)\]", reponse)}
    invalides = sorted(n for n in citees if not 1 <= n <= nb_extraits)
    if not citees and "je ne trouve pas" not in reponse.lower():
        return "aucune citation : réponse à vérifier"
    if invalides:
        return f"citations inexistantes : {invalides}"
    return f"ok, extraits cités : {sorted(citees)}"


for r in ["Vous pouvez télétravailler deux jours par semaine [1].",
          "Vous pouvez télétravailler trois jours par semaine.",
          "Deux jours, avec une allocation de 2,50 € par jour [1][2].",
          "Deux jours par semaine [4].",
          "Je ne trouve pas cette information dans les documents."]:
    print(f"{verifier_citations(r, 2):<40} ← {r}")
```

Le post-traitement attrape les réponses **sans source** (la deuxième contient d'ailleurs une erreur) et les citations **inventées** ([4] alors qu'il n'y a que deux extraits). Il ne garantit pas que le contenu cité est fidèle : c'est le rôle de l'évaluation de fidélité (chapitre 6).

## Le code réel

```python
import anthropic
import chromadb

collection = chromadb.PersistentClient(path="index").get_collection("rh")
question = "Combien de jours de télétravail par semaine ?"
resultats = collection.query(query_texts=[question], n_results=4)
extraits = list(zip([m["source"] for m in resultats["metadatas"][0]], resultats["documents"][0]))

client = anthropic.Anthropic()
reponse = client.messages.create(model="claude-sonnet-5-5", max_tokens=400, temperature=0,
                                 messages=[{"role": "user", "content": construire_prompt(question, extraits)}])
print(reponse.content[0].text)
```
