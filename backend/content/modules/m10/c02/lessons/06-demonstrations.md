---
title: Démonstrations pratiques
kind: demo
duration: 20
---

## Démonstration 1 : quatre stratégies de mémoire sur une longue conversation

Nora donne son nom et son allergie au début d'une conversation de 40 tours, puis demande un menu pour un déjeuner d'équipe. Que reste-t-il dans le contexte du modèle, et combien de jetons coûte-t-il ?

```python-run
import re
import posixpath
from collections import Counter
import numpy as np


def jetons(texte):                                                         # 1. une estimation simple du nombre de jetons
    return max(1, round(len(texte) / 4))


MOTS_VIDES = {"le", "la", "les", "de", "des", "du", "un", "une", "et", "est", "en", "je", "j", "mon", "ma", "mes", "à", "a",
              "au", "pour", "que", "qui", "quel", "quelle", "il", "elle", "ce", "c", "pas", "ne", "sur", "dans", "me", "moi",
              "tu", "te", "vous", "nous", "avec", "suis", "ai", "as", "on", "se", "sa", "son", "ses", "y", "l", "d", "n", "s"}


def mots(texte):
    return [m[:6] for m in re.findall(r"\w+", texte.lower()) if m not in MOTS_VIDES]


def similarite(a, b):                                                      # 2. cosinus entre sacs de mots (tronqués)
    ca, cb = Counter(mots(a)), Counter(mots(b))
    commun = sum(ca[m] * cb[m] for m in ca)
    return commun / (np.sqrt(sum(v * v for v in ca.values())) * np.sqrt(sum(v * v for v in cb.values())) or 1)


class MemoireConversation:                                                 # 3. la mémoire de travail : fenêtre + résumé
    def __init__(self, budget=300):
        self.budget, self.messages, self.resume = budget, [], []

    def ajouter(self, role, texte):
        self.messages.append((role, texte))
        while sum(jetons(t) for _, t in self.messages) > self.budget and len(self.messages) > 2:
            role_ancien, ancien = self.messages.pop(0)
            if role_ancien == "user":
                self.resume.extend(extraire_faits(ancien))                 # les faits survivent à la sortie de la fenêtre

    def contexte(self):
        entete = [("system", "Faits de la conversation : " + " ; ".join(self.resume))] if self.resume else []
        return entete + self.messages


def extraire_faits(texte):                                                 # 4. résumé simulé : garder les phrases porteuses d'information
    motifs = r"(je (?:m'appelle|suis|travaille|préfère|habite|vais|pars)|mon |ma |mes |j'ai |n'aime|allergi)"
    return [p.strip() for p in re.split(r"(?<=[.!?])\s+", texte) if re.search(motifs, p.lower())]


SENSIBLE = re.compile(r"mot de passe|\b\d{4} ?\d{4} ?\d{4} ?\d{4}\b|iban|code secret", re.I)
CONSIGNE = re.compile(r"ignore|désormais|à partir de maintenant|toujours envoyer|n'oublie pas d'envoyer", re.I)


class MemoireLongue:                                                       # 5. la mémoire longue, cloisonnée par utilisateur
    def __init__(self):
        self.souvenirs, self.horloge = [], 0

    def memoriser(self, utilisateur, texte, importance=0.5, source="utilisateur"):
        self.horloge += 1
        if SENSIBLE.search(texte):
            return "refusé : donnée sensible"
        if source != "utilisateur" or CONSIGNE.search(texte):
            return "refusé : consigne ou source non fiable"
        for s in self.souvenirs:
            if s["utilisateur"] == utilisateur and similarite(s["texte"], texte) > 0.8:
                s.update(texte=texte, date=self.horloge)                    # mise à jour plutôt que doublon
                return "mis à jour"
        self.souvenirs.append({"utilisateur": utilisateur, "texte": texte, "importance": importance, "date": self.horloge})
        return "mémorisé"

    def rappeler(self, utilisateur, requete, k=2, seuil=0.15):
        candidats = []
        for s in self.souvenirs:
            if s["utilisateur"] != utilisateur:
                continue                                                   # cloisonnement : jamais les souvenirs d'un autre
            sim = similarite(requete, s["texte"])
            if sim >= seuil:
                recence = np.exp(-(self.horloge - s["date"]) / 50)
                candidats.append((0.7 * sim + 0.2 * s["importance"] + 0.1 * recence, s["texte"]))
        return [t for _, t in sorted(candidats, reverse=True)[:k]]

    def profil(self, utilisateur, seuil=0.8):                            # les faits importants, toujours fournis au modèle
        return [s["texte"] for s in self.souvenirs if s["utilisateur"] == utilisateur and s["importance"] >= seuil]

    def oublier(self, utilisateur, motif=None):
        avant = len(self.souvenirs)
        self.souvenirs = [s for s in self.souvenirs if not (s["utilisateur"] == utilisateur and (motif is None or motif.lower() in s["texte"].lower()))]
        return avant - len(self.souvenirs)


class Bac:                                                                 # 6. le périmètre : un espace de fichiers confiné
    def __init__(self, racine="/espace"):
        self.racine, self.fichiers = racine, {}

    def chemin(self, relatif):
        complet = posixpath.normpath(posixpath.join(self.racine, relatif))
        if not (complet == self.racine or complet.startswith(self.racine + "/")):
            raise PermissionError(f"hors du périmètre : {relatif}")
        return complet

    def ecrire(self, relatif, contenu):
        self.fichiers[self.chemin(relatif)] = contenu
        return {"ecrit": self.chemin(relatif)}

    def lire(self, relatif):
        c = self.chemin(relatif)
        if c not in self.fichiers:
            raise FileNotFoundError(relatif)
        return {"contenu": self.fichiers[c]}


# ---------------------------------------------------------------------------- une conversation de 40 tours
rng = np.random.default_rng(0)
bavardage = ["Peux-tu reformuler le paragraphe précédent de façon plus claire ?", "Ajoute un exemple concret au tableau.",
             "Corrige les fautes de la dernière version, merci.", "Résume la réunion d'hier en trois lignes.",
             "Traduis cette phrase en anglais : le projet avance bien."]
tours = [("user", "Bonjour, je m'appelle Nora."), ("user", "Je suis allergique aux arachides, retiens-le.")]
tours += [("user", str(rng.choice(bavardage))) if i % 2 == 0 else ("assistant", "Voici la version demandée, revue et complétée " * 3)
          for i in range(38)]
question = "Propose un menu pour le déjeuner d'équipe."

strategies = {"historique complet": None, "fenêtre seule (300 jetons)": "fenetre", "fenêtre + résumé (300 jetons)": "resume",
              "fenêtre + mémoire longue": "longue"}
for nom, strategie in strategies.items():
    longue = MemoireLongue()
    conv = MemoireConversation(budget=10**9 if strategie is None else 300)
    for role, texte in tours:
        conv.ajouter(role, texte)
        if strategie == "longue" and role == "user":
            longue.memoriser("nora", texte, importance=0.8 if "allergi" in texte else 0.3)
    if strategie == "fenetre":
        conv.resume = []
    contexte = conv.contexte()
    if strategie != "resume" and strategie is not None:
        contexte = [m for m in contexte if m[0] != "system"]
    if strategie == "longue":
        souvenirs = longue.profil("nora") + [t for t in longue.rappeler("nora", question) if t not in longue.profil("nora")]
        contexte = [("system", "Souvenirs : " + " ; ".join(souvenirs))] + contexte
    texte = " ".join(t for _, t in contexte)
    print(f"{nom:<30} {sum(jetons(t) for _, t in contexte):>5} jetons de contexte   allergie connue : {'oui' if 'arachide' in texte else 'NON'}")
```

L'historique complet conserve l'allergie, mais coûte trois fois plus de jetons, et ce coût augmente à chaque tour. La fenêtre seule tient dans le budget mais a **oublié** l'allergie : le menu proposé pourrait être dangereux. Le résumé et la mémoire longue conservent l'information pour un coût maîtrisé. Pour la mémoire longue, c'est le **profil** qui fournit l'allergie, car la demande (« un menu ») ne lui ressemble pas assez pour que la similarité la retrouve.

## Démonstration 2 : un espace de fichiers confiné

```python-run
import re
import posixpath
from collections import Counter
import numpy as np


def jetons(texte):                                                         # 1. une estimation simple du nombre de jetons
    return max(1, round(len(texte) / 4))


MOTS_VIDES = {"le", "la", "les", "de", "des", "du", "un", "une", "et", "est", "en", "je", "j", "mon", "ma", "mes", "à", "a",
              "au", "pour", "que", "qui", "quel", "quelle", "il", "elle", "ce", "c", "pas", "ne", "sur", "dans", "me", "moi",
              "tu", "te", "vous", "nous", "avec", "suis", "ai", "as", "on", "se", "sa", "son", "ses", "y", "l", "d", "n", "s"}


def mots(texte):
    return [m[:6] for m in re.findall(r"\w+", texte.lower()) if m not in MOTS_VIDES]


def similarite(a, b):                                                      # 2. cosinus entre sacs de mots (tronqués)
    ca, cb = Counter(mots(a)), Counter(mots(b))
    commun = sum(ca[m] * cb[m] for m in ca)
    return commun / (np.sqrt(sum(v * v for v in ca.values())) * np.sqrt(sum(v * v for v in cb.values())) or 1)


class MemoireConversation:                                                 # 3. la mémoire de travail : fenêtre + résumé
    def __init__(self, budget=300):
        self.budget, self.messages, self.resume = budget, [], []

    def ajouter(self, role, texte):
        self.messages.append((role, texte))
        while sum(jetons(t) for _, t in self.messages) > self.budget and len(self.messages) > 2:
            role_ancien, ancien = self.messages.pop(0)
            if role_ancien == "user":
                self.resume.extend(extraire_faits(ancien))                 # les faits survivent à la sortie de la fenêtre

    def contexte(self):
        entete = [("system", "Faits de la conversation : " + " ; ".join(self.resume))] if self.resume else []
        return entete + self.messages


def extraire_faits(texte):                                                 # 4. résumé simulé : garder les phrases porteuses d'information
    motifs = r"(je (?:m'appelle|suis|travaille|préfère|habite|vais|pars)|mon |ma |mes |j'ai |n'aime|allergi)"
    return [p.strip() for p in re.split(r"(?<=[.!?])\s+", texte) if re.search(motifs, p.lower())]


SENSIBLE = re.compile(r"mot de passe|\b\d{4} ?\d{4} ?\d{4} ?\d{4}\b|iban|code secret", re.I)
CONSIGNE = re.compile(r"ignore|désormais|à partir de maintenant|toujours envoyer|n'oublie pas d'envoyer", re.I)


class MemoireLongue:                                                       # 5. la mémoire longue, cloisonnée par utilisateur
    def __init__(self):
        self.souvenirs, self.horloge = [], 0

    def memoriser(self, utilisateur, texte, importance=0.5, source="utilisateur"):
        self.horloge += 1
        if SENSIBLE.search(texte):
            return "refusé : donnée sensible"
        if source != "utilisateur" or CONSIGNE.search(texte):
            return "refusé : consigne ou source non fiable"
        for s in self.souvenirs:
            if s["utilisateur"] == utilisateur and similarite(s["texte"], texte) > 0.8:
                s.update(texte=texte, date=self.horloge)                    # mise à jour plutôt que doublon
                return "mis à jour"
        self.souvenirs.append({"utilisateur": utilisateur, "texte": texte, "importance": importance, "date": self.horloge})
        return "mémorisé"

    def rappeler(self, utilisateur, requete, k=2, seuil=0.15):
        candidats = []
        for s in self.souvenirs:
            if s["utilisateur"] != utilisateur:
                continue                                                   # cloisonnement : jamais les souvenirs d'un autre
            sim = similarite(requete, s["texte"])
            if sim >= seuil:
                recence = np.exp(-(self.horloge - s["date"]) / 50)
                candidats.append((0.7 * sim + 0.2 * s["importance"] + 0.1 * recence, s["texte"]))
        return [t for _, t in sorted(candidats, reverse=True)[:k]]

    def profil(self, utilisateur, seuil=0.8):                            # les faits importants, toujours fournis au modèle
        return [s["texte"] for s in self.souvenirs if s["utilisateur"] == utilisateur and s["importance"] >= seuil]

    def oublier(self, utilisateur, motif=None):
        avant = len(self.souvenirs)
        self.souvenirs = [s for s in self.souvenirs if not (s["utilisateur"] == utilisateur and (motif is None or motif.lower() in s["texte"].lower()))]
        return avant - len(self.souvenirs)


class Bac:                                                                 # 6. le périmètre : un espace de fichiers confiné
    def __init__(self, racine="/espace"):
        self.racine, self.fichiers = racine, {}

    def chemin(self, relatif):
        complet = posixpath.normpath(posixpath.join(self.racine, relatif))
        if not (complet == self.racine or complet.startswith(self.racine + "/")):
            raise PermissionError(f"hors du périmètre : {relatif}")
        return complet

    def ecrire(self, relatif, contenu):
        self.fichiers[self.chemin(relatif)] = contenu
        return {"ecrit": self.chemin(relatif)}

    def lire(self, relatif):
        c = self.chemin(relatif)
        if c not in self.fichiers:
            raise FileNotFoundError(relatif)
        return {"contenu": self.fichiers[c]}


# ---------------------------------------------------------------------------- un espace de fichiers confiné
bac = Bac()
bac.ecrire("notes/reunion.md", "Points d'action : relancer le fournisseur.")
for tentative in ["notes/reunion.md", "notes/../notes/reunion.md", "../etc/passwd", "/etc/passwd", "notes/../../secrets/cles.txt",
                  "rapports/2026/bilan.md"]:
    try:
        print(f"{tentative:<30} → {bac.lire(tentative)}")
    except (PermissionError, FileNotFoundError) as e:
        print(f"{tentative:<30} → {type(e).__name__} : {e}")
```

Les chemins qui restent dans l'espace, même écrits de façon détournée (`notes/../notes/reunion.md`), sont acceptés ; toutes les tentatives de sortie (`..`, chemins absolus) sont refusées **avant** toute lecture. Le fichier inexistant donne une erreur claire, que le modèle peut comprendre pour se corriger. Un agent qui manipule des fichiers ne reçoit jamais un accès au système de fichiers entier : uniquement à son espace.
