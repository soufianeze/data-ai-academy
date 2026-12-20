---
title: Introduction théorique
kind: theorie
duration: 40
---

## 1. Pourquoi Python domine la data science

Python a été publié pour la première fois en 1991 par Guido van Rossum avec une idée directrice : un code doit se lire aussi facilement qu'il s'écrit. Trente ans plus tard, cette lisibilité en a fait la langue commune des data analysts, des data scientists et des ingénieurs IA, pour trois raisons.

- **Un écosystème complet.** Chaque étape du travail sur la donnée a sa bibliothèque de référence : NumPy pour le calcul numérique, pandas pour les tables, Matplotlib et Seaborn pour les graphiques, scikit-learn pour le Machine Learning, PyTorch et TensorFlow pour le Deep Learning, FastAPI pour exposer un modèle, LangChain ou LlamaIndex pour les applications à base de LLM. Vous les utiliserez toutes pendant ce bootcamp.
- **Un seul langage du prototype à la production.** Le même code peut vivre dans un notebook d'exploration, dans un pipeline de données planifié puis dans une API déployée.
- **Une communauté immense.** Documentation, tutoriels, réponses aux erreurs courantes : vous ne restez jamais bloqué longtemps.

Techniquement, Python est un langage **interprété**, à **typage dynamique** et **multi-paradigme** (procédural, orienté objet, fonctionnel). Ces trois termes sont expliqués dans la suite.

## 2. Comment Python exécute votre code

Quand vous lancez un programme, l'interpréteur (CPython, la version officielle) procède en deux temps :

1. il **compile** votre fichier source `.py` en *bytecode*, une suite d'instructions simples ;
2. sa **machine virtuelle** exécute ce bytecode, instruction après instruction, de haut en bas.

Il n'y a donc pas d'étape de compilation à lancer vous-même : on écrit, on exécute, on corrige. C'est ce que signifie « langage interprété ».

Vous rencontrerez trois façons d'exécuter du Python :

| Mode | Comment | Usage typique |
|---|---|---|
| Interactif (REPL) | taper `python` dans un terminal, puis une instruction par ligne | tester une idée en quelques secondes |
| Script | `python analyse_ventes.py` | traitements automatisés, pipelines |
| Notebook | cellules Jupyter exécutées une par une | exploration de données, rapports |

Dans cette plateforme, les blocs **Exécuter** utilisent Pyodide : le vrai interpréteur CPython compilé pour fonctionner dans votre navigateur. Rien à installer pour suivre ce chapitre.

```python-run
print("Bonjour depuis Python !")
print(2026 - 1991, "ans d'existence")
```

## 3. Installer son environnement de travail

Pour la suite du bootcamp, installez un environnement local :

1. **Python 3.12 ou plus récent** depuis python.org, ou la distribution Miniconda si vous préférez gérer vos environnements avec `conda`.
2. **Visual Studio Code** avec les extensions *Python* et *Jupyter*.
3. Un **environnement virtuel** par projet, pour isoler ses dépendances :

```bash
python -m venv .venv                 # crée l'environnement dans le dossier .venv
source .venv/bin/activate            # macOS / Linux
.venv\Scripts\activate               # Windows (PowerShell)
pip install numpy pandas matplotlib seaborn jupyter
```

> [!NOTE]
> Un environnement virtuel évite qu'une mise à jour de bibliothèque pour un projet casse un autre projet. C'est une habitude professionnelle à prendre dès maintenant.

## 4. Les règles de syntaxe

Python impose peu de règles, mais il les impose strictement.

- **Une instruction par ligne**, sans point-virgule final.
- **L'indentation définit les blocs.** Une ligne qui se termine par `:` (après `if`, `for`, `while`, `def`…) ouvre un bloc ; toutes les lignes du bloc sont décalées de **4 espaces**. Là où d'autres langages utilisent des accolades, Python utilise l'alignement.
- **Les commentaires** commencent par `#` et sont ignorés par l'interpréteur.
- **La casse compte** : `total`, `Total` et `TOTAL` sont trois noms différents.
- **Certains mots sont réservés** : `if`, `else`, `for`, `while`, `True`, `False`, `None`, `and`, `or`, `not`, `in`, `def`, `class`, `return`… Ils ne peuvent pas servir de noms de variables.

```python
temperature = 31                       # une instruction par ligne
if temperature > 30:                   # les deux-points ouvrent un bloc
    print("Il fait chaud")             # 4 espaces : cette ligne appartient au bloc
    print("Pensez à boire de l'eau")   # même bloc
print("Fin du programme")              # retour à la marge : hors du bloc, toujours exécuté
```

Le guide de style officiel, la **PEP 8**, fixe les conventions que tout le monde suit :

| Élément | Convention | Exemple |
|---|---|---|
| Variables et fonctions | minuscules séparées par `_` (*snake_case*) | `chiffre_affaires` |
| Constantes | majuscules | `TAUX_TVA = 0.20` |
| Classes | mots accolés avec majuscules (*CamelCase*) | `CompteClient` |

Tapez `import this` dans l'éditeur pour lire « The Zen of Python », les principes qui inspirent le langage.

## 5. Le modèle mental : des noms qui désignent des objets

En Python, **tout est objet** : un nombre, un texte, une liste. Une **variable** n'est pas une boîte qui contient une valeur, c'est un **nom** attaché à un objet.

```python
ventes = 1500          # crée l'objet entier 1500 et lui attache le nom « ventes »
ventes = ventes + 200  # crée un nouvel objet 1700 et y déplace le nom
```

Deux propriétés en découlent.

- **Typage dynamique** : le type appartient à l'objet, pas à la variable. Le même nom peut désigner un entier puis un texte. La fonction `type()` indique le type de l'objet désigné.
- **Typage fort** : Python ne convertit jamais en silence des types incompatibles. `"3" + 4` provoque une erreur au lieu de deviner si vous vouliez `"34"` ou `7`.

```python-run
x = 42
print(type(x))
x = "quarante-deux"
print(type(x))
print("3" + str(4), int("3") + 4)
```

Enfin, certains objets sont **immuables** (on ne peut pas les modifier : `int`, `float`, `str`, `bool`, `tuple`) et d'autres **mutables** (`list`, `dict`, `set`). Conséquence importante : si deux noms désignent la même liste, une modification faite par l'un est visible par l'autre.

```python-run
panier = ["pain", "lait"]
meme_panier = panier            # deux noms, une seule liste
meme_panier.append("beurre")    # on modifie la liste via le second nom
print(panier)                   # la modification est visible via le premier
```

## 6. Expressions, opérateurs et priorités

Une **expression** produit une valeur (`prix * quantite`), une **instruction** réalise une action (`total = prix * quantite`).

| Famille | Opérateurs | Exemple | Résultat |
|---|---|---|---|
| Arithmétiques | `+ - * /` | `7 / 2` | `3.5` (toujours un `float`) |
| Division entière et reste | `//` `%` | `7 // 2`, `7 % 2` | `3`, `1` |
| Puissance | `**` | `2 ** 10` | `1024` |
| Comparaison | `== != < <= > >=` | `5 >= 3` | `True` |
| Logiques | `and or not` | `True and not False` | `True` |
| Appartenance | `in`, `not in` | `"a" in "data"` | `True` |

Les priorités suivent celles des mathématiques : `**` d'abord, puis `* / // %`, puis `+ -`, puis les comparaisons, puis `not`, `and` et `or`. En cas de doute, ajoutez des parenthèses : elles rendent aussi le code plus lisible.

```python-run
print(2 + 3 * 4 ** 2)      # 4**2 = 16, puis 3*16 = 48, puis 2+48
print((2 + 3) * 4 ** 2)    # les parenthèses changent l'ordre : 5*16
print(17 // 5, 17 % 5)     # 17 = 5 × 3 + 2
```

> [!IMPORTANT]
> `=` **affecte** une valeur à un nom, `==` **compare** deux valeurs. Les confondre est l'erreur la plus fréquente des débutants.
