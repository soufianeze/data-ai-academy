---
title: Objectifs pédagogiques
kind: objectifs
duration: 10
---

## Ce que vous saurez faire à la fin du chapitre

1. **Extraire le texte de PDF variés** : PDF natifs, PDF scannés (OCR), tableaux, documents en colonnes, avec pypdf, pdfplumber ou PyMuPDF.
2. **Nettoyer** le texte extrait : en-têtes et pieds de page répétés, césures de fin de ligne, espaces et caractères parasites.
3. **Comparer plusieurs stratégies de chunking** : taille fixe, chevauchement, phrases, découpage récursif, découpage selon la structure du document.
4. **Enrichir les chunks de métadonnées utiles** : source, page, titre et chemin de section, date, type de document, droits.
5. Mesurer l'effet du découpage sur la qualité de la **recherche**.
6. Organiser une **ingestion incrémentale** : détecter les documents nouveaux, modifiés ou supprimés.

## Prérequis

Les chapitres 2 et 3 de ce module.

## Déroulé du chapitre

| Section | Durée indicative | Ce que vous produisez |
|---|---|---|
| Introduction théorique et explications | 1 h 15 | Vos notes et un nettoyeur de texte |
| Vidéos explicatives | 30 min | Vos questions à éclaircir |
| Code commenté et démonstrations | 45 min | Un découpeur récursif et ses mesures |
| Exercices progressifs | 1 h 15 | 8 exercices vérifiés automatiquement |
| Quiz de validation | 15 min | Une auto-évaluation corrigée |
| TP pratique | 1 h 15 | La comparaison de stratégies de chunking |
| Correction détaillée | 30 min | La comparaison avec vos solutions |
| Projet pratique | 3 h en autonomie | Un pipeline d'ingestion incrémental |
| Évaluation finale | 20 min | Le déblocage du chapitre suivant |

## Comment valider ce chapitre

1. Terminez chaque section avec le bouton **Marquer comme terminé**, en bas de page.
2. Passez l'**évaluation finale** : 12 questions, avec le score minimum affiché en haut du chapitre (80 % par défaut).
3. En cas d'échec, relisez les sections indiquées dans votre résultat puis retentez votre chance.

> **Note technique** : les bibliothèques de lecture de PDF ne s'exécutent pas dans le navigateur. Les blocs exécutables partent de texte tel qu'un extracteur le produit (avec ses défauts), et les blocs à exécuter localement montrent l'extraction elle-même.
