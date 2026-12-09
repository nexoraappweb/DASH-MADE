# DASHMADE v3 — Boutique web + application iPhone + widgets CarPlay

DASHMADE réunit trois éléments :
- une **boutique web** de créations CarPlay ;
- une **application iPhone native** (Swift, SwiftUI), pour créer ses propres styles ;
- de **vrais widgets WidgetKit**, affichables sur l'écran d'accueil CarPlay à partir d'iOS 26.

> **État en une phrase** : la boutique et la logique commune de l'app sont testées. L'application et les widgets sont écrits,
> mais **n'ont encore jamais été compilés dans Xcode ni essayés sur iPhone ou dans une voiture**. Le développement s'est fait
> sous Linux, sans Mac. Détail honnête : [`docs/RAPPORT-TESTS-V3.md`](docs/RAPPORT-TESTS-V3.md).

---

## Contenu du dossier

```text
DASHMADE-v3/
├── README.md                      ← ce fichier
├── docs/
│   ├── AUDIT-V3.md                ← audit avant développement + règles officielles d'Apple (CarPlay, WidgetKit, WeatherKit)
│   ├── INSTALLATION-IPHONE.md     ← ouvrir et compiler dans Xcode, installer sur l'iPhone, lancer les tests
│   ├── CARPLAY.md                 ← activer les widgets dans les réglages CarPlay, liste de vérification en voiture
│   ├── SUPABASE-APP.md            ← ce qui est prêt pour Supabase et ce qu'il faudra plus tard (rien d'exécuté)
│   └── RAPPORT-TESTS-V3.md        ← terminé / simulateur / iPhone réel / voiture / compte développeur
├── ios/
│   ├── Dashmade.xcodeproj         ← projet Xcode (3 cibles : DashmadeApp, DashmadeWidgets, DashmadeTests)
│   ├── Config/                    ← Dashmade.xcconfig (identifiant, équipe, météo), Info.plist, entitlements
│   ├── DashmadeApp/               ← l'application iPhone (SwiftUI)
│   ├── Widgets/                   ← l'extension WidgetKit : 4 widgets systemSmall (Photo, Horloge, Calendrier, Météo)
│   ├── DashmadeKit/               ← paquet Swift partagé par l'app et les widgets
│   │   ├── Sources/DashmadeKit/   ←   logique sans interface (testée sur Linux : 57 tests)
│   │   ├── Sources/DashmadeUI/    ←   vues SwiftUI communes et services Apple (calendrier, météo, photo)
│   │   └── Tests/                 ←   tests de la logique
│   ├── DashmadeTests/             ← tests de rendu et de photo (à lancer dans Xcode)
│   ├── project.yml                ← solution de repli : régénérer le projet avec XcodeGen
│   └── outils/                    ← scripts de génération et de vérification du projet Xcode
├── shared/
│   ├── modeles-widgets.json       ← SOURCE UNIQUE du catalogue de modèles (8 univers, 30 modèles)
│   ├── outils/                    ← vérification et recopie du catalogue vers l'app et la boutique, génération SQL
│   └── supabase/                  ← brouillons SQL NON EXÉCUTÉS (table modeles_widgets) + test local
└── website/                       ← la boutique web v2, conservée (voir website/README.md)
```

## Démarrer

| Je veux… | Où regarder |
|---|---|
| Compiler l'app sur mon Mac et l'installer sur mon iPhone | [`docs/INSTALLATION-IPHONE.md`](docs/INSTALLATION-IPHONE.md) |
| Afficher les widgets dans ma voiture | [`docs/CARPLAY.md`](docs/CARPLAY.md) |
| Lancer la boutique web | [`website/README.md`](website/README.md) : `cd website && python3 -m http.server 8000` |
| Savoir ce qui est vraiment terminé | [`docs/RAPPORT-TESTS-V3.md`](docs/RAPPORT-TESTS-V3.md) |
| Préparer Supabase pour l'app | [`docs/SUPABASE-APP.md`](docs/SUPABASE-APP.md) |

## L'application iPhone

L'app a quatre onglets :

- **Créer** :
  - galerie des modèles par univers : Noël, Hiver et neige, Personnages et thèmes, Fonds personnalisés, Horloges,
    Calendriers, Météo, Styles de la boutique ;
  - recherche dans les modèles.
- **Éditeur** :
  - aperçu en direct, en mode iPhone ou CarPlay, pour chacun des 4 widgets ;
  - import d'une photo : réduite, métadonnées et position GPS retirées ;
  - **recadrage** au doigt (glisser, pincer, curseur de zoom, grille) ;
  - présentation de la photo : pleine, cadre ou rond ;
  - titre, sous-titre et police (5 styles) ;
  - couleurs, avec un avertissement si le texte devient peu lisible ;
  - décor : neige, guirlande, étoiles, collines, aurore, sucre d'orge, paillettes ou néon ;
  - horloge : numérique, empilée, tuiles ou cadran, avec ou sans secondes ;
  - options du calendrier et de la météo.
- **Mes créations** : modifier, dupliquer et supprimer plusieurs créations, avec confirmation.
- **CarPlay** :
  - aperçu « fond retiré » ;
  - création par défaut pour chaque type de widget ;
  - sélection CarPlay ;
  - widgets installés signalés par iOS ;
  - guide d'activation et règles d'Apple.
- **Réglages** :
  - accès au calendrier ;
  - lieu météo (recherche de ville ou position actuelle) ;
  - attribution Apple Weather ;
  - confidentialité.

## Les widgets (CarPlay et écran d'accueil)

Il y a quatre widgets indépendants, tous configurables. Chacun affiche la création de votre choix.

| Widget | Données | Si la donnée manque |
|---|---|---|
| Photo | Votre photo recadrée (720 px) et le décor ; légende : heure, date ou titre. | « Photo à choisir dans DASHMADE » |
| Horloge | Heure **en direct**, affichée par le système. Aucune actualisation par minute. | — |
| Calendrier | Calendrier de l'iPhone (EventKit, avec votre autorisation). | « Autorisez le calendrier dans DASHMADE » / « Aucun événement à venir » |
| Météo | **Apple Weather (WeatherKit), données réelles uniquement.** | « Météo indisponible » et la raison. **Jamais de valeur inventée.** |

Les créations passent de l'app aux widgets par un **App Group** : un dossier partagé sur l'iPhone, sans serveur.

## Lien entre la boutique et l'app

- `shared/modeles-widgets.json` décrit les modèles une seule fois. `node shared/outils/verifier-catalogue.cjs` le vérifie,
  puis le recopie :
  - dans l'app (`ios/DashmadeKit/Sources/DashmadeKit/Resources/`) ;
  - dans la boutique (`website/js/modeles-widgets.js`).
- Huit modèles reprennent les styles des créations de la boutique. La fiche d'une création peut afficher
  « Widget CarPlay dans l'app DASHMADE ». Ce bloc est **masqué par défaut** : il faut mettre
  `appIphone.afficherModeles` à `true` dans `website/js/config.js` une fois l'app disponible.
- Le site reste un site : il **vend et présente**. L'app est un programme installé : elle **crée et affiche** les widgets.
  Le site ne peut pas installer de widget.

## Tests automatisés (relancés avant la livraison)

```bash
cd ios/DashmadeKit && swift test                      # 57/57 (Linux ou Mac)
node shared/outils/verifier-catalogue.cjs --verifier  # catalogue valide
cd website/tests && npm install && npm test           # 57/57 SQL/RLS + 147/147 navigateur
node shared/supabase/test-brouillon.cjs               # 13/13 (après npm install dans website/tests)
```

Les tests de rendu iOS (`ios/DashmadeTests`) se lancent dans Xcode (⌘U). **Ils n'ont pas encore été exécutés.**

## Engagements respectés

- Aucun commit, aucun push, aucune publication.
- Aucun projet Supabase créé, aucun SQL exécuté, aucune clé secrète dans le code (l'app refuse les clés secrètes).
- Aucune donnée supprimée ; la boutique v2 est conservée à l'identique, avec un seul ajout, masqué par défaut.
- Aucune météo, batterie ou information système simulée.
- Aucune interface CarPlay « libre » qui contournerait les règles d'Apple : uniquement des widgets WidgetKit.
