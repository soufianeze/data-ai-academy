---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

L'écran de Pédalia, généré côté serveur dans ses quatre états, et un petit auditeur qui le contrôle.

```python-run
# Pédalia, étape 5 : une interface générée côté serveur et un déploiement vérifié.
import html
import re

SITUATION = {"Gare": (38, 41), "Mairie": (24, 22), "Plage": (21, 36), "Campus": (30, 18), "Parc": (26, 15)}      # stock, demande prévue
e = html.escape                                                            # tout texte venant d'ailleurs passe par ici


def statut(stock, prevu, marge=2):
    solde = stock - prevu
    if solde < 0:
        return "rupture", f"Manque {-solde}"
    return ("tendu", "Juste assez") if solde < marge else ("ok", f"{solde} de trop" if solde > 5 else "Suffisant")


def barre(stock, prevu, maximum):
    """Un petit graphique SVG : la barre montre le stock, le trait la demande prévue."""
    l = lambda v: round(200 * v / maximum)
    return (f'<svg viewBox="0 0 200 16" role="img" aria-label="{stock} vélos pour {prevu} demandés"><rect width="{l(stock)}" height="16" rx="3" class="stock"/>'
            f'<line x1="{l(prevu)}" x2="{l(prevu)}" y1="0" y2="16" class="prevu"/></svg>')


def page(etat, situation=None, message="", question="", reponse=None):
    """L'écran complet pour un état donné : 'pret', 'chargement', 'vide' ou 'erreur'."""
    if etat == "chargement":
        corps = '<p role="status">Chargement des prévisions…</p>'
    elif etat == "erreur":
        corps = f'<div role="alert"><p>Les prévisions sont indisponibles. {e(message)}</p><a href="/">Réessayer</a></div>'
    elif etat == "vide":
        corps = "<p>Aucune agence pour l'instant. Demandez à votre responsable de vous en attribuer une.</p>"
    else:
        maximum = max(max(v) for v in situation.values())
        lignes = ""
        for nom, (stock, prevu) in sorted(situation.items(), key=lambda x: x[1][0] - x[1][1]):      # le plus urgent en haut
            classe, texte = statut(stock, prevu)
            lignes += f'<tr><th scope="row">{e(nom)}</th><td>{stock}</td><td>{prevu}</td><td>{barre(stock, prevu, maximum)}</td><td><span class="{classe}">{texte}</span></td></tr>\n'
        corps = f'<table><caption>Vélos et demande prévue samedi</caption><thead><tr><th scope="col">Agence</th><th scope="col">Vélos</th><th scope="col">Demande</th><th scope="col">Comparaison</th><th scope="col">Situation</th></tr></thead><tbody>\n{lignes}</tbody></table>'
    if reponse:
        corps += f'<section aria-live="polite"><h2>Réponse</h2><p>{e(reponse["texte"])}</p><p>Source : {e(reponse["source"])}</p></section>'
    return f"""<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Pédalia : préparer samedi</title></head>
<body><main><h1>Préparer samedi</h1>
{corps}
<form method="post" action="/question"><label for="q">Une question sur une procédure ?</label> <input id="q" name="q" value="{e(question)}" maxlength="500" required> <button>Demander</button></form>
</main></body></html>"""


def auditer(source):
    """Quelques contrôles automatiques d'accessibilité et de sécurité."""
    pb = []
    regles = [('<html lang="', "langue absente"), ('name="viewport"', "page non adaptée au mobile"), ("<title>", "titre absent"), ("<main", "zone principale absente")]
    pb += [message for motif, message in regles if motif not in source]
    if len(re.findall(r"<h1\b", source)) != 1:
        pb.append("il faut exactement un titre principal")
    pour = set(re.findall(r'<label for="([^"]+)"', source))
    pb += [f"champ sans étiquette : {i}" for i in re.findall(r'<input[^>]*\bid="([^"]+)"', source) if i not in pour]
    pb += ["image sans description"] * len(re.findall(r'<svg(?![^>]*aria-)[^>]*>|<img(?![^>]*alt=)[^>]*>', source))
    if re.search(r"<script|\bon\w+=\"|javascript:", source):
        pb.append("script inattendu dans la page")
    if re.search(r"sk-|cle-|Bearer ", source):
        pb.append("une clé est visible dans la page")
    return pb


# ---------------------------------------------------------------------------- les quatre états de l'écran
for etat, options in [("pret", {"situation": SITUATION}), ("chargement", {}), ("vide", {}), ("erreur", {"message": "Dernière mise à jour hier à 18 h."})]:
    source = page(etat, **options)
    print(f"{etat:<11} {len(source):>5} caractères, problèmes : {auditer(source) or 'aucun'}")

print("\nordre des agences :", re.findall(r'scope="row">([^<]+)', page("pret", SITUATION)))
print("situations        :", re.findall(r'<span class="\w+">([^<]+)', page("pret", SITUATION)))

# ---------------------------------------------------------------------------- un texte hostile reste du texte
piege = '"><script>alert(1)</script>'
source = page("pret", SITUATION, question=piege, reponse={"texte": "<b>5 euros</b>", "source": "retard"})
print("\npage avec un texte hostile :", auditer(source) or "aucun problème")
print(re.search(r'value="[^"]*"', source).group())
```

## Lecture guidée

1. **`statut`** transforme deux nombres en un mot et une phrase. Le mot sert à la couleur, la phrase au sens : on comprend sans voir la couleur.
2. **`barre`** dessine en SVG, sans bibliothèque. L'attribut `aria-label` donne les mêmes chiffres à un lecteur d'écran.
3. **`page`** traite les quatre états au même endroit : impossible d'en oublier un.
4. **Le tri** met le plus gros manque en haut : la Plage, avec 15 vélos de moins que la demande.
5. **`e`** échappe la question, la réponse et sa source. Un texte hostile reste visible, mais inoffensif.
6. **`auditer`** vérifie en une milliseconde ce que l'on oublie toujours. Il ne remplace pas un essai au clavier et sur un téléphone.
