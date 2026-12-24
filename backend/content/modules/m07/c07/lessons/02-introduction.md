---
title: Introduction théorique
kind: theorie
duration: 60
---

## 1. Trois façons d'adapter un LLM

| Approche | Ce qui change | Idéal pour | Limites |
|---|---|---|---|
| **Prompting** | La consigne et les exemples | Démarrer, tâches générales, itération rapide | Consignes longues donc coûteuses, comportement parfois instable |
| **RAG** (module 8) | Les documents fournis au moment de la question | Connaissances privées, à jour, citables | Dépend de la qualité de la recherche |
| **Fine-tuning** | Les poids du modèle | Format, style, ton, tâche précise répétée, petit modèle spécialisé | Données étiquetées, coût, maintenance |

Règle pratique : **commencez toujours par le prompting**, ajoutez le RAG quand le modèle manque de **connaissances**, et réservez le fine-tuning aux cas où il faut changer un **comportement** (format systématique, style maison, vocabulaire métier) ou réduire coût et latence en remplaçant un grand modèle par un petit modèle ajusté. Le fine-tuning est un mauvais moyen d'apprendre des faits : ils s'oublient, se mélangent et ne se citent pas.

## 2. Le jeu de données

Un jeu d'ajustement supervisé (*SFT*) est une liste de conversations exemplaires, au format JSONL (un objet JSON par ligne) :

```json
{"messages": [{"role": "system", "content": "Tu rédiges les réponses du service client de la mutuelle."},
              {"role": "user", "content": "Comment ajouter mon conjoint à mon contrat ?"},
              {"role": "assistant", "content": "Bonjour, vous pouvez ajouter votre conjoint depuis votre espace adhérent..."}]}
```

La qualité prime sur la quantité :

- quelques **centaines** d'exemples soignés suffisent souvent pour un format ou un style ; des milliers pour une tâche difficile ;
- les réponses doivent être celles que vous voulez **exactement** voir : le modèle imitera aussi les fautes ;
- **dédoublonnez** (doublons exacts et quasi-doublons), retirez les exemples trop longs pour le contexte, équilibrez les cas ;
- retirez les **données personnelles** et vérifiez vos droits sur les textes ;
- gardez un **jeu de test** jamais vu pendant l'entraînement, et séparez par client ou par document pour éviter les fuites.

## 3. Le fine-tuning complet

On reprend l'entraînement de **tous** les poids sur le nouveau jeu, avec un petit taux d'apprentissage et peu d'époques (1 à 3). Pour un modèle de 7 milliards de paramètres, il faut stocker les poids, les gradients et les états de l'optimiseur Adam : environ 16 octets par paramètre, soit plus de 100 Go de mémoire GPU. Deux risques :

- le **surapprentissage** : sur un petit jeu, le modèle récite les exemples ; surveillez la perte de validation ;
- l'**oubli catastrophique** : le modèle perd des capacités générales qu'il avait avant l'ajustement.

## 4. LoRA : adapter avec peu de paramètres

**LoRA** (*Low-Rank Adaptation*) gèle les poids d'origine $W$ (de taille $d \times k$) et apprend une correction de **rang faible** :

$$W' = W + \frac{\alpha}{r} B A, \qquad B \in \mathbb{R}^{d \times r},\ A \in \mathbb{R}^{r \times k},\ r \ll \min(d, k)$$

- $A$ est initialisée au hasard et $B$ à zéro : au départ, le modèle ajusté est **identique** au modèle de base ;
- seuls $A$ et $B$ sont entraînés : $r(d + k)$ paramètres au lieu de $d k$. Pour une matrice $4096 \times 4096$ et $r = 8$ : 65 536 paramètres au lieu de 16,8 millions, soit 0,4 % ;
- $\alpha$ règle l'ampleur de la correction ;
- on l'applique en général aux projections de l'attention ($W_q$, $W_v$, parfois toutes les couches linéaires).

Avantages : beaucoup moins de mémoire (pas de gradients ni d'états d'optimiseur pour $W$), des **adaptateurs** de quelques mégaoctets que l'on peut échanger à chaud sur un même modèle de base, et moins d'oubli. Après l'entraînement, on peut **fusionner** $BA$ dans $W$ : aucun surcoût à l'inférence.

**QLoRA** va plus loin : les poids gelés sont stockés en 4 bits, ce qui permet d'ajuster un modèle de 7 à 13 milliards de paramètres sur un seul GPU grand public.

## 5. Les outils

- **Hugging Face** : `peft` (LoRA et autres adaptateurs), `trl` (`SFTTrainer` pour l'ajustement supervisé, DPO pour les préférences), `bitsandbytes` (quantification).
- **API des fournisseurs** : certains proposent un ajustement hébergé de leurs modèles, à partir d'un fichier JSONL ; on paie l'entraînement puis l'inférence.

## 6. Évaluer

- Comparez toujours au **modèle de base avec un bon prompt** : le gain doit justifier le coût.
- Mesurez la tâche visée (exactitude, respect du format, notation humaine) **et** quelques capacités générales, pour détecter l'oubli.
- Surveillez les courbes de perte d'entraînement et de validation : l'écart qui se creuse signale le surapprentissage.

## 7. Coûts et maintenance

Un modèle ajusté est un **actif à maintenir** : il faut le réentraîner quand le modèle de base évolue, quand les données changent ou quand de nouveaux cas apparaissent. Comptez la préparation des données (souvent l'essentiel du travail), l'entraînement, l'évaluation, l'hébergement et les mises à jour.

## À retenir

- Prompting d'abord, RAG pour les connaissances, fine-tuning pour les comportements.
- Données : peu mais excellentes, dédoublonnées, sans fuite vers le test.
- LoRA : $W + \frac{\alpha}{r}BA$, $B$ nulle au départ, une fraction des paramètres, adaptateurs fusionnables.
- Évaluer contre le modèle de base, surveiller la validation et l'oubli.
