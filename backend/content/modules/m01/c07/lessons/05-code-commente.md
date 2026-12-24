---
title: Code source commenté ligne par ligne
kind: code
duration: 35
---

Deux programmes complets, commentés ligne par ligne. Lisez chaque commentaire, prédisez l'affichage, puis exécutez.

## Programme 1 : nettoyer un export de ventes de bout en bout

```python-run
import io                                                        # simuler un fichier
import numpy as np
import pandas as pd

brut = pd.read_csv(io.StringIO("""ref,date,magasin,quantite,prix
A1,2026-12-01,Rabat,3,45.0
A2,01/12/2026,rabat ,2,"85,0"
A3,2026-12-02,FÈS,,120
A3,2026-12-02,FÈS,,120
A4,2026-12-02,Agadir,-4,30
A5,2026-12-03,Agadir,5,N/A
A6,2026-12-35,Tanger,1,60
A7,2026-12-04,Fès,2,95.5
"""), dtype=str)                                                   # tout en texte pour le diagnostic
journal = []                                                      # chaque décision est tracée

avant = len(brut)
df = brut.drop_duplicates().copy()                                # 1. doublons exacts
journal.append(f"doublons supprimés : {avant - len(df)}")

df["magasin"] = df["magasin"].str.strip().str.capitalize()        # 2. textes
journal.append(f"magasins après normalisation : {sorted(df['magasin'].unique())}")

df["prix"] = pd.to_numeric(df["prix"].str.replace(",", "."), errors="coerce")   # 3. nombres
df["quantite"] = pd.to_numeric(df["quantite"], errors="coerce")

iso = pd.to_datetime(df["date"], format="%Y-%m-%d", errors="coerce")           # 4. dates, deux formats
df["date"] = iso.fillna(pd.to_datetime(df["date"], format="%d/%m/%Y", errors="coerce"))

df.loc[df["quantite"] <= 0, "quantite"] = np.nan                  # 5. valeur impossible -> manquante
inexploitables = df[df[["date", "quantite", "prix"]].isna().any(axis=1)]        # 6. lignes incomplètes
journal.append(f"lignes écartées : {inexploitables['ref'].tolist()}")
df = df.drop(inexploitables.index)

df["ca"] = df["quantite"] * df["prix"]                            # 7. colonne dérivée sur données propres
print(df)
print("\n".join(f"- {ligne}" for ligne in journal))
print(f"CA fiable : {df['ca'].sum():.2f} MAD sur {len(df)} lignes ({len(df) / avant:.0%} des lignes brutes)")
```

**Ce qu'il faut remarquer**

- Le **journal** documente chaque décision : un lecteur sait exactement ce qui a été retiré et pourquoi.
- Une quantité négative est transformée en valeur manquante, puis la ligne est écartée avec les autres lignes incomplètes : une seule règle de suppression, appliquée en un seul endroit.
- Le chiffre d'affaires n'est calculé qu'**après** le nettoyage.

## Programme 2 : une classe de pipeline avec contrôles

```python-run
import pandas as pd


class Pipeline:
    """Enchaîne des étapes de nettoyage et vérifie des contrôles à la fin."""

    def __init__(self, nom):
        self.nom = nom
        self.etapes = []                                          # (nom, fonction)
        self.controles = []                                       # (nom, fonction qui renvoie True si OK)

    def etape(self, fonction):                                    # utilisable comme décorateur
        self.etapes.append((fonction.__name__, fonction))
        return fonction

    def controle(self, fonction):
        self.controles.append((fonction.__name__, fonction))
        return fonction

    def executer(self, df):
        for nom, fonction in self.etapes:
            n = len(df)
            df = fonction(df)                                     # chaque étape renvoie un nouveau DataFrame
            print(f"[{self.nom}] {nom:<22} {n:>3} -> {len(df):>3} lignes")
        echecs = [nom for nom, test in self.controles if not test(df)]
        print("Contrôles :", "tous réussis" if not echecs else f"échecs {echecs}")
        return df


nettoyage = Pipeline("clients")


@nettoyage.etape
def normaliser_email(df):
    return df.assign(email=df["email"].str.strip().str.lower())


@nettoyage.etape
def dedoublonner(df):
    return df.sort_values("maj").drop_duplicates("email", keep="last")


@nettoyage.etape
def valider_age(df):
    return df[df["age"].between(18, 100)]


@nettoyage.controle
def emails_uniques(df):
    return df["email"].is_unique


@nettoyage.controle
def ages_valides(df):
    return df["age"].between(18, 100).all()


clients = pd.DataFrame({
    "email": ["sara@mail.ma", " SARA@mail.ma", "ines@mail.ma", "karim@mail.ma", "salma@mail.ma"],
    "age": [29, 29, 34, 212, 41],
    "maj": pd.to_datetime(["2026-01-01", "2026-06-01", "2026-02-01", "2026-03-01", "2026-04-01"]),
})
print(nettoyage.executer(clients))
```

**Ce qu'il faut remarquer**

- Les méthodes `etape` et `controle` servent de **décorateurs** : `@nettoyage.etape` enregistre la fonction dans le pipeline.
- Chaque étape affiche le nombre de lignes avant et après : on voit immédiatement quelle étape retire des données.
- Les contrôles finaux transforment les règles de qualité en tests automatiques.
