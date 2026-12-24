---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. Qu'est-ce que le NLP ?

Le **traitement automatique du langage naturel** (*Natural Language Processing*) regroupe les méthodes qui permettent à une machine de traiter du texte ou de la parole. Quelques tâches courantes en entreprise :

| Tâche | Exemple |
|---|---|
| Classification | Router un courriel vers le bon service, détecter un avis négatif |
| Extraction d'entités | Repérer noms, dates, montants, numéros de contrat |
| Recherche d'information | Retrouver les documents pertinents pour une question |
| Résumé, traduction, génération | Résumer un compte rendu, répondre à un client |
| Similarité, regroupement | Détecter les doublons, regrouper les tickets par thème |

Le texte est difficile : il est **ambigu** (« avocat »), **variable** (fautes, abréviations, émojis), dépendant du **contexte** (« pas mal » est positif) et de très **grande dimension** (des dizaines de milliers de mots possibles).

## 2. Trois époques

1. **Règles et statistiques** (jusqu'aux années 2010) : expressions régulières, sacs de mots, TF-IDF, modèles linéaires. Rapides, interprétables, encore très utilisés.
2. **Plongements de mots et réseaux de neurones** (2013-2018) : Word2Vec, RNN, LSTM (chapitre 3 de ce module).
3. **Transformers pré-entraînés et LLM** (depuis 2018) : BERT, GPT et leurs successeurs (chapitres 4 à 7).

Les méthodes classiques restent une **référence indispensable** : un TF-IDF + régression logistique s'entraîne en quelques secondes, coûte presque rien en production et sert de point de comparaison à toute solution plus lourde.

## 3. Le prétraitement

Avant de représenter le texte, on le **normalise** pour regrouper ce qui doit l'être :

- **casse** : tout en minuscules ;
- **accents** : les retirer (« éte » et « été » se confondent alors) ou les garder ; c'est un choix ;
- **éléments parasites** : URL, adresses électroniques, numéros, balises HTML, souvent remplacés par un jeton générique (`<url>`, `<nombre>`) ;
- **ponctuation** et espaces multiples ;
- **mots vides** (*stop words*) : « le », « de », « et »… très fréquents et peu informatifs. Attention : « ne », « pas », « sans » portent la **négation**, essentielle pour l'analyse de sentiment ;
- **segmentation** (*tokenization*) : découper le texte en mots (chapitre 2).

Il n'existe pas de prétraitement universel : chaque choix se **valide** par son effet sur la tâche.

## 4. Racinisation et lemmatisation

- La **racinisation** (*stemming*) coupe les terminaisons par des règles : « livraisons », « livraison », « livrer » → « livr ». Rapide, mais grossière.
- La **lemmatisation** ramène chaque mot à sa forme de dictionnaire grâce à une analyse grammaticale : « étaient » → « être », « chevaux » → « cheval ». Plus juste, plus lente (spaCy, Stanza).

Les deux réduisent le **vocabulaire** et aident les petits jeux de données. Elles sont inutiles avec les Transformers, qui ont leur propre tokenization.

## 5. Le sac de mots et TF-IDF

Le **sac de mots** (*bag of words*) représente un document par le **nombre d'occurrences** de chaque mot du vocabulaire. On obtient une matrice documents × mots, très **creuse** (presque que des zéros), qu'on stocke sous forme de matrice creuse.

Les **n-grammes** ajoutent des suites de mots : avec les bigrammes, « pas bon » devient une variable à part entière, ce qui capture une partie de la négation.

**TF-IDF** pondère chaque mot par sa fréquence dans le document (*term frequency*) et par sa **rareté** dans le corpus (*inverse document frequency*) :

$$\text{tf-idf}(t, d) = \text{tf}(t, d) \times \text{idf}(t), \qquad \text{idf}(t) = \ln\frac{1 + N}{1 + \text{df}(t)} + 1$$

où $N$ est le nombre de documents et $\text{df}(t)$ le nombre de documents contenant $t$ (formule de scikit-learn). Un mot présent partout (« bonjour ») pèse peu ; un mot rare et spécifique (« remboursement ») pèse beaucoup. Chaque vecteur est ensuite normalisé (norme L2), pour que la longueur du document compte moins.

## 6. Classer du texte

Sur une représentation TF-IDF, les **modèles linéaires** sont les plus efficaces : régression logistique, SVM linéaire, **Bayes naïf multinomial** (très rapide, bon avec peu de données). Le tout se met dans un **pipeline** scikit-learn : le vocabulaire et les IDF sont appris **sur l'entraînement uniquement**.

Les coefficients d'un modèle linéaire sont **interprétables** : les mots aux coefficients les plus élevés sont ceux qui poussent vers une classe.

## 7. Limites des représentations classiques

- L'**ordre** des mots est perdu (seulement en partie récupéré par les n-grammes).
- Les **synonymes** sont des colonnes différentes : « remboursement » et « rembourser » ne se ressemblent pas sans racinisation, « voiture » et « automobile » jamais.
- Les mots **inconnus** à l'entraînement sont ignorés.
- Le sens dépend du **contexte** que ces représentations ne voient pas.

Ces limites motivent les embeddings (chapitre 3) et les Transformers (chapitre 4).

## À retenir

- Le NLP classique : prétraiter, représenter (sac de mots, n-grammes, TF-IDF), classer avec un modèle linéaire.
- Chaque étape de prétraitement est un choix à valider ; ne supprimez pas les négations à l'aveugle.
- TF-IDF : fréquent dans le document, rare dans le corpus.
- Toujours un pipeline ajusté sur l'entraînement seul ; toujours une référence classique avant un LLM.
