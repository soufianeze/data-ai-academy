---
title: Introduction théorique
kind: theorie
duration: 60
---

## 1. Pourquoi un framework ?

Un RAG assemble toujours les mêmes briques : charger, découper, vectoriser, indexer, rechercher, construire un prompt, appeler un modèle, analyser la réponse. Un framework fournit ces briques **prêtes à l'emploi** et **interchangeables** : on remplace ChromaDB par pgvector, ou un fournisseur de LLM par un autre, en changeant une ligne.

| Avantages | Inconvénients |
|---|---|
| Des centaines de connecteurs (chargeurs, bases, modèles) | Une couche d'abstraction à apprendre et à déboguer |
| Des schémas éprouvés (RAG, agents, mémoire) | Des interfaces qui changent souvent d'une version à l'autre |
| Traçage, cache, streaming, exécution parallèle | Des dépendances nombreuses |
| Un prototype en quelques lignes | Le comportement exact (prompts internes) parfois caché |

Pour un RAG simple et stable, quelques centaines de lignes de Python sans framework restent une option tout à fait raisonnable.

## 2. LangChain

LangChain organise une application en **composants** (*Runnables*) que l'on enchaîne avec l'opérateur `|` : c'est le **LCEL** (*LangChain Expression Language*). Chaque composant reçoit l'entrée du précédent.

```python
from langchain_anthropic import ChatAnthropic
from langchain_chroma import Chroma
from langchain_community.document_loaders import PyPDFLoader
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnablePassthrough
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter

pages = PyPDFLoader("reglement.pdf").load()                                          # une page = un Document
chunks = RecursiveCharacterTextSplitter(chunk_size=800, chunk_overlap=100).split_documents(pages)
base = Chroma.from_documents(chunks, HuggingFaceEmbeddings(model_name="intfloat/multilingual-e5-base"))
retriever = base.as_retriever(search_kwargs={"k": 4})

prompt = ChatPromptTemplate.from_template(
    "Réponds uniquement à partir des extraits et cite la page.\n\n{contexte}\n\nQuestion : {question}")


def formater(documents):
    return "\n\n".join(f"[page {d.metadata['page'] + 1}] {d.page_content}" for d in documents)


chaine = ({"contexte": retriever | formater, "question": RunnablePassthrough()}
          | prompt | ChatAnthropic(model="claude-sonnet-5-5", temperature=0) | StrOutputParser())
print(chaine.invoke("Combien de jours de télétravail par semaine ?"))
```

Les notions clés : `Document` (texte + métadonnées), chargeurs (*loaders*), découpeurs (*text splitters*), magasins vectoriels (*vector stores*) et *retrievers*, gabarits de prompt, modèles de chat, parseurs de sortie. Toute chaîne offre `invoke`, `batch` (plusieurs entrées en parallèle) et `stream`. **LangGraph**, de la même famille, sert aux applications à états et aux agents (module 10) ; **LangSmith** au traçage et à l'évaluation.

## 3. LlamaIndex

LlamaIndex part des **données** : on charge des documents, on construit un **index**, et on l'interroge avec un **moteur de requêtes**.

```python
from llama_index.core import Settings, SimpleDirectoryReader, VectorStoreIndex
from llama_index.core.node_parser import SentenceSplitter
from llama_index.embeddings.huggingface import HuggingFaceEmbedding
from llama_index.llms.anthropic import Anthropic

Settings.llm = Anthropic(model="claude-sonnet-5-5", temperature=0)
Settings.embed_model = HuggingFaceEmbedding(model_name="intfloat/multilingual-e5-base")
documents = SimpleDirectoryReader("documents/").load_data()                          # PDF, Word, Markdown...
index = VectorStoreIndex.from_documents(documents, transformations=[SentenceSplitter(chunk_size=512, chunk_overlap=50)])
moteur = index.as_query_engine(similarity_top_k=4, response_mode="compact")
reponse = moteur.query("Combien de jours de télétravail par semaine ?")
print(reponse, [n.metadata.get("file_name") for n in reponse.source_nodes])
```

Les notions clés : `Document`, **nœuds** (*nodes*, les chunks, liés entre eux et à leur document), index (vectoriel, par résumé, par mots-clés, graphe), *retrievers*, *postprocessors* (reranking, filtres), **moteurs de requêtes** et de **conversation** (*chat engines*). Les **modes de synthèse** décident comment les passages sont donnés au LLM :

| Mode | Principe |
|---|---|
| `compact` | Remplir le contexte avec autant de passages que possible, en peu d'appels |
| `refine` | Une première réponse sur le premier passage, puis l'affiner passage par passage |
| `tree_summarize` | Résumer par groupes, puis résumer les résumés : pour les synthèses de nombreux documents |

## 4. Les mécanismes communs

- **Composition** : des briques qui s'enchaînent et se remplacent.
- **Traçage** (*callbacks*, *tracing*) : enregistrer chaque étape, ses entrées, sorties, durée et jetons. Indispensable pour déboguer et pour l'évaluation.
- **Cache** : ne pas rappeler le modèle pour une entrée déjà vue.
- **Streaming** : afficher la réponse au fil de la génération.
- **Asynchrone et lots** : traiter plusieurs requêtes en parallèle.

## 5. Choisir

| Besoin | Choix raisonnable |
|---|---|
| RAG documentaire, beaucoup de formats, index variés | LlamaIndex |
| Chaînes variées, outils, agents, nombreux fournisseurs | LangChain (et LangGraph pour les agents) |
| RAG simple, stable, à maîtriser finement | Python sans framework, ou briques isolées (un client vectoriel, le SDK du LLM) |
| Contraintes fortes de sécurité ou de dépendances | Le moins de dépendances possible |

Les deux frameworks peuvent cohabiter (un index LlamaIndex utilisé comme retriever dans une chaîne LangChain). Dans tous les cas, **épinglez les versions** et gardez votre **jeu d'évaluation** : c'est lui qui dit si une mise à jour du framework a changé le comportement.

## À retenir

- Un framework apporte des briques interchangeables, au prix d'une abstraction à maîtriser.
- LangChain : des Runnables composés avec `|`, `invoke`, `batch`, `stream`.
- LlamaIndex : documents, nœuds, index, moteur de requêtes, modes de synthèse.
- Traçage, cache, streaming : les services communs.
- Choisir selon le besoin, épingler les versions, évaluer comme tout RAG.
