---
title: Explications et exemples concrets
kind: explications
duration: 20
---

## Exemple 1 : lire une étape au format ReAct

```python-run
import re


def analyser(texte):
    final = re.search(r"Réponse finale\s*:\s*(.+)", texte)
    if final:
        return {"final": final.group(1).strip()}
    action = re.search(r"Pensée\s*:\s*(.+?)\s*Action\s*:\s*(\w+)\[(.*)\]", texte, re.S)
    if not action:
        return {"erreur": "format invalide"}
    return {"pensee": action.group(1).strip(), "outil": action.group(2), "argument": action.group(3)}


for sortie in ["Pensée : je cherche l'effectif.\nAction : chercher[salariés agence Lyon]",
               "Réponse finale : 120 milliers d'euros par salarié.",
               "Je pense que la réponse est 120.",
               "Pensée : je calcule. Action : calculer[4.2 * 1000 / 35]"]:
    print(f"{sortie[:45]!r:<50} → {analyser(sortie)}")
```

Le modèle ne respecte pas toujours le format. Le code ne plante pas : une sortie illisible devient une **observation d'erreur** qui rappelle le format attendu, et le modèle se corrige à l'étape suivante.

## Exemple 2 : une calculatrice sûre

```python-run
import ast
import operator

OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}


def calculer(expression):
    def ev(n):
        if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)):
            return n.value
        if isinstance(n, ast.BinOp) and type(n.op) in OPS:
            return OPS[type(n.op)](ev(n.left), ev(n.right))
        raise ValueError(f"élément interdit : {type(n).__name__}")
    return ev(ast.parse(expression, mode="eval").body)


for expr in ["3.6 * 1000 / 30", "(2.7 + 1.9) / 2", "__import__('os').getcwd()", "open('/etc/passwd').read()"]:
    try:
        print(f"{expr:<28} → {calculer(expr)}")
    except ValueError as e:
        print(f"{expr:<28} → refusé ({e})")
```

Un `eval(expression)` exécuterait **n'importe quel code** proposé par le modèle — ou par une injection. L'analyse de l'arbre syntaxique n'accepte que des nombres et quatre opérations : tout le reste est refusé avant d'être exécuté.

## Exemple 3 : un plan dont les étapes dépendent les unes des autres

```python-run
plan = [("chercher", "agence dirigée par {directeur}", "ville"),
        ("chercher", "chiffre d'affaires agence {ville}", "ca"),
        ("chercher", "salariés agence {ville}", "effectif"),
        ("calculer", "{ca} * 1000 / {effectif}", "resultat")]
resultats_simules = {"ville": "Lille", "ca": "3.6", "effectif": "30", "resultat": "120.0"}

variables = {"directeur": "Sarah Benali"}
for numero, (outil, gabarit, sortie) in enumerate(plan, 1):
    argument = gabarit.format(**variables)
    variables[sortie] = resultats_simules[sortie]
    print(f"étape {numero} : {outil}[{argument}] → {sortie} = {variables[sortie]}")
```

Chaque étape a un **gabarit** dont les trous sont remplis par les résultats des étapes précédentes. Le plan se lit d'un coup d'œil : un humain peut le **valider** avant toute exécution. Les étapes 2 et 3 ne dépendent que de l'étape 1 : elles pourraient s'exécuter en parallèle.
