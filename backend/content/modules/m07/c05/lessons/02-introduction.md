---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. Hugging Face, la plateforme

Hugging Face est devenu le point de rencontre de la communauté de l'IA ouverte :

- le **Hub** héberge des centaines de milliers de **modèles**, de **jeux de données** (*datasets*) et d'applications de démonstration (**Spaces**), chacun dans un dépôt Git versionné ;
- les bibliothèques Python `transformers` (modèles), `tokenizers` (découpage rapide), `datasets` (chargement et traitement de données), `evaluate` (métriques), `peft` (ajustement léger, chapitre 7) et `accelerate` (entraînement distribué).

## 2. Les pipelines

Un **pipeline** enchaîne tout ce qu'il faut pour passer d'un texte brut à une réponse lisible :

```python
from transformers import pipeline

classifieur = pipeline("text-classification", model="cmarkea/distilcamembert-base-sentiment")
print(classifieur("Livraison rapide et produit conforme, je recommande."))
```

Les tâches courantes : `text-classification`, `token-classification` (entités nommées), `question-answering`, `summarization`, `translation`, `text-generation`, `zero-shot-classification`, `feature-extraction` (embeddings), mais aussi la vision et l'audio.

Chaque pipeline réalise trois étapes :

1. **prétraitement** : le tokenizer découpe le texte, ajoute les jetons spéciaux, complète (*padding*) ou tronque, produit les identifiants et le **masque d'attention** ;
2. **modèle** : un passage avant qui produit des **logits** ;
3. **post-traitement** : softmax, correspondance identifiant → étiquette (`id2label`), regroupement des entités, décodage du texte.

## 3. Les classes Auto

Pour plus de contrôle, on charge séparément le tokenizer et le modèle :

```python
from transformers import AutoTokenizer, AutoModelForSequenceClassification

nom = "cmarkea/distilcamembert-base-sentiment"
tokenizer = AutoTokenizer.from_pretrained(nom)
modele = AutoModelForSequenceClassification.from_pretrained(nom)
```

La classe `AutoModelFor…` choisit l'architecture d'après le fichier `config.json` du dépôt et ajoute la **tête** adaptée à la tâche (`ForSequenceClassification`, `ForTokenClassification`, `ForCausalLM`…). Le tokenizer doit **toujours** être celui du modèle.

## 4. Padding, masque et troncature

Un modèle traite des **lots** (*batches*) de séquences de même longueur :

- les séquences courtes sont complétées par un jeton de **padding** ;
- le **masque d'attention** vaut 1 sur les vrais jetons et 0 sur le padding, pour que le modèle l'ignore ;
- les séquences plus longues que le contexte du modèle (512 jetons pour BERT) sont **tronquées**, ou découpées en fenêtres qui se chevauchent (*stride*), dont on agrège ensuite les prédictions.

Trier les textes par longueur avant de former les lots limite le padding inutile, donc le temps de calcul.

## 5. Choisir un modèle

| Critère | Questions à se poser |
|---|---|
| Tâche | Le modèle a-t-il une tête pour ma tâche, ou faut-il l'ajuster ? |
| Langue | A-t-il été entraîné sur du français (CamemBERT, FlauBERT, modèles multilingues) ? |
| Taille | Tient-il dans la mémoire disponible ? Quelle latence sur mon matériel ? |
| Licence | Usage commercial autorisé (Apache 2.0, MIT) ou non (licences non commerciales) ? |
| Qualité | Résultats annoncés dans la fiche, et surtout **mesurés sur mes propres données** |
| Maintenance | Auteur identifié, téléchargements, date de mise à jour, fiche documentée |

La **fiche de modèle** décrit les données d'entraînement, l'usage prévu, les limites et les biais connus. Un modèle sans fiche est un signal d'alerte.

## 6. Sécurité et reproductibilité

- Préférez les poids au format **safetensors** : l'ancien format `pickle` de PyTorch peut exécuter du code arbitraire au chargement.
- `trust_remote_code=True` exécute le code Python fourni par le dépôt : à n'activer qu'après lecture du code, pour un auteur de confiance.
- Figez la **révision** (`revision="<hash du commit>"`) : un dépôt peut changer du jour au lendemain.
- Les modèles et jeux de données **privés** ou à accès restreint demandent un jeton d'accès, à garder hors du code (variable d'environnement).

## 7. Local ou API ?

| | Modèle local (Hub) | API hébergée |
|---|---|---|
| Données | Restent chez vous | Envoyées au fournisseur |
| Coût | Matériel fixe | Au jeton, variable |
| Contrôle | Version figée, ajustable | Le modèle peut évoluer |
| Qualité | Petits modèles spécialisés très bons sur une tâche précise | Grands modèles polyvalents |

Pour une tâche précise et à fort volume (classer des avis, extraire des entités), un petit modèle du Hub, éventuellement ajusté, est souvent plus rapide, moins cher et aussi bon qu'un grand LLM.

## À retenir

- Hub = modèles, données, Spaces ; bibliothèques `transformers`, `tokenizers`, `datasets`.
- Pipeline = prétraitement, modèle, post-traitement.
- Padding + masque d'attention ; troncature ou fenêtres glissantes pour les textes longs.
- Choisir sur la tâche, la langue, la taille, la licence et une évaluation sur ses données.
- safetensors, révision figée, prudence avec `trust_remote_code`.
