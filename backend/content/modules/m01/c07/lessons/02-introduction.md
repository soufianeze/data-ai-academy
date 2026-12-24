---
title: Introduction théorique
kind: theorie
duration: 50
---

## 1. *Garbage in, garbage out*

Un modèle, un tableau de bord ou une étude ne valent jamais mieux que les données qui les alimentent. Une ville écrite de trois façons fausse un classement ; un prix stocké en texte bloque tout calcul ; une commande en double gonfle le chiffre d'affaires. Le nettoyage n'est pas une étape annexe : c'est la condition de toute analyse fiable.

Les problèmes rencontrés se rangent en six familles :

| Famille | Exemples |
|---|---|
| Types incorrects | `"1 250,50"` en texte, dates en texte, codes postaux lus comme des nombres (le zéro initial disparaît) |
| Valeurs manquantes | cellules vides, `"N/A"`, `"-"`, `0` ou `-999` utilisés comme marqueurs |
| Doublons | lignes identiques, même client saisi deux fois avec des variantes |
| Formats hétérogènes | `"Fès"`, `"FES"`, `" fes "` ; `"03/12/2026"`, `"2026-12-03"`, `"3 déc. 2026"` |
| Valeurs impossibles ou aberrantes | âge de 212 ans, prix négatif, surface de 3 m² pour une villa |
| Incohérences entre colonnes | date de livraison antérieure à la commande, total différent de quantité × prix |

## 2. La démarche : diagnostiquer avant de corriger

1. **Inspecter** : `info()`, `describe(include="all")`, `isna().sum()`, `duplicated().sum()`, `value_counts()` sur chaque colonne catégorielle.
2. **Documenter** chaque problème trouvé : colonne, nature, nombre de lignes touchées.
3. **Décider** d'une règle de traitement, en lien avec le métier : supprimer, corriger, imputer, signaler.
4. **Appliquer** les règles dans un pipeline de fonctions, jamais par des modifications manuelles dans un tableur.
5. **Vérifier** après nettoyage : les contrôles doivent passer (aucun doublon, types corrects, valeurs dans les bornes).
6. **Conserver les données brutes** intactes : le nettoyage produit un nouveau fichier.

```python-run
import io
import pandas as pd

brut = pd.read_csv(io.StringIO("""id,nom,ville,age,revenu,inscription
1,Sara Alami,Rabat,29,"12 500",2026-01-12
2,mehdi bennani,FES,,9800,12/02/2026
3,Ines Tazi, rabat ,34,N/A,2026-03-05
3,Ines Tazi, rabat ,34,N/A,2026-03-05
4,Karim Idrissi,Agadir,212,15000,2026-04-18
5,Salma Fassi,Fès,41,-1,2026-05-02
"""), dtype=str)
print(brut)
print(brut.dtypes)
print("Doublons exacts :", brut.duplicated().sum())
print(brut.isna().sum())
print(brut["ville"].value_counts())
```

Lire **toutes les colonnes en texte** (`dtype=str`) pour le diagnostic évite que pandas ne fasse des conversions silencieuses (zéros initiaux perdus, valeurs illisibles transformées en `NaN` sans qu'on le sache).

## 3. Corriger les types

```python-run
import pandas as pd

s = pd.Series(["12 500", "9800", "N/A", "15000", "-1", "1 250,50"])
nettoye = s.str.replace(" ", "", regex=False).str.replace(",", ".", regex=False)
nombres = pd.to_numeric(nettoye, errors="coerce")     # ce qui n'est pas un nombre devient NaN
print(nombres)
print("Valeurs illisibles :", s[nombres.isna()].tolist())

dates = pd.Series(["2026-01-12", "12/02/2026", "2026-03-05", "pas de date"])
iso = pd.to_datetime(dates, format="%Y-%m-%d", errors="coerce")
fr = pd.to_datetime(dates, format="%d/%m/%Y", errors="coerce")
print(iso.fillna(fr))                                  # on combine deux formats connus
```

`errors="coerce"` transforme les valeurs non convertibles en `NaN` (ou `NaT` pour les dates) au lieu de lever une erreur : on peut ensuite **compter et examiner** ces valeurs. Avec plusieurs formats de dates, on les essaie un par un, explicitement, plutôt que de laisser pandas deviner (le 12/02 peut être le 12 février ou le 2 décembre).

## 4. Valeurs manquantes : comprendre avant d'agir

Pourquoi une valeur manque-t-elle ? La réponse guide le traitement.

- **Totalement au hasard** : une panne de capteur. Supprimer ou imputer ne biaise pas l'analyse.
- **Liée à d'autres variables** : les clients en ligne ne renseignent pas leur âge. Imputer par groupe (par canal) est plus juste qu'une moyenne globale.
- **Liée à la valeur elle-même** : les hauts revenus refusent de répondre. Toute imputation simple sous-estime ; il faut le signaler.

| Stratégie | Quand l'utiliser |
|---|---|
| `dropna()` sur les lignes | peu de lignes touchées, valeur indispensable (identifiant, cible à prédire) |
| supprimer la colonne | colonne vide à plus de 50-60 % et peu utile |
| imputer une constante | catégorie « inconnu », zéro réellement signifiant |
| imputer médiane / mode | variable numérique / catégorielle, manquants peu nombreux |
| imputer par groupe | la valeur dépend d'une autre variable connue |
| interpoler | séries temporelles régulières |

```python-run
import numpy as np
import pandas as pd

df = pd.DataFrame({"canal": ["web", "web", "boutique", "boutique", "web", "boutique"],
                   "age": [24, np.nan, 52, 47, 31, np.nan]})
df["age_manquant"] = df["age"].isna()                     # on garde la trace de l'imputation
df["age_global"] = df["age"].fillna(df["age"].median())
df["age_par_canal"] = df["age"].fillna(df.groupby("canal")["age"].transform("median"))
print(df)
```

Créer une colonne indicatrice (`age_manquant`) préserve l'information « cette valeur était absente », souvent utile pour un modèle de Machine Learning.

## 5. Doublons

```python-run
import pandas as pd

clients = pd.DataFrame({"email": ["sara@mail.ma", "SARA@mail.ma ", "mehdi@mail.ma", "mehdi@mail.ma"],
                        "maj": pd.to_datetime(["2026-01-10", "2026-06-02", "2026-03-15", "2026-03-15"])})
print("Doublons exacts :", clients.duplicated().sum())
clients["cle"] = clients["email"].str.strip().str.lower()            # clé normalisée
print("Doublons sur la clé :", clients.duplicated("cle").sum())
dernier = clients.sort_values("maj").drop_duplicates("cle", keep="last")   # on garde la version la plus récente
print(dernier)
```

Les doublons « approximatifs » ne se voient qu'après normalisation d'une **clé** (e-mail en minuscules, téléphone sans espaces). Décidez explicitement quelle version garder (la première, la plus récente, la plus complète).

## 6. Valeurs aberrantes

Une valeur **impossible** (âge de 212 ans, prix négatif) est une erreur : on la corrige si l'on peut, sinon on la remplace par une valeur manquante. Une valeur **extrême mais possible** (un client qui achète pour 50 000 MAD) est une information : on la garde, mais on choisit des indicateurs robustes (médiane) et on la signale.

La règle de l'**écart interquartile** (IQR) repère les valeurs extrêmes : sont atypiques les valeurs situées à plus de 1,5 IQR sous le premier quartile ou au-dessus du troisième.

```python-run
import pandas as pd

paniers = pd.Series([180, 220, 195, 410, 205, 230, 190, 3900, 215, 240])
q1, q3 = paniers.quantile([0.25, 0.75])
iqr = q3 - q1
bas, haut = q1 - 1.5 * iqr, q3 + 1.5 * iqr
print(f"Q1={q1}, Q3={q3}, IQR={iqr}, bornes=[{bas}, {haut}]")
print("Valeurs atypiques :", paniers[(paniers < bas) | (paniers > haut)].tolist())
print("Moyenne :", paniers.mean(), "| médiane :", paniers.median())
print("Valeurs plafonnées :", paniers.clip(upper=haut).tolist())
```

## 7. Un pipeline reproductible

Chaque étape devient une fonction qui reçoit un DataFrame et en renvoie un nouveau ; `pipe` les enchaîne dans un ordre lisible.

```python-run
import pandas as pd

def normaliser_textes(df):
    df = df.copy()
    df["ville"] = df["ville"].str.strip().str.capitalize()
    return df

def convertir_types(df):
    return df.assign(age=pd.to_numeric(df["age"], errors="coerce"))

def supprimer_doublons(df):
    return df.drop_duplicates()

def valider_age(df):
    df = df.copy()
    df.loc[~df["age"].between(18, 100), "age"] = pd.NA
    return df

brut = pd.DataFrame({"ville": [" rabat", "Rabat", "FÈS", " rabat"], "age": ["29", "41", "212", "29"]})
propre = (brut.pipe(normaliser_textes)
              .pipe(convertir_types)
              .pipe(supprimer_doublons)
              .pipe(valider_age))
print(propre)
```

## À retenir

- Diagnostiquez d'abord, corrigez ensuite, vérifiez toujours, et ne modifiez jamais les données brutes.
- `to_numeric(..., errors="coerce")` et `to_datetime(..., format=..., errors="coerce")` rendent les erreurs visibles et comptables.
- Les valeurs manquantes se traitent selon leur cause ; gardez la trace des imputations.
- Les doublons approximatifs se détectent sur une clé normalisée.
- Une valeur impossible est une erreur ; une valeur extrême est une information.
- Un pipeline de fonctions (`pipe`) rend le nettoyage reproductible et relisible.
