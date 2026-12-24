---
title: Démonstrations pratiques
kind: demo
duration: 20
---

## Démonstration 1 : une page bâclée

On fait passer à l'auditeur une page écrite trop vite, puis on calcule le contraste de trois couleurs.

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


# ---------------------------------------------------------------------------- une page bâclée, vue par l'auditeur
baclee = """<html><head></head><body><h1>Pédalia</h1><h1>Samedi</h1><img src="carte.png">
<input id="q" placeholder="Votre question"><button onclick="envoyer()">OK</button><script>const CLE = "cle-agence-demo"</script></body></html>"""
for p in auditer(baclee):
    print("-", p)

# ---------------------------------------------------------------------------- le contraste des couleurs, calculé comme dans WCAG
def luminance(couleur):
    c = [int(couleur[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]

def contraste(a, b):
    x, y = sorted((luminance(a), luminance(b)), reverse=True)
    return (x + 0.05) / (y + 0.05)

print()
for nom, texte, fond in [("gris clair sur blanc", "#AAAAAA", "#FFFFFF"), ("orange sur blanc", "#E67E22", "#FFFFFF"), ("bleu nuit sur blanc", "#1B3A57", "#FFFFFF")]:
    c = contraste(texte, fond)
    print(f"{nom:<22} {c:5.1f}  {'lisible' if c >= 4.5 else 'insuffisant (4,5 minimum)'}")
```

Neuf défauts en deux lignes de HTML. Le plus grave est la clé écrite dans la page : n'importe quel visiteur peut la copier. Le plus fréquent est le texte gris clair, élégant sur votre écran et illisible sur un vidéoprojecteur.

## Démonstration 2 : contrôler la mise en ligne

Sept contrôles effectués comme le ferait un utilisateur, sur un site sain puis sur trois déploiements ratés.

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


# ---------------------------------------------------------------------------- vérifier la mise en ligne comme un utilisateur
class Site:
    """Un site simulé ; 'defauts' reproduit les oublis classiques d'un premier déploiement."""
    def __init__(self, defauts=()):
        self.defauts = set(defauts)
    def appeler(self, chemin, avec_cle=False):
        if chemin == "/sante":
            return 200, '{"etat": "ok", "version": "%s"}' % ("1.0.0" if "ancienne version" in self.defauts else "1.1.0")
        if chemin == "/":
            return 200, page("erreur") if "données absentes" in self.defauts else page("pret", SITUATION)
        if chemin == "/previsions":
            return (200, "{}") if avec_cle or "api ouverte" in self.defauts else (401, "{}")
        return (200, "Traceback (most recent call last)") if "mode débogage" in self.defauts else (404, "introuvable")

def verifier(site, version):
    code, corps = site.appeler("/sante")
    accueil = site.appeler("/")[1]
    return {"le service répond": code == 200, "bonne version": f'"{version}"' in corps, "l'écran affiche des données": accueil.count("<tr>") > 1,
            "page sans défaut": not auditer(accueil), "API protégée": site.appeler("/previsions")[0] == 401, "API utilisable": site.appeler("/previsions", True)[0] == 200,
            "erreurs discrètes": "Traceback" not in site.appeler("/nimporte-quoi")[1]}

for defauts in ((), ("ancienne version",), ("données absentes",), ("api ouverte", "mode débogage")):
    r = verifier(Site(defauts), "1.1.0")
    rates = [k for k, v in r.items() if not v]
    print(f"{', '.join(defauts) or 'aucun défaut':<28} → {'EN LIGNE' if not rates else 'RETOUR ARRIÈRE : ' + ', '.join(rates)}")
```

- « Ancienne version » : le déploiement a « réussi », mais l'ancien conteneur répond encore. Sans numéro de version dans `/sante`, personne ne le verrait.
- « Données absentes » : le service répond 200, l'écran existe, et il est inutile. Un contrôle limité au code HTTP l'aurait accepté.
- « API ouverte » : un oubli invisible à l'usage, donc à tester explicitement.
