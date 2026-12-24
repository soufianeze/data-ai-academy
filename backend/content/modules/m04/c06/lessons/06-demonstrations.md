---
title: Démonstrations pratiques
kind: demo
duration: 30
---

Trois démonstrations. Pour chacune : exécutez, observez, puis relevez le défi proposé.

## Démonstration 1 : la même donnée, deux histoires

```python-run
import matplotlib.pyplot as plt
import numpy as np

annees = np.arange(2015, 2026)
taux_chomage = np.array([9.7, 9.9, 10.2, 9.5, 9.2, 11.9, 12.3, 11.8, 13.3, 13.0, 12.6])
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 3.8))
ax1.plot(annees[-3:], taux_chomage[-3:], marker="o", color="#1f5fa8")
ax1.set_title("« Le chômage recule » (2023-2025)")
ax2.plot(annees, taux_chomage, marker="o", color="#c0392b")
ax2.set_title("« Le chômage reste au-dessus de son niveau d'avant 2020 »")
for ax in (ax1, ax2):
    ax.set_ylabel("taux (%)")
plt.tight_layout()
plt.show()
```

Le choix de la période change le message. Une communication honnête montre le **contexte** nécessaire à la décision, même s'il nuance l'histoire.

**Défi** : quelle période choisiriez-vous pour un rapport annuel ? Justifiez en une phrase.

## Démonstration 2 : guider l'attention par étapes

```python-run
import matplotlib.pyplot as plt
import numpy as np

mois = np.arange(1, 13)
satisfaction = np.array([7.8, 7.9, 7.7, 7.8, 6.4, 6.1, 6.3, 7.2, 7.6, 7.8, 7.9, 8.0])
fig, axes = plt.subplots(1, 3, figsize=(15, 3.5), sharey=True)
for etape, ax in enumerate(axes):
    ax.plot(mois, satisfaction, color="#b0b0b0" if etape else "#1f5fa8")
    if etape >= 1:
        ax.plot(mois[4:7], satisfaction[4:7], color="#c0392b", linewidth=3)
        ax.annotate("Nouveau logiciel de caisse", xy=(5, 6.4), xytext=(6.5, 7.6), arrowprops={"arrowstyle": "->"}, fontsize=8)
    if etape == 2:
        ax.plot(mois[7:], satisfaction[7:], color="#1f5fa8", linewidth=3)
        ax.annotate("Formation des équipes", xy=(8, 7.2), xytext=(8.5, 6.4), arrowprops={"arrowstyle": "->"}, fontsize=8)
    ax.set_title(["1. Une année presque stable…", "2. … sauf une chute en mai", "3. … corrigée par la formation"][etape], loc="left")
    ax.set_xticks(mois)
axes[0].set_ylabel("Satisfaction (sur 10)")
plt.tight_layout()
plt.show()
```

En présentation, on révèle le graphique **progressivement** (une diapositive par étape) : le public suit le raisonnement au lieu de chercher où regarder.

**Défi** : ajoutez une quatrième étape qui chiffre le coût de la baisse de satisfaction.

## Démonstration 3 : le tableau de chiffres devient une phrase

```python-run
import pandas as pd

agences = pd.DataFrame({"agence": ["Rabat", "Fès", "Oujda", "Meknès", "Kénitra"],
                        "dossiers": [1240, 980, 410, 650, 720], "delai_jours": [6.1, 9.8, 5.2, 6.4, 6.0]})
print(agences.to_string(index=False))
lente = agences.loc[agences["delai_jours"].idxmax()]
autres = agences.drop(lente.name)
moyenne_autres = (autres["delai_jours"] * autres["dossiers"]).sum() / autres["dossiers"].sum()
print()
print(f"Message : à {lente['agence']}, un dossier prend {lente['delai_jours']:.0f} jours, contre {moyenne_autres:.0f} "
      f"en moyenne ailleurs ; c'est {lente['dossiers'] / agences['dossiers'].sum():.0%} des dossiers du réseau.")
```

Le tableau oblige le lecteur à chercher ; la phrase lui donne la conclusion et son poids (près d'un quart des dossiers).

**Défi** : formulez une recommandation actionnable à partir de ce message.
