---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations : l'effet du nombre de passages $k$ sur le rappel et le coût, l'ordre des passages dans le prompt, et le dimensionnement d'un RAG d'entreprise.

## Démonstration 1 : combien de passages fournir ?

On simule 500 questions dont on connaît le passage qui contient la réponse, et un moteur de recherche imparfait : le bon passage est classé en tête souvent, mais pas toujours.

```python-run
import numpy as np

rng = np.random.default_rng(8)
n = 500
rang_du_bon = np.minimum(rng.geometric(0.55, n), 50)          # rang du bon passage dans les résultats (1 = en tête)
rang_du_bon[rng.random(n) < 0.08] = 99                         # 8 % des réponses ne sont jamais trouvées
jetons_passage, prix = 350, 3.0                                # jetons par passage, euros par million de jetons d'entrée

print(" k | rappel@k | jetons d'entrée | coût pour 100 000 questions")
for k in [1, 2, 3, 5, 8, 10, 20]:
    rappel = (rang_du_bon <= k).mean()
    jetons = 300 + k * jetons_passage
    print(f"{k:>2} |   {rappel:4.0%}   |     {jetons:>6,}      | {jetons * 100_000 * prix / 1e6:>8,.0f} €")
```

Le **rappel@k** (la part des questions dont le bon passage figure parmi les $k$ fournis) monte vite puis plafonne : au-delà de 5 passages, on paie beaucoup plus de jetons pour très peu de questions en plus. Il plafonne sous 100 % : 8 % des réponses ne sont jamais trouvées, et aucun $k$ ne les rattrape. Il faut alors améliorer le **découpage** ou la **recherche**.

**Défi** : quelle valeur de $k$ choisiriez-vous si chaque question sans le bon passage coûte 0,02 € de reprise par un conseiller ?

## Démonstration 2 : l'ordre des passages compte

Les modèles exploitent mieux les informations placées au **début** ou à la **fin** du contexte qu'au milieu (phénomène observé sur les longs contextes). On simule ce comportement pour comparer deux façons d'ordonner les passages.

```python-run
import numpy as np

rng = np.random.default_rng(5)
k = 10
# probabilité que le modèle utilise une information selon sa position dans le contexte (courbe en U)
positions = np.arange(k)
p_utilise = 0.95 - 0.35 * np.sin(np.pi * positions / (k - 1))
print("Probabilité d'utilisation par position :", np.round(p_utilise, 2).tolist())

rang = np.minimum(rng.geometric(0.45, 2000), k) - 1            # rang du bon passage, de 0 à k-1
ordre_direct = rang                                             # le plus pertinent en premier
ordre_alterne = np.where(rang % 2 == 0, rang // 2, k - 1 - rang // 2)   # les meilleurs aux deux extrémités
for nom, position in [("ordre de pertinence", ordre_direct), ("meilleurs aux extrémités", ordre_alterne)]:
    print(f"{nom:<26} : réponse juste {np.mean(rng.random(2000) < p_utilise[position]):.1%}")
```

Placer les passages les plus pertinents **aux extrémités** du contexte, plutôt que dans l'ordre décroissant, fait passer ici les réponses justes de 84 % à 90 % avec $k = 10$. L'effet dépend du modèle : comme toujours, il se mesure sur votre jeu d'évaluation avant d'être adopté. Avec peu de passages, il disparaît.

## Démonstration 3 : dimensionner un RAG d'entreprise

```python-run
documents = 40_000                  # documents internes
pages_par_document = 6
jetons_par_page = 550
taille_chunk, chevauchement = 400, 50
dimension = 1024                    # dimension des embeddings

jetons_corpus = documents * pages_par_document * jetons_par_page
chunks = jetons_corpus // (taille_chunk - chevauchement)
stockage_vecteurs = chunks * dimension * 4 / 1e9
print(f"Corpus : {jetons_corpus / 1e6:,.0f} M de jetons → {chunks:,} chunks")
print(f"Vecteurs : {stockage_vecteurs:.2f} Go en float32 ; {stockage_vecteurs / 4:.2f} Go en int8")
print(f"Indexation : {jetons_corpus / 1e6 * 0.10:,.0f} € (embeddings à 0,10 € / M de jetons)")

questions_par_mois, k = 60_000, 5
entree = 400 + k * taille_chunk
cout_mois = questions_par_mois * (entree * 3.0 + 300 * 15.0) / 1e6
print(f"Par question : {entree:,} jetons d'entrée, 300 en sortie → {cout_mois:,.0f} € par mois pour {questions_par_mois:,} questions")
```

Les vecteurs d'un corpus de 40 000 documents (377 000 chunks) tiennent en 1,5 Go, quatre fois moins en int8 : une base vectorielle sur un seul serveur suffit. L'indexation coûte peu ; c'est la **génération** qui domine le budget, et $k$ × taille des passages en est le levier principal. Changer de modèle d'embeddings impose de **tout réindexer** : un coût et une opération à prévoir.

**Défi** : de combien baisse le coût mensuel si l'on passe à $k = 3$ avec des chunks de 300 jetons ? Quel risque prend-on ?
