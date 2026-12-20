# Architecture pédagogique

## Principes

1. **Maîtrise avant progression** : un chapitre ne s'ouvre que lorsque le précédent est validé (sections terminées et évaluation finale réussie, 80 % par défaut).
2. **Pratique dominante** : chaque notion est exécutée dans le navigateur ; les exercices sont vérifiés par des tests automatiques et corrigés ligne par ligne.
3. **Données métier** : les exemples, TP et projets partent de situations réalistes (ventes, notes, capteurs, performances commerciales) pour préparer aux projets de fin de module.
4. **Évaluation formative puis sommative** : un quiz formatif corrigé immédiatement, puis une évaluation finale qui ne dévoile les réponses qu'après réussite (réglable) et oriente vers les sections à revoir.

## Gabarit d'un chapitre (12 sections)

| # | Section | Contenu attendu |
|---|---|---|
| 1 | Objectifs pédagogiques | Compétences visées, prérequis, déroulé, règles de validation |
| 2 | Introduction théorique | Concepts, vocabulaire, modèle mental |
| 3 | Explications et exemples | Exemples concrets exécutables, erreurs fréquentes |
| 4 | Vidéos explicatives | Vidéos francophones vérifiées + emplacement pour vidéo originale |
| 5 | Code commenté | Programmes complets commentés ligne par ligne |
| 6 | Démonstrations | Cas métier exécutables avec défis |
| 7 | Exercices progressifs | Facile, intermédiaire, avancé ; tests, indices, jeu de données |
| 8 | Quiz de validation | Formatif, corrigé immédiatement |
| 9 | TP pratique | Étapes guidées, livrables, grille d'évaluation, corrigé |
| 10 | Correction détaillée | Solutions des exercices expliquées ligne par ligne, corrigé du TP |
| 11 | Projet pratique | Mini-projet rendu et corrigé par le formateur |
| 12 | Évaluation finale | Quiz bloquant, seuil de validation |

## Programme : 12 semaines, 81 chapitres

| Sem. | Module | Chapitres | Projet majeur |
|---|---|---|---|
| 1 | Python pour la Data Science | Fondamentaux (syntaxe, variables, conditions, boucles) · Fonctions et POO · Fichiers et erreurs · NumPy · pandas · Matplotlib et Seaborn · Nettoyage des données | Analyse complète d'un dataset réel |
| 2 | SQL et Data Engineering | SQL avancé · Jointures et sous-requêtes · Window Functions · Modélisation · ETL/ELT · Data Warehouse · Pipelines et Airflow | Pipeline ETL |
| 3 | Statistiques et mathématiques | Descriptives · Probabilités · Distributions · Corrélation et régression · Tests · Algèbre linéaire · Calcul différentiel | Analyse statistique d'un dataset |
| 4 | Data Analysis et Visualization | EDA · Valeurs manquantes · Anomalies · Feature Engineering · Visualisation avancée · Storytelling · Power BI | Dashboard analytique complet |
| 5 | Machine Learning | Introduction · Régressions · Arbres et Random Forest · XGBoost · K-Means · Feature Selection · Évaluation et validation croisée · Hyperparamètres | Modèle prédictif de bout en bout |
| 6 | Deep Learning | Perceptron · Rétropropagation · TensorFlow et PyTorch · CNN · RNN et LSTM · Transformers | Modèle de Deep Learning |
| 7 | NLP et LLM | Prétraitement · Tokenization · Embeddings et Word2Vec · Architecture GPT · Hugging Face · API LLM et Prompt Engineering · Fine-tuning | Assistant conversationnel |
| 8 | Generative AI et RAG | Fondamentaux · Architecture RAG · ChromaDB et FAISS · Chunking · Retrieval et reranking · Évaluation RAG · LangChain et LlamaIndex | Chatbot connecté à des PDF |
| 9 | AI Engineering | Architecture · API REST et FastAPI · Intégration LLM et prompts · Structured Outputs · Function et Tool Calling · Erreurs, sécurité, monitoring | Application IA déployée |
| 10 | Agentic AI et MCP | Agents autonomes · Outils et mémoire · Planification · Multi-agents (LangGraph, CrewAI) · MCP · Serveur MCP · Agent connecté à SQL Server | Agent BI sur SQL Server via MCP |
| 11 | MLOps et Déploiement | Git et GitHub · Docker · MLflow et versioning · CI/CD · Déploiement cloud · Monitoring | Application IA complète en production |
| 12 | Projet final et Portfolio | Cadrage · Data Engineering · ML, LLM et RAG · Agent, MCP et API · Interface et déploiement · Soutenance | Projet professionnel complet |

Chaque chapitre est décrit dans `backend/content/curriculum.yaml` (titre, résumé, trois objectifs, durée). Les chapitres non rédigés sont publiés en brouillon : ils apparaissent dans le parcours avec leurs objectifs et deviennent accessibles dès leur publication.

## Volume cible par module

- au moins **10 exercices** (8 rédigés pour le seul chapitre 1) ;
- au moins **3 TP complets** (le gabarit en prévoit un par chapitre) ;
- **1 projet majeur** (déjà décrit pour les 12 modules, avec livrables et grille d'évaluation).

## Chapitre 1 du module 1 : contenu livré

- 12 sections rédigées, environ 8 h guidées et 3 h de projet ;
- 4 vidéos francophones vérifiées le 19 décembre 2026 (Machine Learnia, Kevin Degila) et 1 emplacement pour vidéo originale ;
- 2 programmes commentés ligne par ligne, 4 démonstrations et 24 blocs de code exécutables dans les leçons ;
- 8 exercices (3 faciles, 3 intermédiaires, 2 avancés) avec tests automatiques, 3 indices chacun et correction ligne par ligne ;
- quiz formatif (6 questions) et évaluation finale (12 questions) avec explications et renvoi vers la section à revoir ;
- TP « Analyse des ventes d'une épicerie fine » (7 étapes, corrigé) et mini-projet « Analyseur de performances commerciales » (corrigé de référence) ;
- 7 jeux de données CSV fictifs.
