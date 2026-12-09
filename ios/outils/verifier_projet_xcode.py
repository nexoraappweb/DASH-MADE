"""Vérificateur autonome (bibliothèque standard) d'un project.pbxproj : syntaxe OpenStep, références, cohérence."""
import re, sys, os

class Lecteur:
    def __init__(self, t): self.t, self.i = t, 0
    def blancs(self):
        t = self.t
        while self.i < len(t):
            if t[self.i].isspace(): self.i += 1
            elif t.startswith("/*", self.i):
                j = t.find("*/", self.i + 2)
                if j < 0: raise SyntaxError("commentaire non fermé")
                self.i = j + 2
            elif t.startswith("//", self.i):
                j = t.find("\n", self.i); self.i = len(t) if j < 0 else j + 1
            else: break
    def car(self, c):
        self.blancs()
        if not self.t.startswith(c, self.i):
            ligne = self.t.count("\n", 0, self.i) + 1
            raise SyntaxError(f"attendu {c!r} ligne {ligne}, trouvé {self.t[self.i:self.i+30]!r}")
        self.i += len(c)
    def valeur(self):
        self.blancs(); c = self.t[self.i]
        if c == "{":
            self.i += 1; d = {}
            while True:
                self.blancs()
                if self.t[self.i] == "}": self.i += 1; return d
                k = self.chaine()
                if k in d: raise SyntaxError(f"clé en double : {k}")
                self.car("="); d[k] = self.valeur(); self.car(";")
        if c == "(":
            self.i += 1; l = []
            while True:
                self.blancs()
                if self.t[self.i] == ")": self.i += 1; return l
                l.append(self.valeur()); self.blancs()
                if self.t[self.i] == ",": self.i += 1
                elif self.t[self.i] != ")": raise SyntaxError(f"',' ou ')' attendu près de {self.t[self.i:self.i+30]!r}")
        return self.chaine()
    def chaine(self):
        self.blancs(); t = self.t
        if t[self.i] == '"':
            j = self.i + 1; s = []
            while t[j] != '"':
                if t[j] == "\\": s.append(t[j + 1]); j += 2
                else: s.append(t[j]); j += 1
            self.i = j + 1; return "".join(s)
        m = re.compile(r"[A-Za-z0-9_$./:+-]+").match(t, self.i)
        if not m: raise SyntaxError(f"jeton invalide près de {t[self.i:self.i+30]!r}")
        self.i = m.end(); return m.group(0)

def verifier(chemin_proj):
    texte = open(os.path.join(chemin_proj, "project.pbxproj"), encoding="utf-8").read()
    assert texte.startswith("// !$*UTF8*$!"), "en-tête manquant"
    L = Lecteur(texte); racine = L.valeur(); L.blancs()
    assert L.i == len(texte), "contenu après la fin"
    objets = racine["objects"]; erreurs = []
    ids = set(objets)
    for i in ids:
        if not re.fullmatch(r"[0-9A-F]{24}", i): erreurs.append(f"identifiant non standard {i}")
    # toute valeur ressemblant à un identifiant doit exister
    def parcourir(v, chemin):
        if isinstance(v, dict):
            for k, x in v.items(): parcourir(x, chemin + "." + k)
        elif isinstance(v, list):
            for x in v: parcourir(x, chemin)
        elif isinstance(v, str) and re.fullmatch(r"[0-9A-F]{24}", v) and v not in ids:
            erreurs.append(f"référence inconnue {v} ({chemin})")
    parcourir(objets, "objects"); parcourir(racine["rootObject"], "rootObject")
    # isa connus et champs obligatoires
    requis = {
        "PBXBuildFile": [], "PBXContainerItemProxy": ["containerPortal", "proxyType", "remoteGlobalIDString"],
        "PBXCopyFilesBuildPhase": ["files", "dstSubfolderSpec"], "PBXFileReference": ["path", "sourceTree"],
        "PBXFileSystemSynchronizedRootGroup": ["path", "sourceTree"], "PBXFrameworksBuildPhase": ["files"],
        "PBXGroup": ["children", "sourceTree"], "PBXNativeTarget": ["buildConfigurationList", "buildPhases", "name", "productType", "productReference"],
        "PBXProject": ["buildConfigurationList", "mainGroup", "targets"], "PBXResourcesBuildPhase": ["files"],
        "PBXSourcesBuildPhase": ["files"], "PBXTargetDependency": ["target", "targetProxy"],
        "XCBuildConfiguration": ["buildSettings", "name"], "XCConfigurationList": ["buildConfigurations"],
        "XCLocalSwiftPackageReference": ["relativePath"], "XCSwiftPackageProductDependency": ["productName"],
    }
    for i, o in objets.items():
        isa = o.get("isa")
        if isa not in requis: erreurs.append(f"isa inconnu {isa} ({i})"); continue
        for champ in requis[isa]:
            if champ not in o: erreurs.append(f"{isa} {i} : champ {champ} manquant")
        if isa == "PBXBuildFile" and not ("fileRef" in o or "productRef" in o): erreurs.append(f"PBXBuildFile {i} vide")
    # chaque objet (sauf le projet) est référencé une fois au moins
    texte_refs = re.findall(r"[0-9A-F]{24}", texte)
    for i in ids:
        if texte_refs.count(i) < 2 and i != racine["rootObject"]: erreurs.append(f"objet orphelin {i} ({objets[i]['isa']})")
    # fichiers et dossiers sur le disque
    base = os.path.dirname(os.path.abspath(chemin_proj))
    def chemin_groupe(gid, parent=""):
        return parent
    for i, o in objets.items():
        if o["isa"] == "PBXFileSystemSynchronizedRootGroup" and not os.path.isdir(os.path.join(base, o["path"])):
            erreurs.append(f"dossier synchronisé absent : {o['path']}")
        if o["isa"] == "XCLocalSwiftPackageReference" and not os.path.isfile(os.path.join(base, o["relativePath"], "Package.swift")):
            erreurs.append(f"paquet local absent : {o['relativePath']}")
        if o["isa"] == "PBXGroup" and "path" in o:
            for e in o["children"]:
                f = objets[e]
                if f["isa"] == "PBXFileReference" and not os.path.isfile(os.path.join(base, o["path"], f["path"])):
                    erreurs.append(f"fichier absent : {o['path']}/{f['path']}")
        if o["isa"] == "XCBuildConfiguration":
            s = o["buildSettings"]
            for cle in ("INFOPLIST_FILE",):
                if cle in s and not os.path.isfile(os.path.join(base, s[cle])): erreurs.append(f"{cle} introuvable : {s[cle]}")
            if "CODE_SIGN_ENTITLEMENTS" in s:
                for m in ("OUI", "NON"):
                    p = s["CODE_SIGN_ENTITLEMENTS"].replace("$(DASHMADE_METEO)", m)
                    if not os.path.isfile(os.path.join(base, p)): erreurs.append(f"entitlements introuvables : {p}")
    # produits de paquet : doivent exister dans Package.swift
    paquet = open(os.path.join(base, "DashmadeKit", "Package.swift")).read()
    for i, o in objets.items():
        if o["isa"] == "XCSwiftPackageProductDependency" and f'.library(name: "{o["productName"]}"' not in paquet:
            erreurs.append(f"produit inconnu du paquet : {o['productName']}")
    # Info.plist et autres plist ne doivent pas être dans un dossier synchronisé (copie en double)
    for i, o in objets.items():
        if o["isa"] == "PBXFileSystemSynchronizedRootGroup":
            for d, _, fs in os.walk(os.path.join(base, o["path"])):
                for f in fs:
                    if f.endswith(("Info.plist", ".entitlements")): erreurs.append(f"{f} dans un dossier synchronisé")
    cibles = [objets[t]["name"] for t in objets[racine["rootObject"]]["targets"]]
    return erreurs, cibles, len(objets)

if __name__ == "__main__":
    erreurs, cibles, n = verifier(sys.argv[1])
    print(f"{n} objets, cibles : {', '.join(cibles)}")
    for e in erreurs: print("ERREUR :", e)
    print("OK" if not erreurs else f"{len(erreurs)} erreur(s)")
    sys.exit(1 if erreurs else 0)
