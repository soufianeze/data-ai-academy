---
title: Explications et exemples concrets
kind: explications
duration: 25
---

## Exemple 1 : un budget de latence

L'équipe produit exige que 95 % des réponses de l'assistant commencent à s'afficher en moins de 2 secondes. On décompose le chemin jusqu'au **premier jeton** affiché.

```python-run
budget_ms = 2000
etapes = {                                      # latences médianes fictives, en millisecondes
    "réseau et authentification": 60,
    "embedding de la question": 40,
    "recherche vectorielle": 30,
    "reranking de 20 passages": 180,
    "construction du prompt": 5,
    "LLM : premier jeton (4 000 jetons en entrée)": 900,
}
total = sum(etapes.values())
for nom, ms in etapes.items():
    print(f"{nom:<46} {ms:>5} ms  {'█' * (ms // 30)}")
print(f"{'total jusqu’au premier jeton':<46} {total:>5} ms  (budget {budget_ms} ms, marge {budget_ms - total} ms)")
```

Le LLM et le reranker dominent. La marge de 785 ms en médiane paraît confortable, mais le budget porte sur le **95ᵉ percentile** : les latences des API ont une longue traîne, et une médiane de 900 ms peut devenir 2 s au 95ᵉ percentile. Les leviers : réduire les jetons en entrée (moins de passages), un reranker plus léger, un modèle plus rapide.

## Exemple 2 : le coût d'une requête

```python-run
prix_entree, prix_sortie = 3.0, 15.0           # euros par million de jetons (fictifs)
jetons_systeme, jetons_passages, jetons_question, jetons_reponse = 600, 3000, 40, 350
requetes_par_jour = 8000

entree = jetons_systeme + jetons_passages + jetons_question
cout = (entree * prix_entree + jetons_reponse * prix_sortie) / 1e6
print(f"Jetons en entrée : {entree}, en sortie : {jetons_reponse}")
print(f"Coût par requête : {cout * 100:.2f} centimes ; par mois : {cout * requetes_par_jour * 30:,.0f} €".replace(",", " "))
part_passages = jetons_passages * prix_entree / 1e6 / cout
print(f"Part du coût due aux passages : {part_passages:.0%}")
```

Les passages du RAG pèsent plus de la moitié du coût. Passer de 6 à 3 passages, si l'évaluation montre que la qualité tient, est souvent le premier gisement d'économies, avant même de changer de modèle.

## Exemple 3 : un ADR

```text
ADR-004 : Modèle de génération de l'assistant RH            2026-11-03 — Accepté

Contexte
  L'assistant doit répondre en français à 8 000 questions/jour, avec des données
  RH internes (non personnelles). Exigences : premier jeton < 2 s au p95, coût < 2 000 €/mois.

Options
  1. Grand modèle via API : meilleure exactitude (82 % sur le jeu d'évaluation), 1 900 €/mois.
  2. Petit modèle via API : 74 %, 300 €/mois, plus rapide.
  3. Modèle ouvert auto-hébergé : 71 %, 1 400 €/mois de GPU, données internes.

Décision
  Option 2 par défaut, routage vers l'option 1 pour les questions classées complexes (≈ 15 %).

Conséquences
  + Coût estimé 585 €/mois (300 + 15 % de 1 900) ; exactitude estimée entre 75 et 79 %
    selon la qualité du routage, à mesurer sur le jeu d'évaluation.
  − Un classifieur de complexité à maintenir et à évaluer.
  − Dépendance à un fournisseur : solution de repli à définir (ADR-005).
```

Un ADR est court, daté et chiffré. Il explique **pourquoi** l'architecture est ce qu'elle est : la personne qui reprendra le projet dans un an saura quelles options ont été écartées, et à quelles conditions il faudrait revoir la décision.
