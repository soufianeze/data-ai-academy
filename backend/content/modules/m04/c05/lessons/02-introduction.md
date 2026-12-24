---
title: Introduction théorique
kind: theorie
duration: 40
---

## 1. Un graphique répond à une question

Un bon graphique n'est pas « joli » : il permet de **répondre vite et juste** à une question. Avant de coder, formulez cette question. Elle détermine le type de graphique :

| Question | Graphique adapté | À éviter |
|---|---|---|
| **Comparer** des catégories | barres horizontales triées | camembert à 8 parts |
| Suivre une **évolution** | courbe (ligne) | barres pour 200 dates |
| Montrer une **distribution** | histogramme, boîte à moustaches, violon | moyenne seule |
| Étudier une **relation** | nuage de points, carte de chaleur | deux courbes sur deux axes |
| Montrer une **composition** | barres empilées, barres à 100 % ; camembert si 2 ou 3 parts | camembert 3D |
| Comparer de **nombreux groupes** | petits multiples | 15 courbes superposées |

## 2. Comment l'œil lit un graphique

Les recherches en perception (Cleveland et McGill) classent les **encodages visuels** du plus précis au moins précis :

1. **position** sur une échelle commune (points, barres alignées) ;
2. **longueur** (barres) ;
3. **angle**, pente ;
4. **aire** ;
5. **couleur** (intensité, teinte).

Conséquence : pour comparer des valeurs précisément, utilisez la position ou la longueur. Les angles d'un camembert et les aires de bulles sont lus de façon approximative ; la couleur sert à **distinguer** ou **mettre en évidence**, pas à mesurer finement.

## 3. Réduire le bruit, hiérarchiser l'information

Tout élément qui n'aide pas la lecture est du **bruit** : quadrillage appuyé, bordures, ombres, effets 3D, légendes éloignées des données. Les bonnes pratiques :

- **trier** les barres par valeur (sauf ordre naturel : mois, tranches d'âge) ;
- **étiqueter directement** les séries au bout des courbes plutôt qu'en légende ;
- **mettre en avant** la série importante (couleur vive) et passer les autres en gris ;
- écrire un **titre qui dit le message** (« Les ventes en ligne ont doublé en deux ans ») plutôt que de décrire les axes (« Ventes par canal et par année ») ;
- toujours indiquer **unités** et **source**.

## 4. La couleur

| Palette | Usage | Exemple |
|---|---|---|
| **Catégorielle** | distinguer des groupes sans ordre | `tab10` |
| **Séquentielle** | une grandeur ordonnée (du faible au fort) | `viridis`, `Blues` |
| **Divergente** | des écarts autour d'un point neutre (0, la moyenne) | `RdBu` |

Environ 8 % des hommes ont une forme de daltonisme : évitez d'opposer seulement le rouge et le vert, préférez des palettes conçues pour être lisibles (`viridis`, `cividis`) et doublez la couleur par une autre indication (étiquette, forme). Limitez-vous à 5 ou 6 couleurs catégorielles.

## 5. Les graphiques trompeurs

- **Axe des ordonnées tronqué** sur des barres : une barre représente une quantité par sa longueur, qui doit partir de zéro. (Pour une courbe, un axe ne partant pas de zéro est acceptable s'il est clairement indiqué.)
- **Double axe** : deux échelles choisies librement permettent de faire croiser n'importe quelles courbes et de suggérer un lien.
- **Aires et volumes** : doubler le rayon d'un cercle quadruple son aire.
- **3D** : la perspective déforme les longueurs et les angles.
- **Choix de la période** : commencer une courbe au point le plus bas exagère une hausse.

## 6. L'interactivité

Plotly Express produit en une ligne des graphiques interactifs (survol, zoom, filtres par légende, animation) :

```python
import plotly.express as px

df = px.data.gapminder()
fig = px.scatter(df.query("year == 2007"), x="gdpPercap", y="lifeExp", size="pop", color="continent",
                 hover_name="country", log_x=True, title="Richesse et espérance de vie en 2007")
fig.show()
```

L'interactivité est utile pour **explorer** et dans les **tableaux de bord** ; dans un rapport ou une présentation, un graphique statique bien annoté transmet mieux un message, car le lecteur ne survolera pas les points.

## À retenir

- Partir de la question : comparaison, évolution, distribution, relation, composition.
- Position et longueur avant angle, aire et couleur.
- Trier, étiqueter directement, mettre en avant l'essentiel, titre-message, unités et source.
- Palettes catégorielle, séquentielle ou divergente selon les données ; penser aux daltoniens.
- Barres à partir de zéro, se méfier des doubles axes, des aires et de la 3D.
- L'interactivité pour explorer, le statique annoté pour convaincre.
