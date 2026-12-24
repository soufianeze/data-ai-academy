---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. Pourquoi évaluer

Sans mesure, chaque changement (taille des chunks, modèle d'embeddings, prompt, reranker) est un pari. Un **jeu d'évaluation** et quelques métriques transforment ces paris en décisions : on compare des versions, on détecte les régressions, on sait où agir.

## 2. Le jeu d'évaluation

Chaque exemple contient :

| Champ | Exemple |
|---|---|
| Question | « Combien de jours de télétravail par semaine ? » |
| Réponse de référence | « Deux jours par semaine, après la période d'essai. » |
| Passages attendus | `accord-teletravail#3` |
| Catégorie | télétravail, frais, congés… |
| Type | factuelle, procédure, comparaison, hors périmètre, piège |

Bonnes pratiques :

- Partir de **vraies questions** d'utilisateurs (journaux, support), complétées par des experts du domaine.
- Couvrir toutes les catégories, des questions **difficiles** (plusieurs passages, négations, chiffres) et des questions **hors périmètre** (la bonne réponse est un refus).
- Viser **au moins 100 questions** ; à 20 questions, une différence de 5 points n'est que du bruit.
- **Versionner** le jeu et ne pas régler le système sur les questions qui servent à le juger (garder un jeu de test à part).
- Générer des questions avec un LLM à partir des documents est possible pour démarrer, mais elles ressemblent trop aux passages : à relire et à compléter.

## 3. Mesurer la recherche

Avec les passages attendus : **rappel@k** (le bon passage est-il parmi les k fournis au LLM ?), **MRR**, **nDCG**. C'est la première chose à mesurer : si la recherche échoue, la génération ne peut pas réussir.

## 4. Mesurer la génération

| Dimension | Question posée | Mesures possibles |
|---|---|---|
| **Exactitude** | La réponse est-elle correcte ? | Correspondance avec la référence, F1 sur les mots, juge LLM |
| **Fidélité** (*faithfulness*) | Chaque affirmation est-elle appuyée par les passages fournis ? | Découpage en affirmations, vérification par un juge |
| **Pertinence** | La réponse répond-elle à la question posée ? | Juge LLM |
| **Refus** | Refuse-t-elle à bon escient ? | Taux de refus corrects et à tort |
| **Citations** | Les sources citées existent-elles et contiennent-elles l'information ? | Contrôle par programme et par juge |

Une réponse peut être **exacte mais infidèle** (le modèle a utilisé ses connaissances, pas les passages : dangereux si elles sont périmées) ou **fidèle mais inexacte** (les passages étaient faux ou obsolètes : c'est un problème de documents).

## 5. Le LLM comme juge

Comparer des réponses rédigées librement est difficile par programme. On demande alors à un LLM de juger, avec une **grille précise** :

```text
Tu évalues la réponse d'un assistant.
Question : {question}
Réponse de référence : {reference}
Réponse à évaluer : {reponse}
La réponse à évaluer est-elle correcte, c'est-à-dire compatible avec la référence sur tous les faits importants ?
Réponds en JSON : {"correct": true ou false, "justification": "..."}
```

Précautions : un juge a ses **biais** (préférence pour les réponses longues, pour sa propre famille de modèles, pour la première réponse présentée dans une comparaison). On le **valide** donc sur un échantillon annoté par des humains, en mesurant l'accord avec le **kappa de Cohen**, qui corrige l'accord dû au hasard ($\kappa > 0{,}6$ : accord substantiel). On fixe la température à 0, on demande une sortie structurée et une justification.

## 6. Diagnostiquer

En croisant recherche et génération, chaque échec se range dans une case :

| | Réponse correcte | Réponse incorrecte |
|---|---|---|
| **Bon passage trouvé** | Succès | Échec de **génération** : prompt, modèle, ordre des passages |
| **Bon passage absent** | Connaissance du modèle, ou chance : à surveiller | Échec de **recherche** : découpage, embeddings, k, reranker |

## 7. Outils

RAGAS, DeepEval, TruLens, les outils d'évaluation des plateformes de LLM… proposent ces métriques clés en main. Ils reposent sur des juges LLM : leurs scores se valident comme ceux d'un juge maison, et se comparent **entre versions** plutôt que dans l'absolu.

## À retenir

- Un jeu d'évaluation versionné, d'au moins 100 questions, avec hors périmètre et cas difficiles.
- Mesurer la recherche d'abord, puis exactitude, fidélité, pertinence et refus.
- Un juge LLM se valide contre des annotations humaines (kappa).
- Chaque échec se range : recherche ou génération.
