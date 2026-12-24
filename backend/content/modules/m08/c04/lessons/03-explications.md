---
title: Explications et exemples concrets
kind: explications
duration: 35
---

## Nettoyer un texte extrait de PDF

Voici le texte de trois pages tel qu'un extracteur le renvoie : en-tête et pied de page répétés, numéros de page, mots coupés en fin de ligne, lignes coupées au milieu des phrases.

```python-run
import re
from collections import Counter

pages = [
    "ACME SAS - Règlement intérieur\nArticle 1 - Horaires\nLa durée du travail est fixée à 35 heures par se-\nmaine. Les plages fixes vont de 10 h à 12 h\net de 14 h à 16 h.\nVersion 2026 - Page 1",
    "ACME SAS - Règlement intérieur\nArticle 2 - Congés\nLes demandes de congés sont dépo-\nsées un mois à l'avance dans l'outil de ges-\ntion des temps.\nVersion 2026 - Page 2",
    "ACME SAS - Règlement intérieur\nArticle 3 - Télétravail\nLe télétravail est possible deux jours\npar semaine après la période d'essai.\nVersion 2026 - Page 3",
]


def lignes_repetees(pages, seuil=0.6):
    compte = Counter()
    for p in pages:
        lignes = {re.sub(r"\d+", "#", l.strip()) for l in p.splitlines()}      # « Page 1 » et « Page 2 » deviennent identiques
        compte.update(lignes)
    return {l for l, n in compte.items() if n >= seuil * len(pages)}


def nettoyer(page, repetees):
    lignes = [l for l in page.splitlines() if re.sub(r"\d+", "#", l.strip()) not in repetees]
    sortie = []
    for ligne in lignes:
        titre = ligne.startswith("Article")
        if sortie and sortie[-1].endswith("-") and not titre:          # recoller une césure
            sortie[-1] = sortie[-1][:-1] + ligne.strip()
        elif sortie and not titre and not sortie[-1].startswith("Article") and not sortie[-1].endswith((".", ":")):
            sortie[-1] += " " + ligne.strip()                           # recoller une phrase coupée
        else:
            sortie.append(ligne.strip())                                # un titre ou une nouvelle phrase
    return "\n".join(sortie)


repetees = lignes_repetees(pages)
print("Lignes répétées détectées :", sorted(repetees))
for numero, page in enumerate(pages, start=1):
    print(f"\n[page {numero}]\n{nettoyer(page, repetees)}")
```

Les lignes présentes sur au moins 60 % des pages, une fois les chiffres masqués, sont des en-têtes ou des pieds de page : on les retire. Les césures sont recollées (« semaine », « déposées », « gestion »), et les retours à la ligne qui coupent une phrase sont remplacés par des espaces ; les titres d'articles restent sur leur propre ligne, pour servir au découpage selon la structure. La page d'origine est conservée pour les citations.

## Taille fixe ou respect des phrases

```python-run
texte = ("Le télétravail est possible deux jours par semaine après la période d'essai. "
         "Une allocation de 2,50 euros est versée par jour télétravaillé. "
         "Elle est plafonnée à 40 euros par mois. "
         "Le salarié télétravaille depuis son domicile déclaré.")


def taille_fixe(texte, taille, chevauchement=0):
    pas = taille - chevauchement
    return [texte[i:i + taille] for i in range(0, len(texte), pas) if texte[i:i + taille].strip()]


for c in taille_fixe(texte, 90):
    print(f"| {c}")
print()
for c in taille_fixe(texte, 90, chevauchement=30):
    print(f"| {c}")
```

Le découpage à taille fixe coupe les mots et les phrases : le mot « allocation » est coupé en deux (« allocatio » / « n »), et le montant de 2,50 euros se retrouve dans un chunk qui ne dit plus de quoi il s'agit : une recherche sur le montant de l'allocation risque de le manquer. Le **chevauchement** répète la fin du chunk précédent au début du suivant : l'information coupée existe au moins une fois entière, au prix de plus de chunks.

## Le chemin de section en tête du chunk

```python-run
from sklearn.feature_extraction.text import TfidfVectorizer

chunks = [
    {"section": "Article 4 - Arrêt maladie", "texte": "Ce délai est porté à 60 jours après un an d'ancienneté."},
    {"section": "Article 6 - Frais de déplacement", "texte": "Les justificatifs sont transmis sous trente jours."},
    {"section": "Article 9 - Matériel", "texte": "Toute perte est déclarée au support sous 24 heures."},
]
question = "Combien de temps le salaire est-il maintenu en cas d'arrêt maladie ?"
for avec_titre in [False, True]:
    textes = [(f"{c['section']}. " if avec_titre else "") + c["texte"] for c in chunks]
    v = TfidfVectorizer().fit(textes + [question])
    scores = (v.transform(textes) @ v.transform([question]).T).toarray().ravel()
    print(f"{'avec' if avec_titre else 'sans'} titre : meilleur chunk = {chunks[scores.argmax()]['section']} (scores {scores.round(2).tolist()})")
```

Sans son titre, le premier chunk ne contient ni « arrêt » ni « maladie » : il n'obtient que 0,04, à égalité avec un chunk sans rapport, grâce au seul mot « est ». Ajouter le chemin de section au texte vectorisé (en le gardant aussi en métadonnée) suffit à le retrouver. C'est l'un des enrichissements les plus rentables.

## L'extraction réelle

```python
import pdfplumber

with pdfplumber.open("bareme.pdf") as pdf:
    for numero, page in enumerate(pdf.pages, start=1):
        texte = page.extract_text()
        for tableau in page.extract_tables():
            entete, *lignes = tableau
            for ligne in lignes:                                   # une ligne de tableau → une phrase autonome
                print(f"page {numero} : " + " ; ".join(f"{e} = {v}" for e, v in zip(entete, ligne)))
```

```python
import pytesseract
from pdf2image import convert_from_path

images = convert_from_path("courrier_scanne.pdf", dpi=300)
texte = "\n".join(pytesseract.image_to_string(image, lang="fra") for image in images)
```

Transformer chaque **ligne de tableau** en phrase (« Catégorie = Cadre ; Plafond = 120 € ») la rend compréhensible une fois isolée dans un chunk. L'**OCR** a besoin d'une bonne résolution (300 dpi) et de la langue du document.
