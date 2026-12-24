---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. Générer plutôt que classer

Un modèle **discriminant** apprend $P(y \mid x)$ : à partir d'un exemple, il prédit une étiquette (spam ou non, prix d'une maison). Un modèle **génératif** apprend la distribution des données elles-mêmes, $P(x)$, ou $P(x \mid \text{consigne})$, et peut **échantillonner** de nouveaux exemples : du texte, des images, du son, du code, des molécules.

L'IA générative actuelle repose sur trois idées : des modèles de très grande taille, des quantités massives de données, et des architectures (Transformers, diffusion) qui passent bien à l'échelle.

## 2. Les grandes familles

| Famille | Principe | Exemples d'usage |
|---|---|---|
| **Autorégressive** | Générer un jeton après l'autre (chapitre 4 du module 7) | Texte, code, dialogue, de plus en plus images et audio |
| **Diffusion** | Apprendre à retirer progressivement du bruit d'une image, puis partir d'un bruit pur | Images, vidéo, son |
| VAE, GAN | Encodeur-décodeur probabiliste ; générateur contre discriminateur | Historiques, encore utilisés pour des tâches précises |
| **Multimodale** | Un même modèle reçoit et produit texte, images, audio | Décrire une photo, lire un graphique, transcrire |

## 3. Ce que savent faire les LLM

Rédiger, résumer, reformuler, traduire, extraire des informations structurées, classer, écrire et expliquer du code, raisonner sur des problèmes simples à modérés, dialoguer, appeler des outils (module 10). Ces capacités **émergent** d'un seul objectif d'entraînement (prédire le jeton suivant) appliqué à des milliers de milliards de jetons, puis de l'ajustement aux instructions et aux préférences.

## 4. Leurs limites

- **Hallucinations** : le modèle produit une réponse plausible mais fausse (une référence d'article inventée, un chiffre erroné) avec la même assurance qu'une réponse juste. Il génère ce qui est **probable**, pas ce qui est **vrai**.
- **Date de coupure** : ses connaissances s'arrêtent à la fin de ses données d'entraînement ; il ignore les événements récents et vos documents internes (d'où le RAG, chapitre suivant).
- **Calcul et logique** : les jetons découpent mal les nombres ; les longues chaînes de raisonnement peuvent dérailler. Un outil (calculatrice, code) est plus fiable.
- **Sensibilité au prompt** : une reformulation peut changer la réponse ; les résultats doivent être évalués sur un jeu de test.
- **Contexte** : la fenêtre est limitée, et l'attention se dilue sur les très longs contextes (une information au milieu d'un long document est parfois ignorée).
- **Non-déterminisme** : à température non nulle, deux appels donnent deux réponses.

Parades : fournir les sources (RAG), demander de citer, autoriser « je ne sais pas », vérifier par programme ce qui peut l'être, faire relire les décisions importantes par un humain.

## 5. Enjeux éthiques et juridiques

- **Biais** : les modèles reproduisent, et parfois amplifient, les stéréotypes de leurs données (métiers et genre, origine…). Il faut les mesurer sur son cas d'usage.
- **Données personnelles** : le RGPD s'applique aux données envoyées à un modèle comme à toute autre donnée : base légale, minimisation, information des personnes, lieu de traitement, durée de conservation chez le fournisseur.
- **Propriété intellectuelle** : droits sur les données d'entraînement, sur les contenus générés, licences des modèles ouverts.
- **Transparence** : informer quand on parle à une IA ou qu'un contenu est généré.
- **Règlement européen sur l'IA (AI Act)** : une approche par niveaux de risque, avec des pratiques interdites, des obligations fortes pour les systèmes à haut risque (recrutement, crédit, éducation…), des obligations de transparence et des règles pour les modèles d'IA à usage général. Ses obligations entrent en application progressivement : vérifiez le calendrier et les textes à jour pour votre projet.
- **Impact environnemental** : l'entraînement et l'inférence consomment de l'énergie ; un modèle plus petit, quand il suffit, est aussi un choix responsable.

## 6. Choisir un modèle

| Critère | Questions |
|---|---|
| Qualité | Quelle performance sur **mes** exemples, pas seulement sur les classements publics ? |
| Coût | Prix par million de jetons, volume prévu, ou coût d'hébergement d'un modèle ouvert |
| Latence | Temps de réponse acceptable pour l'utilisateur ? |
| Confidentialité | Les données peuvent-elles sortir de l'entreprise, de l'UE ? Faut-il un modèle hébergé en interne ? |
| Contexte | Taille des documents à traiter |
| Langue et domaine | Qualité en français, sur le vocabulaire métier |
| Licence | Modèle propriétaire par API, ou modèle ouvert et ses conditions |
| Fonctions | Sorties structurées, appel d'outils, vision, streaming |

On combine souvent plusieurs modèles : un petit modèle rapide pour le tri et les tâches simples, un grand modèle pour les cas difficiles.

## À retenir

- Génératif : apprendre la distribution des données et en échantillonner.
- LLM autorégressifs, diffusion pour les images, modèles multimodaux.
- Limites : hallucinations, coupure des connaissances, calcul, sensibilité au prompt.
- Biais, RGPD, propriété intellectuelle, AI Act : à traiter dès la conception.
- Choisir un modèle sur ses propres données et ses contraintes.
