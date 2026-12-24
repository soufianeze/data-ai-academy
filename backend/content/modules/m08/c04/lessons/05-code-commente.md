---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Un **découpeur récursif**, le plus utilisé en pratique (c'est le principe du `RecursiveCharacterTextSplitter` de LangChain), suivi de l'**enrichissement** des chunks. L'idée : couper d'abord aux frontières les plus fortes (paragraphes), et ne descendre aux lignes, aux phrases puis aux mots que pour les morceaux encore trop longs.

```python-run
import hashlib
import re

DOCUMENT = """# Règlement intérieur

## Titre I - Temps de travail

### Article 1 - Horaires
La durée du travail est fixée à 35 heures par semaine. Les plages fixes vont de 10 h à 12 h et de 14 h à 16 h. Les horaires variables sont enregistrés par badgeage.

### Article 2 - Congés
Chaque salarié acquiert 2,5 jours ouvrables de congés par mois. Les demandes sont déposées un mois à l'avance.

Le report des congés non pris est limité à cinq jours. Il doit être utilisé avant le 31 mars de l'année suivante, faute de quoi les jours sont perdus, sauf accord écrit du responsable des ressources humaines.

## Titre II - Frais

### Article 6 - Déplacements
Les frais de déplacement sont remboursés sur justificatifs transmis sous trente jours. Le train est obligatoire pour les trajets de moins de quatre heures. Les nuits d'hôtel sont plafonnées à 120 euros à Paris et à 90 euros en région.
"""


def decouper_recursif(texte, taille_max, separateurs=("\n\n", "\n", ". ", " ")):
    if len(texte) <= taille_max:                                           # 1. assez court : un seul morceau
        return [texte]
    separateur = next((s for s in separateurs if s in texte), "")          # 2. la frontière la plus forte présente
    if not separateur:
        return [texte[i:i + taille_max] for i in range(0, len(texte), taille_max)]
    garde = separateur.rstrip(" ")                                         # « . » reste attaché à sa phrase
    jointure = separateur[len(garde):] or separateur
    parties = texte.split(separateur)
    parties = [p + garde if i < len(parties) - 1 and garde.strip() else p for i, p in enumerate(parties)]
    morceaux, courant = [], ""
    for partie in parties:
        candidat = f"{courant}{jointure}{partie}" if courant else partie
        if len(candidat) <= taille_max:                                    # 3. regrouper tant que ça tient
            courant = candidat
        else:
            if courant:
                morceaux.append(courant)
            if len(partie) > taille_max:                                   # 4. trop long seul : descendre d'un niveau
                morceaux += decouper_recursif(partie, taille_max, separateurs[separateurs.index(separateur) + 1:])
                courant = ""
            else:
                courant = partie
    if courant:
        morceaux.append(courant)
    return [m.strip() for m in morceaux if m.strip()]


def sections(document):                                                    # 5. découper selon les titres Markdown
    chemin, contenu, resultat = {}, [], []
    for ligne in document.splitlines():
        titre = re.match(r"^(#+) (.*)", ligne)
        if titre:
            if "\n".join(contenu).strip():
                resultat.append((" > ".join(chemin[n] for n in sorted(chemin)), "\n".join(contenu).strip()))
            niveau = len(titre.group(1))
            chemin = {n: t for n, t in chemin.items() if n < niveau}
            chemin[niveau] = titre.group(2)
            contenu = []
        else:
            contenu.append(ligne)
    if "\n".join(contenu).strip():
        resultat.append((" > ".join(chemin[n] for n in sorted(chemin)), "\n".join(contenu).strip()))
    return resultat


chunks = []
for chemin, contenu in sections(DOCUMENT):
    for position, morceau in enumerate(decouper_recursif(contenu, taille_max=200)):
        chunks.append({
            "id": f"reglement-{len(chunks):03d}",
            "texte_indexe": f"{chemin}\n{morceau}",                        # 6. le chemin de section en tête du texte vectorisé
            "meta": {"source": "reglement.md", "section": chemin.split(" > ")[-1], "position": position,
                     "empreinte": hashlib.sha256(morceau.encode()).hexdigest()[:12]},   # 7. pour les mises à jour
        })

for c in chunks:
    print(f"{c['id']} | {len(c['texte_indexe']):>3} car. | {c['meta']['section']:<26} | {c['texte_indexe'].splitlines()[1][:60]}")
print(f"\nExemple complet :\n{chunks[3]['texte_indexe']}\n{chunks[3]['meta']}")
```

**Ce qu'il faut remarquer**

- Le découpage se fait **en deux temps** : d'abord selon la structure (les titres), puis récursivement à l'intérieur des sections trop longues. Une section courte reste entière.
- Le découpeur essaie les séparateurs du plus fort au plus faible : paragraphe, ligne, phrase, mot. L'article 2 est d'abord coupé entre ses deux **paragraphes**, puis son second paragraphe, trop long, entre ses **phrases** ; l'article 6 aussi. Aucun mot n'est coupé, et chaque phrase garde son point.
- La taille se mesure ici en caractères ; en production, on la mesure souvent en **jetons** avec le tokenizer du modèle d'embeddings (environ 4 caractères par jeton en français).
- Chaque chunk porte son **chemin de section** (« Règlement intérieur > Titre I - Temps de travail > Article 2 - Congés ») : le troisième morceau de l'article 2, « Il doit être utilisé avant le 31 mars… », ne dit pas de quoi il parle ; son chemin de section le rattache aux congés, et la recherche le retrouvera.
- L'**empreinte** du contenu permettra de savoir, à la prochaine ingestion, si le chunk a changé.
