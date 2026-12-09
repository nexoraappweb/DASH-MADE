# DASHMADE v3 — Rapport de tests et état réel

Date : 8 décembre 2026.

**Environnement de développement** : un conteneur **Linux**, sans Mac, sans Xcode, sans simulateur iOS, sans iPhone
et sans voiture. Ce qui suit distingue ce qui a été réellement exécuté de ce qui ne pourra l'être qu'avec votre matériel.
**Aucun test navigateur n'est présenté comme une validation CarPlay.**

---

## 1. Terminé et testé ici (résultats du 8 décembre 2026, relancés juste avant la livraison)

| Élément | Commande | Résultat |
|---|---|---|
| Logique commune Swift `DashmadeKit` (Swift 6.4.3 sur Linux) | `cd ios/DashmadeKit && swift test` | ✅ **57/57 tests réussis** |
| Catalogue partagé (8 univers, 30 modèles) | `node shared/outils/verifier-catalogue.cjs --verifier` | ✅ valide ; copies app et boutique à jour |
| Brouillon SQL `modeles_widgets` (PGlite, Supabase **simulé**) | `node shared/supabase/test-brouillon.cjs` | ✅ **13/13** |
| Structure du projet Xcode (vérificateur maison, voir § 7) | `python3 ios/outils/verifier_projet_xcode.py ios/Dashmade.xcodeproj` | ✅ 58 objets, 3 cibles, références cohérentes |
| Boutique web : base de données et RLS (PGlite) | `cd website/tests && npm run test:sql` | ✅ **57/57** |
| Boutique web : navigateur (ordinateur, iPad Mini, iPhone 13, Supabase émulé) | `cd website/tests && npm run test:site` | ✅ **147/147** |
| Boutique : bloc « Widget CarPlay dans l'app » | Vérification Playwright ponctuelle | ✅ absent par défaut ; affiché si `appIphone.afficherModeles = true` ; aucune erreur JavaScript |
| Fichiers Info.plist et entitlements | `plistlib` (Python) | ✅ 6 fichiers bien formés |
| Syntaxe de **tous** les fichiers Swift de l'app, des widgets, de `DashmadeUI` et des tests Xcode | `swiftc -parse` | ✅ 23 fichiers, analyse syntaxique seulement (voir § 2) |

### Détail des 57 tests `DashmadeKit`

| Fichier | Tests | Ce qui est vérifié |
|---|---|---|
| `ModelesTests` | 16 | Couleurs hexadécimales, contraste WCAG, remplacement d'un texte illisible, création depuis un modèle, limites de longueur, aller-retour JSON, lecture tolérante des anciennes versions, **identifiants de widgets stables**, catalogue embarqué valide, **lisibilité de tous les modèles** (contraste ≥ 3:1), liens avec la boutique, recherche sans accents, catalogue invalide refusé. |
| `RecadrageEtDecorTests` | 10 | Géométrie du recadrage : image carrée, paysage centré, zoom et décalage, bornes toujours couvertes, glissement, réduction des originaux. Décors déterministes qui évitent la zone de texte. |
| `EspacePartageTests` | 9 | Partage app ↔ widget par **deux instances distinctes** (création écrite par l'une, lue par l'autre). Suppression complète. Nettoyage des images orphelines. Noms de fichiers dangereux refusés. Fichiers illisibles ignorés. Réglages, météo et calendrier partagés. |
| `WidgetsLogiqueTests` | 22 | **Jamais de météo sans lieu.** Mesure fraîche, ancienne ou trop ancienne. Mesure d'un autre lieu ignorée. Températures. Prochains événements. **Pas d'entrée de timeline par minute.** Une entrée par heure pour le cadran. Bascules du calendrier. Nouvel essai météo après échec. **Budget quotidien respecté.** Ordre de priorité des créations. **Clés Supabase secrètes refusées.** Requête en lecture seule. Fusion avec le catalogue embarqué. |

Défauts trouvés et corrigés grâce à ces tests : trois palettes avaient un texte au contraste inférieur à 3:1.
- *Hiver – Montagne* : bas du fond assombri.
- *Météo – Ciel* : haut du fond assombri.
- *Boutique – Prisme* : haut du fond assombri.

---

## 2. Écrit, mais **jamais compilé**

Ce code utilise SwiftUI, WidgetKit, EventKit, WeatherKit, PhotosUI et MapKit, qui n'existent que sur les plateformes Apple.
Ici, il n'a pu être vérifié qu'au niveau de la **syntaxe**. Ni les types ni les appels n'ont été contrôlés par un compilateur.

| Partie | Fichiers |
|---|---|
| Application iPhone | `ios/DashmadeApp/` : 10 fichiers Swift. Galerie, éditeur, recadrage, mes créations, CarPlay, réglages. |
| Extension WidgetKit | `ios/Widgets/` : 3 fichiers. 4 widgets `systemSmall`, configuration App Intents, fournisseur de timeline. |
| Vues et services partagés | `ios/DashmadeKit/Sources/DashmadeUI/` : 8 fichiers. Rendu des widgets, décors, horloges, photo, calendrier, météo. |
| Tests Xcode | `ios/DashmadeTests/` : 8 tests. Rendu de chaque modèle dans chaque widget et dans les modes iPhone et CarPlay. Trois présentations photo. États sans données. Tous les décors et horloges. Recadrage exact au pixel. Réduction à 2048 px. Lecture par le widget de l'image écrite par l'app. Image illisible refusée. |
| Projet Xcode | `ios/Dashmade.xcodeproj` : **généré par un script**, pas par Xcode. Solution de repli : `ios/project.yml` avec XcodeGen. |

**Précautions prises** pour limiter les erreurs à la première compilation :
- Les API sensibles ont été vérifiées une à une dans la documentation Apple :
  - `Text(.currentDate, format:)` (`TimeDataSource`) ;
  - `ProgressView(timerInterval:)` ;
  - `containerBackground(for:)` ;
  - `showsWidgetContainerBackground` ;
  - `WidgetCenter.currentConfigurations()` ;
  - `requestFullAccessToEvents` ;
  - `WeatherService.weather(for:including:)`.
- Une règle du langage incertaine a été testée avec le compilateur Swift sur Linux : l'initialiseur implicite reste disponible
  avec un `@Environment` privé.
- Le projet est en mode Swift 5, ce qui évite les erreurs strictes de concurrence de Swift 6.

**Il reste probable** qu'Xcode signale quelques erreurs ou avertissements à la première compilation. Envoyez-moi le message
exact pour correction.

---

## 3. Testé dans un simulateur

**Aucun test n'a été exécuté dans un simulateur iOS** : il n'y a pas de Mac dans l'environnement de développement.

À lancer sur votre Mac (détails dans [`INSTALLATION-IPHONE.md`](INSTALLATION-IPHONE.md) § 6) :
- [ ] La compilation des 3 cibles : DashmadeApp, DashmadeWidgets, DashmadeTests.
- [ ] **Product > Test** (⌘U) sur un simulateur iOS 26 : les 57 tests `DashmadeKitTests` et les 8 tests `DashmadeTests`.
- [ ] Les aperçus du Canvas : `ios/Widgets/DashmadeWidgets.swift`.
- [ ] Le parcours dans l'app :
  1. choisir un modèle ;
  2. importer une photo de la photothèque du simulateur ;
  3. la recadrer ;
  4. changer les couleurs et le texte ;
  5. enregistrer ;
  6. dupliquer ;
  7. supprimer.
- [ ] Les widgets sur l'écran d'accueil du simulateur, avec le schéma **DashmadeWidgets**.
- [ ] Le calendrier, avec des événements ajoutés dans l'app Calendrier du simulateur.

## 4. Nécessite un iPhone réel (iOS 26 ou ultérieur)

- [ ] L'installation et la signature, y compris l'App Group partagé par l'app et l'extension.
- [ ] L'import de vraies photos (HEIC, grand format) et la mémoire de l'extension. L'image préparée fait 720 × 720 px.
- [ ] La permission Calendrier (accès complet), puis le widget Calendrier avec vos rendez-vous.
- [ ] La position actuelle et la recherche de ville.
- [ ] L'actualisation des widgets en usage réel :
  - l'heure qui avance seule ;
  - le cadran à chaque heure pleine ;
  - la météo au fil de la journée.
- [ ] Le comportement hors connexion et après une nuit iPhone verrouillé.
- [ ] La liste « Widgets signalés par iOS » de l'onglet CarPlay (`WidgetCenter.currentConfigurations`).
- [ ] Le **CarPlay Simulator** : il exige un Mac **et** un iPhone réel relié au Mac.

## 5. Nécessite une voiture compatible CarPlay

- [ ] L'ajout des widgets : Réglages > Général > CarPlay > véhicule > Widgets.
- [ ] L'affichage réel des 4 widgets :
  - taille agrandie ;
  - fond retiré ;
  - carte arrondie entièrement visible.
- [ ] La lisibilité à distance de conduite, de jour, en plein soleil et de nuit.
- [ ] Le comportement au toucher : aucune action attendue.
- [ ] La configuration d'un widget depuis les réglages CarPlay. Si elle est impossible, la « création par défaut » de l'app
  doit s'appliquer.
- [ ] La rotation intelligente et les suggestions de widgets.

Liste de vérification complète : [`CARPLAY.md`](CARPLAY.md) § 6.
**Rien de ceci n'a été testé. Aucune fonction CarPlay n'est déclarée « validée » dans ce projet.**

## 6. Nécessite un compte Apple Developer Program (payant)

- [ ] **La météo réelle** : la capacité WeatherKit doit être activée sur les deux identifiants (app et widgets). Avec un compte gratuit
  (`DASHMADE_METEO = NON`), le widget Météo affiche « Météo indisponible ». Aucune valeur n'est simulée.
- [ ] La vérification de l'attribution «  Weather » et du lien légal, affichés dans l'app et dans le widget.
- [ ] TestFlight et la publication sur l'App Store. Il faudra aussi :
  - la fiche de l'app et les captures d'écran ;
  - la politique de confidentialité ;
  - les étiquettes de confidentialité.
- [ ] Une installation qui dure plus de 7 jours. Avec un compte gratuit, l'app expire au bout de 7 jours.

---

## 7. Outils refusés pendant le développement, et solution retenue

Deux installations ont été **refusées** par la politique de sécurité de l'environnement :
- la compilation de **XcodeGen** depuis GitHub ;
- l'installation de bibliothèques Python d'analyse de projets Xcode.

Je ne les ai pas contournées. Le fichier `project.pbxproj` est produit par un script maison
(`ios/outils/generer_projet_xcode.py`) et contrôlé par un vérificateur maison (`ios/outils/verifier_projet_xcode.py`).
Le vérificateur contrôle trois choses :
- la syntaxe ;
- l'unicité des identifiants ;
- la cohérence des références : cibles, phases, paquets, configurations, fichiers présents sur le disque.

Un essai avec des erreurs volontairement injectées a confirmé qu'il les détecte. **Il ne garantit pas qu'Xcode accepte
le projet.** En cas de refus, utilisez `xcodegen generate`.

## 8. Limites restantes et points d'attention

| Sujet | État |
|---|---|
| Captures CarPlay de référence | **Non reçues.** L'apparence a été conçue d'après votre description. Elle s'ajuste dans `shared/modeles-widgets.json`. |
| Interaction dans la voiture | Impossible pour DASHMADE (règle Apple, catégories d'apps CarPlay). Les widgets sont visuels. |
| Batterie, autonomie, infos du véhicule | Non proposées : aucune API autorisée. Rien n'est simulé. |
| Fond d'écran CarPlay | Non remplaçable par une app. Non proposé. |
| Fréquence d'actualisation | Fixée par iOS : budget limité par jour. Seules l'heure et la date sont en direct. |
| Personnages protégés | Absents. Ils exigent une licence. L'univers repose sur vos photos et des décors originaux. |
| Supabase | Brouillons **non exécutés**. Lecture du catalogue préparée mais **non branchée** ([`SUPABASE-APP.md`](SUPABASE-APP.md)). |
| Icône de l'app | Icône simple et originale (horloge), à remplacer par votre identité visuelle si vous le souhaitez. |
| Langue | Français uniquement. |
| Accessibilité | Les tailles de texte dynamiques et VoiceOver n'ont pas été testés : il faut un appareil. |
| Dépôt Git | **Aucun commit, aucun push, aucune publication.** |
