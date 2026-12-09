# DASHMADE v3 — Audit avant développement de l'application iPhone et des widgets CarPlay

Date : 8 décembre 2026. Audit réalisé **avant** d'écrire le code iOS.

---

## 1. Éléments reçus

| Élément | État |
|---|---|
| Projet DASHMADE v2 (boutique web + administration + migration Supabase) | ✅ disponible (version livrée précédemment, 147 + 57 tests réussis) |
| **Les deux captures d'écran CarPlay de référence** | ❌ **non reçues dans cette session.** Le seul fichier déposé est le ZIP d'origine `DASH-MADE-main`. Aucune image n'a été transmise dans la conversation. |

**Conséquence** : je n'ai pas pu analyser vos références visuelles. Les univers (Noël, hiver et neige,
personnages et thèmes, fonds personnalisés, horloges décoratives, calendriers, météo) ont été conçus
d'après votre description. Toute l'apparence est décrite par des **données** (palettes, décors, typographies,
dispositions) : une fois les captures reçues, l'ajustement se fera dans le catalogue de modèles sans réécrire
le code. **Merci de renvoyer les deux captures** (elles doivent apparaître comme pièces jointes dans votre message).

## 2. Ce que contient réellement le projet actuel

| Domaine | Constat |
|---|---|
| Nature | Site web statique (HTML/CSS/JS) : **boutique de prestations** (création de visuels et accompagnement). **Aucune application iOS, aucun code Swift, aucun widget.** |
| Pages | 12 pages publiques (accueil, catalogue, fiche création, réalisations, personnalisations, prestations, sur-mesure, comment ça marche, FAQ, contact, mentions légales) + administration. |
| Catalogue | 8 « créations » (Épure, Nuit Profonde, Cuivre & Ardoise, Circuit, Prisme, Signature, Brume, Néon Doux) réparties en 6 catégories de style. Chaque catégorie a une palette (`c1`, `c2`, `tuile`, `acc`, `clair`). |
| Visuels | **Illustrations CSS** d'un écran CarPlay en 2D (aucune image réelle). Ce ne sont pas des widgets : ce sont des aperçus décoratifs. |
| Personnalisation prévue | Listes de texte (« Couleur d'accent », « Monogramme »…) dans chaque création : **aucun outil de personnalisation**, c'est une prestation réalisée à la main. |
| Formulaires | Sur-mesure (5 images max) et contact : enregistrés dans le navigateur (démo) ou dans Supabase une fois branché. |
| Administration | Complète : catalogue, catégories, pages, médiathèque, brouillons/publication, demandes. |
| Supabase | Migration prête (`website/supabase/migrations/…`), **non exécutée**, aucun projet connecté. |
| Affirmations CarPlay du site | Exactes sur l'essentiel (widgets à partir d'iOS 26, fond d'écran CarPlay non remplaçable). À compléter avec les limites ci-dessous. |

**Conclusion** : la boutique vend des créations mais n'a aucun moyen technique de les faire apparaître dans CarPlay.
Le seul moyen autorisé par Apple d'afficher du contenu personnalisé dans CarPlay est **un widget WidgetKit
fourni par une application iPhone installée**. C'est ce que la v3 ajoute, sans retirer quoi que ce soit au site.

## 3. Limites officielles d'Apple (vérifiées dans la documentation, décembre 2026)

| Sujet | Règle officielle | Conséquence pour DASHMADE |
|---|---|---|
| Widgets dans CarPlay | iOS 26 ou ultérieur. Seule la famille **systemSmall** est affichée, **agrandie**, dans une ou plusieurs piles à gauche de l'écran d'accueil CarPlay. `WidgetLocation.carPlay` existe depuis iOS 26.0. | Tous les widgets DASHMADE sont en `systemSmall`. Cible minimale : **iOS 26**. |
| Fond du widget | Dans CarPlay : rendu **en couleurs complètes, fond retiré**. Un fond déclaré « non retirable » **exclut le widget de StandBy et des contextes qui exigent un fond retirable**. | Les photos et décors ne sont **pas** placés dans le fond système (il serait supprimé) : ils sont dessinés comme **contenu** du widget, dans une forme arrondie. Le fond système reste retirable. |
| Lisibilité | Informations « d'un coup d'œil », **grands caractères**, lisibles à distance ; texte ≥ 11 pt ; marges standard 16 pt (11 pt pour les regroupements). | Dispositions épurées : une information principale par widget, typographie large. |
| Toucher et interactions | Boutons/interrupteurs actifs **seulement** sur écran tactile. Ouvrir l'app depuis le widget exige que l'app ait une **intégration CarPlay** — réservée à certaines catégories d'apps (audio, navigation, recharge, etc.). Sinon le widget est **atténué au toucher**. | DASHMADE n'entre dans aucune catégorie d'app CarPlay : **aucune interaction dans la voiture**. Les widgets sont purement visuels. La configuration se fait sur l'iPhone. |
| Ajout dans la voiture | Sur l'iPhone, voiture à l'arrêt : Réglages > Général > CarPlay > [véhicule] > Widgets (ajout, ordre, suppression, rotation intelligente, suggestions). Le nombre de piles dépend de l'écran du véhicule. | Guide pas à pas fourni ; un écran de l'app explique la démarche. |
| Fréquence de mise à jour | Pas de temps réel. Budget d'environ **40 à 70 actualisations par jour** et par widget. Entrées de timeline espacées d'**au moins ~5 minutes**. Utiliser les **dates dynamiques** du système pour l'heure. | L'heure exacte est affichée par `Text(.currentDate, format:)` (iOS 18+), que le **système** met à jour en direct, sans consommer le budget. Pas d'horloge à aiguilles mise à jour chaque minute (contraire aux règles) : un cadran avec **anneau des minutes animé par le système** la remplace. |
| Calendrier | EventKit : lecture seulement avec l'**accès complet** (`NSCalendarsFullAccessUsageDescription`, iOS 17+), demandé par l'app. | L'app demande l'accès ; le widget lit les événements s'il y est autorisé, sinon utilise un résumé enregistré par l'app, sinon affiche « Autoriser le calendrier dans DASHMADE ». |
| Météo | **WeatherKit** : exige l'**Apple Developer Program payant** (non disponible avec un compte gratuit), capacité WeatherKit sur l'identifiant de l'app, 500 000 appels/mois inclus. **Attribution obligatoire** : marque «  Weather » + lien légal vers les sources. | Météo réelle via WeatherKit uniquement. Sans abonnement ou sans réseau : état « Météo indisponible », **jamais de valeur inventée**. Mention «  Weather » dans le widget, lien légal dans l'app. |
| Position | Un widget peut recevoir la position (`NSWidgetWantsLocation`) seulement si l'app a obtenu l'autorisation, et seulement quand il est considéré « en cours d'utilisation ». | Choix d'un **lieu** dans l'app (ville recherchée ou position actuelle enregistrée par l'app). Plus fiable dans une voiture et plus respectueux de la vie privée. |
| Batterie, réseau, infos système | Aucune API ne permet à un widget tiers d'afficher la batterie de l'iPhone ou de la voiture en temps réel. | **Non proposé** (une valeur figée ou simulée serait trompeuse). |
| Partage app ↔ widget | App Groups. **Disponible avec un compte Apple gratuit** (tableau officiel des capacités). | Créations (JSON) et images préparées partagées dans le conteneur `group.<votre identifiant>`. |
| Mémoire / images | Les widgets ont des ressources limitées et sont rendus hors de l'app. | L'app prépare une image recadrée de 720 × 720 px par création ; le widget ne charge jamais l'original. |
| Tests CarPlay | Aperçus Xcode (dont StandBy) ; **CarPlay Simulator** (app Mac) ; depuis iOS 27, il exige **un iPhone réel relié au Mac**. Apple recommande aussi un essai dans un véhicule. | Aucun test CarPlay n'est possible dans l'environnement de développement utilisé (Linux, sans Mac). Voir le rapport de tests. |
| Contenus de tiers | Les personnages protégés (films, dessins animés, marques) ne peuvent pas être distribués sans licence. | L'univers « Personnages » repose sur **vos propres images** importées et sur des décors originaux. |

Sources : documentation Apple — *Adding StandBy and CarPlay support to your widget*, *Displaying the right widget background*,
*Preparing widgets for additional platforms, contexts, and appearances*, *Developing a WidgetKit strategy*,
*Keeping a widget up to date*, *Displaying dynamic dates in widgets*, `TimeDataSource`, `WidgetLocation.carPlay`,
*Accessing location information in widgets*, *Accessing the event store*, *Testing your app in CarPlay Simulator*,
Human Interface Guidelines > Widgets, WeatherKit (developer.apple.com/weatherkit), *Supported capabilities (iOS)* ;
guide utilisateur Apple *Customize widgets in CarPlay* (support.apple.com, consulté via un moteur de recherche : la page
n'était pas accessible directement depuis l'environnement).

## 4. Décisions d'architecture

1. **Ne rien retirer à la boutique** : elle est déplacée telle quelle dans `website/` (tests compris).
2. **Projet iOS natif** (Swift, SwiftUI, WidgetKit, App Intents) dans `ios/` :
   - `DashmadeKit` : bibliothèque Swift partagée (modèles, catalogue, stockage App Group, recadrage, planification des
     mises à jour, règles d'affichage). **Sans dépendance à l'interface** : elle est compilée et testée sur Linux.
   - `DashmadeApp` : l'application iPhone.
   - `Widgets` : l'extension WidgetKit (4 widgets `systemSmall` configurables).
3. **Une création = un style complet** (fond, photo recadrée, couleurs, textes, horloge, informations).
   Chaque widget (Photo, Horloge, Calendrier, Météo) l'affiche à sa façon. L'utilisateur choisit la création de
   chaque widget dans la configuration du widget, et définit dans l'app la création proposée par défaut à CarPlay
   (au cas où la configuration ne serait pas modifiable depuis les réglages CarPlay du véhicule).
4. **Catalogue partagé** `shared/modeles-widgets.json` : source unique des modèles, lue par l'app (copiée dans le
   bundle) et prévue pour la boutique et une future table Supabase.
5. **Supabase** : architecture et fichiers préparés, **rien d'exécuté**, aucune clé.

## 5. Ce que chaque étape exigera de vous

| Besoin | Requis |
|---|---|
| Compiler le projet | Un Mac avec Xcode 26 ou ultérieur |
| Installer sur votre iPhone | iPhone sous iOS 26+, câble ou Wi-Fi, Apple ID dans Xcode (gratuit : l'app expire au bout de 7 jours) |
| Météo réelle | Apple Developer Program (payant) + capacité WeatherKit |
| Distribuer l'app (TestFlight / App Store) | Apple Developer Program |
| Tester CarPlay | iPhone réel relié au Mac + CarPlay Simulator, puis un véhicule compatible CarPlay sans fil ou filaire |
