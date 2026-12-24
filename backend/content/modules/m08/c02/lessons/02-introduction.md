---
title: Introduction théorique
kind: theorie
duration: 60
---

## 1. Le problème

Un LLM ne connaît ni vos documents internes, ni les informations postérieures à son entraînement, et il hallucine quand il ne sait pas. Le **RAG** (*Retrieval-Augmented Generation*, génération augmentée par la recherche) répond à ces trois problèmes : avant de générer, on **cherche** les passages pertinents dans vos documents et on les **fournit** au modèle, avec la consigne de répondre à partir d'eux et de les citer.

## 2. Les deux phases

**Phase 1 : l'indexation** (hors ligne, à chaque mise à jour des documents)

1. **Charger** les documents : PDF, pages web, bases de connaissances, tickets (chapitre 4).
2. **Découper** en passages (*chunks*) de quelques centaines de jetons, avec leurs métadonnées : source, page, date, droits d'accès.
3. **Vectoriser** chaque passage avec un modèle d'embeddings (chapitre 3 du module 7).
4. **Indexer** les vecteurs dans une base vectorielle (chapitre 3), avec les métadonnées.

**Phase 2 : l'interrogation** (en ligne, à chaque question)

1. **Vectoriser** la question avec le même modèle.
2. **Rechercher** les $k$ passages les plus proches, éventuellement filtrés par métadonnées, et les **reclasser** (chapitre 5).
3. **Construire le prompt** : consignes + passages numérotés + question.
4. **Générer** la réponse avec le LLM.
5. **Post-traiter** : vérifier les citations, afficher les sources, journaliser.

```text
documents ─► découpage ─► embeddings ─► base vectorielle
                                               │
question ─► embedding ─► recherche top-k ─► reclassement ─► prompt augmenté ─► LLM ─► réponse + sources
```

## 3. Le prompt augmenté

```text
Tu es l'assistant RH de l'entreprise. Réponds uniquement à partir des extraits ci-dessous.
Cite l'extrait utilisé entre crochets, par exemple [2].
Si les extraits ne permettent pas de répondre, réponds : « Je ne trouve pas cette information dans les documents. »

<extraits>
[1] (Règlement intérieur, article 12) Les congés payés sont posés au moins un mois à l'avance...
[2] (Accord télétravail, article 3) Le télétravail est possible jusqu'à deux jours par semaine...
</extraits>

Question : Combien de jours de télétravail par semaine ?
```

Trois éléments sont essentiels : la **restriction** aux extraits, la **citation** obligatoire, et la **sortie de secours** quand l'information manque.

## 4. RAG ou fine-tuning ?

| | RAG | Fine-tuning |
|---|---|---|
| Connaissances à jour | Oui : on réindexe | Non : il faut réentraîner |
| Sources citables | Oui | Non |
| Droits d'accès par utilisateur | Oui, par filtrage | Non |
| Style, format, comportement | Partiellement, par le prompt | Oui |
| Coût par requête | Plus de jetons d'entrée | Prompt plus court |

On les combine parfois : un modèle ajusté pour bien **utiliser** des extraits et citer, alimenté par un RAG.

## 5. Les variantes

- **Réécriture de la requête** : le LLM reformule la question (ou celle d'une conversation : « et pour les cadres ? » devient une question complète) avant la recherche.
- **Requêtes multiples** : plusieurs reformulations, puis fusion des résultats.
- **HyDE** : le LLM rédige une réponse hypothétique, dont l'embedding sert à chercher (elle ressemble davantage aux passages qu'une question courte).
- **Documents parents** : on cherche sur de petits passages précis, mais on fournit au LLM le paragraphe ou la section qui les contient.
- **RAG agentique** : un agent décide quand chercher, dans quelle source, et s'il faut chercher à nouveau (module 10).
- **GraphRAG** : un graphe d'entités et de relations extrait des documents, utile pour les questions qui relient beaucoup d'informations.

## 6. Les modes de défaillance

| Symptôme | Étape en cause | Pistes |
|---|---|---|
| Le bon passage n'est pas trouvé | Découpage, embeddings, recherche | Taille des chunks, recherche hybride, reranking |
| Le passage est trouvé mais classé trop bas | Recherche | Reranking, augmenter $k$ |
| La réponse ignore le passage | Prompt, modèle | Consignes, ordre des passages, modèle plus capable |
| La réponse invente au-delà du passage | Génération | Consigne de fidélité, vérification des citations |
| Réponse à une question hors périmètre | Absence de seuil | Seuil de pertinence, refus explicite |
| Information obsolète | Indexation | Mise à jour incrémentale, dates en métadonnées |

L'évaluation (chapitre 6) mesure séparément la **recherche** et la **génération** pour savoir où agir.

## 7. Dimensionner

- **Stockage** : nombre de passages × dimension × 4 octets (vecteurs en 32 bits), plus le texte et les métadonnées.
- **Coût d'indexation** : jetons du corpus × prix des embeddings (faible), à refaire à chaque changement de modèle d'embeddings.
- **Coût par question** : $k$ passages × taille des passages + consignes + question, en jetons d'entrée ; plus la réponse en sortie.
- **Latence** : embedding de la question + recherche (quelques millisecondes) + reclassement + génération (souvent l'essentiel).

## À retenir

- RAG = rechercher puis générer à partir des passages trouvés, en citant.
- Indexation hors ligne, interrogation en ligne.
- Prompt : restriction aux extraits, citations, sortie de secours.
- RAG pour les connaissances, fine-tuning pour les comportements.
- Diagnostiquer chaque défaillance à son étape.
