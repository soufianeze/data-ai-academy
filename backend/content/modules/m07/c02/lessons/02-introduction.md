---
title: Introduction théorique
kind: theorie
duration: 45
---

## 1. Des jetons, pas des mots

Un modèle de langage ne manipule que des **nombres**. La **tokenization** découpe le texte en unités, les **jetons** (*tokens*), et associe à chacune un identifiant entier dans un **vocabulaire** fixe. Le modèle lit une suite d'identifiants et prédit l'identifiant suivant.

```text
"Le déménagement est prévu."  →  ["Le", " dé", "mén", "agement", " est", " prévu", "."]  →  [2356, 1394, 8811, 4523, 1556, 40912, 13]
```

(Le découpage exact dépend du tokenizer de chaque modèle.)

## 2. Trois granularités

| Découpage | Vocabulaire | Mots inconnus | Longueur des séquences |
|---|---|---|---|
| **Mots** | Énorme (des centaines de milliers, toutes les formes conjuguées) | Fréquents : remplacés par `<inconnu>` | Courte |
| **Caractères** | Minuscule (une centaine) | Aucun | Très longue : le modèle doit tout reconstituer |
| **Sous-mots** | Moyen (30 000 à 200 000) | Aucun : un mot rare se découpe en morceaux | Intermédiaire |

Les **sous-mots** sont le compromis adopté par tous les modèles modernes : les mots fréquents sont un seul jeton (« le », « est »), les mots rares se décomposent en morceaux réutilisables (« anticonstitutionnellement » → « anti », « constitution », « nellement »).

## 3. L'algorithme BPE

Le **Byte Pair Encoding** (utilisé par GPT, Llama, Mistral…) **apprend** son vocabulaire sur un corpus :

1. Partir de l'alphabet : chaque mot est une suite de caractères (ou d'**octets**, pour couvrir n'importe quel texte, émojis compris).
2. Compter toutes les **paires** de symboles adjacents dans le corpus.
3. **Fusionner** la paire la plus fréquente en un nouveau symbole, et l'ajouter au vocabulaire.
4. Recommencer jusqu'à la taille de vocabulaire voulue.

Pour tokeniser un nouveau texte, on applique les **fusions apprises, dans le même ordre**.

## 4. WordPiece, Unigram et SentencePiece

- **WordPiece** (BERT) : choisit les fusions qui augmentent le plus la vraisemblance du corpus ; au découpage, il prend le **plus long préfixe** présent dans le vocabulaire, les suites de mot étant marquées par `##` (« jouer » → « jou », « ##er »).
- **Unigram** : part d'un grand vocabulaire et retire les jetons les moins utiles.
- **SentencePiece** : une bibliothèque qui traite le texte brut, **espaces compris** (marqués `▁`), sans pré-découpage en mots ; utile pour les langues sans espaces (chinois, japonais).

## 5. Ce que la tokenization change en pratique

- **Fenêtre de contexte** : la limite d'un modèle (8 000, 128 000, 1 million de jetons…) se compte en **jetons**, consigne, documents fournis et réponse compris.
- **Coût** : les API facturent au jeton, avec un prix souvent plus élevé pour les jetons **produits** que pour les jetons **lus**.
- **Latence** : le modèle génère un jeton à la fois ; une réponse de 500 jetons prend environ 500 pas de calcul.
- **Langue** : les tokenizers sont entraînés surtout sur de l'anglais. Un même contenu peut demander 20 à 50 % de jetons en plus en français, et beaucoup plus pour des langues moins représentées.
- **Ordres de grandeur** (à vérifier pour chaque modèle) : en anglais, environ 4 caractères ou 0,75 mot par jeton ; en français, un peu moins de caractères par jeton.

## 6. Pièges courants

- **Troncature silencieuse** : un texte trop long est coupé, souvent à la fin, là où se trouvait l'information importante.
- **Nombres** : « 1234567 » se découpe en plusieurs jetons arbitraires, ce qui explique en partie les erreurs de calcul des LLM.
- **Espaces et casse** : « Bonjour », « bonjour » et «  bonjour » (avec espace) sont souvent trois jetons différents.
- **Code, JSON, tableaux** : beaucoup de symboles, donc beaucoup de jetons.
- **Jetons spéciaux** : début et fin de séquence, séparateurs de messages (`<|system|>`…), remplissage ; ils comptent aussi.
- **Un tokenizer par modèle** : on ne peut pas compter les jetons d'un modèle avec le tokenizer d'un autre.

## À retenir

- Tokenization = texte → jetons → identifiants ; les modèles modernes utilisent des **sous-mots**.
- BPE : fusionner répétitivement la paire la plus fréquente ; appliquer les fusions dans le même ordre.
- Contexte, coût et latence se comptent en jetons ; le français coûte plus de jetons que l'anglais.
- Comptez avec le **tokenizer du modèle** utilisé, et gardez une marge.
