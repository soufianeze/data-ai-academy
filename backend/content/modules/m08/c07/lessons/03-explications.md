---
title: Explications et exemples concrets
kind: explications
duration: 30
---

## Comment fonctionne l'opérateur `|`

Le cœur de LCEL tient en quelques lignes : un objet qui sait s'exécuter (`invoke`) et qui, avec `|`, produit un nouvel objet exécutant les deux à la suite.

```python-run
class Runnable:
    def __init__(self, fonction, nom=None):
        self.fonction, self.nom = fonction, nom or fonction.__name__

    def invoke(self, entree):
        return self.fonction(entree)

    def __or__(self, suivant):                                  # a | b
        suivant = suivant if isinstance(suivant, Runnable) else Runnable(suivant)
        return Runnable(lambda x: suivant.invoke(self.invoke(x)), f"{self.nom} | {suivant.nom}")

    def batch(self, entrees):
        return [self.invoke(e) for e in entrees]


nettoyer = Runnable(str.strip, "nettoyer")
minuscules = Runnable(str.lower, "minuscules")
chaine = nettoyer | minuscules | (lambda t: t.split())
print(chaine.nom)
print(chaine.invoke("   Combien de Jours de TÉLÉTRAVAIL ?  "))
print(chaine.batch(["  A b ", " C D"]))
```

Chaque étape reçoit la sortie de la précédente. Comme toutes les étapes ont la même interface, on peut en remplacer une sans toucher aux autres, et ajouter `batch` ou `stream` une fois pour toutes. LangChain ajoute la gestion des erreurs, le parallélisme, l'asynchrone et le traçage, mais le principe est celui-ci.

## Les dictionnaires parallèles

Dans une chaîne RAG, le prompt a besoin de **deux** entrées : le contexte (issu du retriever) et la question (telle quelle). LCEL l'écrit avec un dictionnaire de Runnables, exécutés sur la même entrée.

```python-run
class Runnable:
    def __init__(self, fonction):
        self.fonction = fonction

    def invoke(self, entree):
        return self.fonction(entree)

    def __or__(self, suivant):
        return Runnable(lambda x: as_runnable(suivant).invoke(self.invoke(x)))

    def __ror__(self, precedent):                               # dict | runnable
        return as_runnable(precedent) | self


def as_runnable(objet):
    if isinstance(objet, Runnable):
        return objet
    if isinstance(objet, dict):                                 # chaque valeur reçoit la même entrée
        return Runnable(lambda x: {cle: as_runnable(v).invoke(x) for cle, v in objet.items()})
    return Runnable(objet)


DOCS = {"télétravail": "Le télétravail est possible deux jours par semaine.", "repas": "Les repas sont plafonnés à 35 euros."}
retriever = Runnable(lambda q: [t for mot, t in DOCS.items() if mot in q.lower()])
passthrough = Runnable(lambda x: x)
prompt = Runnable(lambda d: f"Extraits : {d['contexte']}\nQuestion : {d['question']}")
chaine = {"contexte": retriever, "question": passthrough} | prompt
print(chaine.invoke("Combien de jours de télétravail ?"))
```

`{"contexte": retriever, "question": passthrough}` transforme une question en dictionnaire à deux clés, que le gabarit de prompt consomme. C'est exactement la forme de la chaîne LangChain de l'introduction (`RunnablePassthrough` y joue le rôle de `passthrough`).

## Le mode « refine » de LlamaIndex

```python-run
passages = ["Le télétravail est possible jusqu'à deux jours par semaine.",
            "Il est ouvert après la période d'essai.",
            "Une allocation de 2,50 euros est versée par jour télétravaillé."]


def llm_simule(consigne):                                      # un « LLM » qui ajoute les faits nouveaux à la réponse
    reponse, nouveau = consigne.split("|||")
    return (reponse + " " + nouveau).strip()


reponse = ""
for i, passage in enumerate(passages, start=1):                 # refine : un appel par passage
    reponse = llm_simule(f"{reponse}|||{passage}")
    print(f"après le passage {i} : {reponse}")
compact = llm_simule("|||" + " ".join(passages))                # compact : tous les passages en un appel
print(f"\ncompact, en 1 appel : {compact}")
print(f"refine, en {len(passages)} appels : même contenu, construit pas à pas")
```

`refine` appelle le modèle **une fois par passage** en lui demandant d'améliorer la réponse précédente : utile quand les passages ne tiennent pas ensemble dans le contexte, mais coûteux. `compact` met le plus de passages possible dans **un seul** appel : c'est le mode par défaut, le plus économique. Le choix du mode est un réglage de coût et de qualité, à évaluer comme les autres.
