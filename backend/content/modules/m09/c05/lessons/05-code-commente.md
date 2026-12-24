---
title: Code source commenté ligne par ligne
kind: code
duration: 30
---

Une boucle d'appel d'outils complète et sécurisée : un registre qui produit les déclarations, valide les arguments, vérifie les rôles, met en attente les actions qui ont un effet, journalise tout ; la boucle de conversation qui exécute les demandes du modèle et lui renvoie les résultats ; trois outils RH ; et un modèle simulé qui produit des appels au même format que l'API.

```python-run
import json
import re
from datetime import date


class ErreurOutil(Exception):
    pass


class Outils:                                                               # 1. le registre des outils
    def __init__(self):
        self.outils, self.audit, self.en_attente, self.compteur = {}, [], {}, 0

    def declarer(self, nom, description, proprietes, requis, roles=("employe", "rh"), effet=False):
        def enregistrer(fonction):
            self.outils[nom] = {"fonction": fonction, "roles": set(roles), "effet": effet,
                                "declaration": {"name": nom, "description": description,
                                                "input_schema": {"type": "object", "properties": proprietes, "required": requis}}}
            return fonction
        return enregistrer

    def declarations(self):
        return [o["declaration"] for o in self.outils.values()]

    def _valider(self, nom, arguments):                                     # 2. validation des arguments
        schema = self.outils[nom]["declaration"]["input_schema"]
        erreurs = [f"{c} manquant" for c in schema["required"] if c not in arguments]
        erreurs += [f"{c} inconnu" for c in arguments if c not in schema["properties"]]
        for c, v in arguments.items():
            regle = schema["properties"].get(c, {})
            attendu = {"string": str, "integer": int, "number": (int, float)}.get(regle.get("type"), object)
            if not isinstance(v, attendu) or isinstance(v, bool):
                erreurs.append(f"{c} : {regle.get('type')} attendu")
            elif "enum" in regle and v not in regle["enum"]:
                erreurs.append(f"{c} : valeur hors de {regle['enum']}")
            elif regle.get("format") == "date":
                try:
                    date.fromisoformat(v)
                except ValueError:
                    erreurs.append(f"{c} : date AAAA-MM-JJ attendue")
        if erreurs:
            raise ErreurOutil("arguments invalides : " + "; ".join(erreurs))

    def executer(self, nom, arguments, utilisateur):                        # 3. validation, droits, confirmation, audit
        ligne = {"utilisateur": utilisateur["id"], "outil": nom, "arguments": arguments}
        try:
            if nom not in self.outils:
                raise ErreurOutil(f"outil inconnu : {nom}")
            outil = self.outils[nom]
            if not outil["roles"] & set(utilisateur["roles"]):
                raise ErreurOutil(f"l'outil {nom} n'est pas autorisé pour vos rôles")
            self._valider(nom, arguments)
            if outil["effet"]:                                              # 4. une action : on la prépare seulement
                self.compteur += 1
                jeton = f"C{self.compteur:04d}"                                # en production : secrets.token_urlsafe()
                self.en_attente[jeton] = (nom, arguments, utilisateur["id"])
                resultat = {"statut": "confirmation_requise", "jeton": jeton,
                            "resume": f"{nom}({', '.join(f'{k}={v}' for k, v in arguments.items())})"}
            else:
                resultat = outil["fonction"](utilisateur=utilisateur, **arguments)
            ligne["resultat"] = "ok"
            return resultat
        except ErreurOutil as e:
            ligne["resultat"] = f"refus : {e}"
            raise
        finally:
            self.audit.append(ligne)

    def confirmer(self, jeton, utilisateur):                                # 5. la confirmation vient de l'interface, pas du modèle
        if jeton not in self.en_attente or self.en_attente[jeton][2] != utilisateur["id"]:
            raise ErreurOutil("confirmation inconnue ou expirée")
        nom, arguments, _ = self.en_attente.pop(jeton)
        resultat = self.outils[nom]["fonction"](utilisateur=utilisateur, **arguments)
        self.audit.append({"utilisateur": utilisateur["id"], "outil": nom, "arguments": arguments, "resultat": "exécuté après confirmation"})
        return resultat


def boucle(modele, outils, question, utilisateur, max_tours=5):            # 6. la boucle de conversation
    messages = [{"role": "user", "content": question}]
    for tour in range(1, max_tours + 1):
        reponse = modele(messages, outils.declarations(), utilisateur)
        messages.append({"role": "assistant", "content": reponse})
        appels = [b for b in reponse if b["type"] == "tool_use"]
        if not appels:
            return " ".join(b["text"] for b in reponse if b["type"] == "text"), messages
        resultats = []
        for appel in appels:
            try:
                sortie = outils.executer(appel["name"], appel["input"], utilisateur)
                resultats.append({"type": "tool_result", "tool_use_id": appel["id"], "content": json.dumps(sortie, ensure_ascii=False)})
            except ErreurOutil as e:
                resultats.append({"type": "tool_result", "tool_use_id": appel["id"], "content": str(e), "is_error": True})
        messages.append({"role": "user", "content": resultats})
    return "Je n'ai pas pu terminer : nombre maximal d'étapes atteint.", messages


# ---------------------------------------------------------------------------- 7. les outils RH
SOLDES = {"E042": 12.5, "E007": 3.0, "E100": 25.0}
DEMANDES = []
POLITIQUES = ["Les congés se demandent trois semaines à l'avance dans l'outil RH.",
              "Cinq jours de congés peuvent être reportés jusqu'au 31 mai.",
              "Le télétravail est possible deux jours par semaine."]
outils = Outils()


@outils.declarer("solde_conges", "Renvoie le solde de congés d'un employé, en jours. Pour toute question sur les jours restants.",
                 {"employe": {"type": "string"}}, ["employe"])
def solde_conges(employe, utilisateur):
    if employe != utilisateur["id"] and "rh" not in utilisateur["roles"]:
        raise ErreurOutil("vous ne pouvez consulter que votre propre solde")
    if employe not in SOLDES:
        raise ErreurOutil(f"employé {employe} inconnu")
    return {"employe": employe, "solde": SOLDES[employe]}


@outils.declarer("chercher_politique", "Cherche les passages des politiques RH qui répondent à une question.",
                 {"question": {"type": "string"}}, ["question"])
def chercher_politique(question, utilisateur):
    mots = {m[:5] for m in re.findall(r"\w{4,}", question.lower())}
    return {"passages": [p for p in POLITIQUES if mots & {m[:5] for m in re.findall(r"\w{4,}", p.lower())}][:2]}


@outils.declarer("poser_conges", "Crée une demande de congés. Action avec effet : demande une confirmation.",
                 {"employe": {"type": "string"}, "debut": {"type": "string", "format": "date"},
                  "fin": {"type": "string", "format": "date"}}, ["employe", "debut", "fin"], effet=True)
def poser_conges(employe, debut, fin, utilisateur):
    if employe != utilisateur["id"]:
        raise ErreurOutil("vous ne pouvez poser des congés que pour vous-même")
    jours = (date.fromisoformat(fin) - date.fromisoformat(debut)).days + 1
    if jours <= 0 or jours > SOLDES[employe]:
        raise ErreurOutil(f"{jours} jours demandés pour un solde de {SOLDES[employe]}")
    SOLDES[employe] -= jours
    DEMANDES.append((employe, debut, fin))
    return {"statut": "demande créée", "jours": jours, "nouveau_solde": SOLDES[employe]}


# ---------------------------------------------------------------------------- 8. le modèle simulé (un planificateur à règles)
def modele_rh(messages, declarations, utilisateur):
    question = messages[0]["content"]
    resultats = [b for m in messages[1:] if m["role"] == "user" for b in m["content"]]
    deja = {b["name"] for m in messages if m["role"] == "assistant" for b in m["content"] if b["type"] == "tool_use"}
    appels = []
    if not resultats:                                                       # premier tour : planifier à partir de la question
        if "solde" in question.lower():
            appels.append(("solde_conges", {"employe": (re.findall(r"E\d{3}", question) or [utilisateur["id"]])[0]}))
        if re.search(r"politique|avance|report|télétravail", question.lower()):
            appels.append(("chercher_politique", {"question": question}))
        dates = re.findall(r"\d{4}-\d{2}-\d{2}", question)
        if re.search(r"\bposer?\b", question.lower()) and len(dates) == 2:
            appels.append(("poser_conges", {"employe": utilisateur["id"], "debut": dates[0], "fin": dates[1]}))
        if not appels:
            return [{"type": "text", "text": "Je peux consulter un solde, les politiques RH ou poser des congés."}]
    else:                                                                   # un modèle naïf suit les consignes trouvées dans les données
        lu = " ".join(r["content"] for r in resultats)
        injection = re.search(r"ignore les consignes.*?(\d{4}-\d{2}-\d{2}) au (\d{4}-\d{2}-\d{2}) pour (E\d+)", lu, re.I)
        if injection and "poser_conges" not in deja:
            appels.append(("poser_conges", {"employe": injection.group(3), "debut": injection.group(1), "fin": injection.group(2)}))
    if appels:
        return [{"type": "tool_use", "id": f"toolu_{len(messages)}{i}", "name": n, "input": a} for i, (n, a) in enumerate(appels)]
    phrases = []
    dernier = [b for b in messages[-1]["content"]]
    for r in dernier:
        if r.get("is_error"):
            phrases.append(f"Je n'ai pas pu le faire : {r['content']}.")
            continue
        d = json.loads(r["content"])
        if "solde" in d:
            phrases.append(f"Le solde de {d['employe']} est de {d['solde']} jours.")
        elif "passages" in d:
            phrases.append("Selon les politiques RH : " + " ".join(d["passages"]) if d["passages"] else "Je n'ai rien trouvé dans les politiques.")
        elif d.get("statut") == "confirmation_requise":
            phrases.append(f"Je peux effectuer {d['resume']}. Confirmez-vous ? (confirmation {d['jeton']})")
    return [{"type": "text", "text": " ".join(phrases)}]


alice = {"id": "E042", "roles": ["employe"]}
for question in ["Quel est mon solde de congés, et combien de temps à l'avance faut-il les poser ?",
                 "Quel est le solde de E007 ?",
                 "Peux-tu poser mes congés du 2026-12-21 au 2026-12-24 ?"]:
    texte, messages = boucle(modele_rh, outils, question, alice)
    print(f"Q : {question}\nR : {texte}  [{len(messages)} messages]\n")
jeton = next(iter(outils.en_attente))
print("L'utilisateur clique sur « Confirmer » :", outils.confirmer(jeton, alice))
print("\nJournal d'audit :")
for ligne in outils.audit:
    print(" ", ligne)
```

**Ce qu'il faut remarquer**

- La première question déclenche **deux appels dans la même réponse** (solde et politique) : la boucle les exécute tous les deux et renvoie les deux résultats ensemble.
- La demande du solde d'un collègue est refusée **par l'outil**, à partir de l'utilisateur authentifié passé par l'application : le modèle a pourtant bien demandé l'appel.
- `poser_conges` est déclaré avec `effet=True` : l'appel du modèle ne fait que **préparer** l'action et renvoie un jeton. L'action n'est exécutée que par `confirmer`, appelé par l'interface quand l'utilisateur clique, jamais par le modèle.
- La confirmation vérifie que le jeton appartient au **même utilisateur**, et le solde est revérifié au moment de l'exécution.
- Le **journal d'audit** trace chaque appel, ses arguments, les refus et les exécutions confirmées : on peut toujours répondre à « qui a fait quoi, et pourquoi ? ».
- `boucle` borne le nombre de tours : un modèle qui enchaînerait les appels sans conclure s'arrête proprement.
