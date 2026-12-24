---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. L'ingestion, étape la plus sous-estimée

La qualité d'un RAG se joue souvent avant la recherche : si le texte est mal extrait, mal nettoyé ou mal découpé, le meilleur modèle ne retrouvera pas la bonne information. Un pipeline d'ingestion enchaîne :

```text
sources ─► extraction ─► nettoyage ─► structuration ─► découpage ─► enrichissement ─► embeddings ─► index
```

## 2. Extraire le texte des PDF

Un PDF décrit l'**affichage** d'une page (des caractères placés à des coordonnées), pas sa structure. D'où les difficultés :

| Cas | Problème | Outil ou parade |
|---|---|---|
| PDF natif simple | Peu de problèmes | `pypdf`, PyMuPDF (`fitz`), rapide |
| Colonnes | L'ordre de lecture se mélange | PyMuPDF avec blocs, pdfplumber, outils de mise en page |
| Tableaux | Les cellules deviennent une suite de mots | `pdfplumber.extract_tables`, Camelot |
| PDF scanné | Aucune couche texte : ce sont des images | OCR : Tesseract (`pytesseract`), services d'OCR |
| En-têtes et pieds | Répétés sur chaque page | Détection des lignes répétées |
| Césures | « régle-\nment » | Recoller les mots coupés |

```python
import fitz  # PyMuPDF

with fitz.open("reglement.pdf") as pdf:
    pages = [{"page": i + 1, "texte": page.get_text("text")} for i, page in enumerate(pdf)]
    vide = [p["page"] for p in pages if len(p["texte"].strip()) < 20]      # pages sans texte : probablement scannées
print(len(pages), "pages ; à passer en OCR :", vide)
```

Des bibliothèques comme `unstructured` ou `docling` reconnaissent titres, listes et tableaux, et produisent des éléments typés : précieux pour un découpage selon la structure.

## 3. Nettoyer

- Supprimer les **en-têtes et pieds de page** répétés et les numéros de page.
- **Recoller les césures** (« ges-\ntion » → « gestion ») et les lignes coupées au milieu d'une phrase.
- Normaliser les espaces, les guillemets, les ligatures (« ﬁ » → « fi »), l'Unicode (NFKC).
- Garder la **trace** de la page d'origine pour pouvoir citer.

## 4. Les stratégies de chunking

| Stratégie | Principe | Avantage | Limite |
|---|---|---|---|
| Taille fixe | Couper tous les N caractères ou jetons | Simple, tailles régulières | Coupe au milieu des phrases et des idées |
| Avec chevauchement | Chaque chunk reprend la fin du précédent | Une information à cheval n'est pas perdue | Index plus gros, doublons dans les résultats |
| Par phrases | Regrouper des phrases jusqu'à une taille | Unités de sens entières | Phrases de tailles très variables |
| Récursif | Couper d'abord aux paragraphes, puis aux lignes, phrases, mots | Respecte la structure quand c'est possible | Réglage des séparateurs |
| Selon la structure | Un chunk par section, article, question de FAQ | Unités métier, titres disponibles | Sections parfois trop longues : on les redécoupe |
| Sémantique | Couper là où le sens change (embeddings de phrases consécutives) | Thèmes homogènes | Plus coûteux, gain variable |

Ordres de grandeur courants : **200 à 800 jetons** par chunk, **10 à 20 %** de chevauchement. Le bon réglage se **mesure** sur un jeu de questions.

## 5. Enrichir les chunks

Un chunk isolé perd son contexte : « Ce délai est porté à 60 jours » ne dit pas de quel délai il s'agit. On ajoute :

- des **métadonnées** pour filtrer et citer : source, page, date, version, type, service, niveau de confidentialité ;
- le **chemin de section** (« Règlement > Titre II > Article 6 – Frais ») en tête du texte vectorisé, ce qui améliore nettement la recherche ;
- éventuellement un **résumé du document** ou une phrase de contexte générée par un LLM (*contextual retrieval*) ;
- un **identifiant stable** (document + position) et une **empreinte** du contenu (hachage) pour les mises à jour.

## 6. L'ingestion incrémentale

On ne réindexe pas tout le corpus à chaque changement. On compare l'empreinte de chaque document à celle de la dernière ingestion :

- **nouveau** : on découpe et on ajoute ;
- **modifié** : on supprime ses anciens chunks puis on ajoute les nouveaux ;
- **supprimé** : on supprime ses chunks, sinon l'assistant citera un document qui n'existe plus ;
- **inchangé** : on ne fait rien.

## À retenir

- Un PDF décrit un affichage : colonnes, tableaux, scans et en-têtes demandent un traitement.
- Nettoyer avant de découper, en gardant la page d'origine.
- Découpage récursif ou selon la structure, 200 à 800 jetons, un peu de chevauchement : à mesurer.
- Ajouter titre et chemin de section au chunk, et des métadonnées pour filtrer et citer.
- Ingestion incrémentale par empreintes ; ne pas oublier les suppressions.
