---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## Recherche exacte en NumPy

Pour l'exemple, des « embeddings » synthétiques : chaque document appartient à un thème, et son vecteur est le vecteur du thème plus du bruit, puis normalisé. C'est la structure qu'ont les vrais embeddings : des groupes de textes proches.

```python-run
import numpy as np

rng = np.random.default_rng(0)
dimension, nb_themes, n = 64, 20, 20_000
themes = rng.normal(size=(nb_themes, dimension))
etiquettes = rng.integers(0, nb_themes, n)
vecteurs = themes[etiquettes] + rng.normal(scale=0.9, size=(n, dimension))
vecteurs /= np.linalg.norm(vecteurs, axis=1, keepdims=True)          # normalisation : produit scalaire = cosinus

question = themes[7] + rng.normal(scale=0.9, size=dimension)
question /= np.linalg.norm(question)
scores = vecteurs @ question                                         # 20 000 produits scalaires en une opération
meilleurs = np.argsort(-scores)[:5]
print("5 plus proches :", meilleurs.tolist())
print("scores        :", np.round(scores[meilleurs], 3).tolist())
print("thèmes        :", etiquettes[meilleurs].tolist())
print(f"Mémoire des vecteurs : {vecteurs.astype(np.float32).nbytes / 1e6:.1f} Mo")
```

La recherche exacte est un simple produit matrice-vecteur suivi d'un tri. Tous les voisins trouvés appartiennent au thème de la question. Pour les $k$ meilleurs parmi beaucoup, `np.argpartition` évite de tout trier.

## Cosinus, produit scalaire, distance

```python-run
import numpy as np

u = np.array([3.0, 4.0])
v = np.array([6.0, 8.5])
w = np.array([0.4, 0.3])
for nom, x in [("v", v), ("w", w)]:
    cos = u @ x / (np.linalg.norm(u) * np.linalg.norm(x))
    print(f"u·{nom} = {u @ x:6.2f} | cosinus = {cos:.3f} | distance = {np.linalg.norm(u - x):.2f}")
un, vn, wn = (x / np.linalg.norm(x) for x in (u, v, w))
print(f"Après normalisation : u·v = {un @ vn:.3f}, u·w = {un @ wn:.3f}, distances {np.linalg.norm(un - vn):.3f} et {np.linalg.norm(un - wn):.3f}")
```

Sans normalisation, le produit scalaire et la distance favorisent ou pénalisent les vecteurs selon leur **longueur** : `v`, presque de même direction que `u` (cosinus 1,000), est pourtant plus **loin** de `u` que `w` (5,41 contre 4,52), simplement parce qu'il est plus long ; à l'inverse, son produit scalaire est gonflé par cette longueur. Une fois normalisés, les trois mesures donnent le même classement. C'est pourquoi on normalise systématiquement.

## Filtrer par métadonnées

```python-run
import numpy as np

rng = np.random.default_rng(1)
n = 1_000
vecteurs = rng.normal(size=(n, 16))
vecteurs /= np.linalg.norm(vecteurs, axis=1, keepdims=True)
services = rng.choice(["RH", "finance", "juridique", "informatique"], n, p=[0.45, 0.3, 0.2, 0.05])
question = vecteurs[0] + 0.3 * rng.normal(size=16)
scores = vecteurs @ question

for service in ["RH", "informatique"]:
    masque = services == service
    pre = np.where(masque)[0][np.argsort(-scores[masque])[:5]]           # préfiltrage : filtrer, puis chercher
    top = np.argsort(-scores)[:5]
    post = [i for i in top if services[i] == service]                     # post-filtrage : chercher 5, puis filtrer
    print(f"{service:<13} préfiltrage : {len(pre)} résultats | post-filtrage : {len(post)} résultat(s)")
```

Le post-filtrage cherche d'abord les 5 plus proches **tous services confondus**, puis retire ceux qui ne correspondent pas : pour un service rare comme l'informatique (5 % des documents), il ne reste presque rien. Le préfiltrage donne toujours 5 résultats. Les bases vectorielles combinent les deux : elles intègrent le filtre au parcours de l'index, ou demandent davantage de candidats avant de filtrer.

## Le code réel : ChromaDB et FAISS

```python
import chromadb

client = chromadb.PersistentClient(path="./index_rh")                    # persistance sur disque
collection = client.get_or_create_collection("reglement", metadata={"hnsw:space": "cosine"})
collection.add(ids=["art5-1", "art7-2"],
               documents=["Le télétravail est possible deux jours par semaine.", "Les repas d'affaires sont plafonnés à 35 euros."],
               metadatas=[{"article": 5, "service": "RH"}, {"article": 7, "service": "finance"}])
resultats = collection.query(query_texts=["Combien de jours de télétravail ?"], n_results=2, where={"service": "RH"})
print(resultats["documents"], resultats["distances"])
```

```python
import faiss
import numpy as np

vecteurs = vecteurs.astype("float32")
index_exact = faiss.IndexFlatIP(vecteurs.shape[1])                       # produit scalaire exact
index_exact.add(vecteurs)

quantifieur = faiss.IndexFlatIP(vecteurs.shape[1])
index_ivf = faiss.IndexIVFFlat(quantifieur, vecteurs.shape[1], 100, faiss.METRIC_INNER_PRODUCT)
index_ivf.train(vecteurs)                                                 # k-means des 100 listes
index_ivf.add(vecteurs)
index_ivf.nprobe = 8                                                      # listes parcourues par recherche
scores, indices = index_ivf.search(question.reshape(1, -1).astype("float32"), 5)
```

ChromaDB calcule lui-même les embeddings (avec un modèle par défaut, ou celui qu'on lui fournit), stocke documents et métadonnées et accepte des filtres `where`. FAISS ne manipule que des vecteurs et des indices entiers : c'est à vous de conserver la correspondance avec les documents.
