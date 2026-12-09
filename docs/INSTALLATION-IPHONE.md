# DASHMADE — Compiler dans Xcode et installer sur votre iPhone

> **À lire d'abord.** Ce projet a été écrit dans un environnement **Linux, sans Mac ni Xcode**.
> La partie commune (`DashmadeKit`) y a été compilée et testée (57 tests réussis). **L'application, les widgets
> et le projet Xcode n'ont jamais été compilés.** La première compilation sur votre Mac peut donc signaler
> des erreurs à corriger : c'est attendu. Copiez le message exact d'Xcode et je pourrai le corriger.
> Voir [`RAPPORT-TESTS-V3.md`](RAPPORT-TESTS-V3.md).

---

## 1. Ce qu'il vous faut

| Besoin | Détail |
|---|---|
| Un Mac | Avec la version de macOS demandée par Xcode 26 (indiquée sur la fiche Xcode du Mac App Store). |
| Xcode 26 ou ultérieur | Gratuit sur le Mac App Store. Nécessaire pour le SDK iOS 26 (widgets CarPlay). |
| Un iPhone sous **iOS 26 ou ultérieur** | Les widgets dans CarPlay n'existent qu'à partir d'iOS 26. |
| Un câble USB (ou Wi-Fi après le premier branchement) | Pour installer l'app depuis Xcode. |
| Un identifiant Apple | Un **compte gratuit** suffit pour installer l'app sur votre iPhone. |
| *(facultatif)* Apple Developer Program (payant) | Indispensable pour la **météo réelle** (WeatherKit), TestFlight et l'App Store. |

### Compte gratuit ou payant ?

| | Compte Apple gratuit | Apple Developer Program |
|---|---|---|
| Installer sur votre iPhone | ✅ | ✅ |
| Créations, photos, horloges, calendrier, widgets | ✅ | ✅ |
| Partage app ↔ widgets (App Group) | ✅ | ✅ |
| Météo réelle (WeatherKit) | ❌ (le widget affiche « Météo indisponible ») | ✅ après activation de WeatherKit |
| Durée de validité de l'installation | **7 jours** (il faut relancer l'installation depuis Xcode) | 1 an (profil de développement) |
| TestFlight / App Store | ❌ | ✅ |

---

## 2. Ouvrir le projet

1. Décompressez `DASHMADE-v3.zip` sur le Mac.
2. Double-cliquez sur **`ios/Dashmade.xcodeproj`**.
3. Xcode charge automatiquement le paquet local **`DashmadeKit`** (dossier `ios/DashmadeKit`). Aucune dépendance
   externe : rien à télécharger.
4. En haut de la fenêtre, le menu des schémas propose **DashmadeApp** (l'application) et **DashmadeWidgets** (les widgets).

**Si Xcode n'ouvre pas le projet** (il a été généré par un script, pas par Xcode), recréez-le avec XcodeGen :

```bash
brew install xcodegen      # une seule fois (nécessite Homebrew)
cd chemin/vers/DASHMADE-v3/ios
xcodegen generate          # remplace Dashmade.xcodeproj à partir de project.yml
```

Le projet obtenu a les mêmes cibles, réglages et fichiers de configuration.

---

## 3. Régler l'identifiant, l'équipe et la météo

Ouvrez **`ios/Config/Dashmade.xcconfig`** (dans Xcode : groupe *Config*). Trois lignes à adapter :

```text
DASHMADE_BUNDLE_ID = fr.dashmade.app   ← remplacez par un identifiant à vous, ex. com.prenomnom.dashmade
DEVELOPMENT_TEAM =                     ← votre Team ID (10 caractères) ou laissez vide (voir étape 4)
DASHMADE_METEO = OUI                   ← NON si vous avez un compte Apple gratuit
```

- **L'identifiant** doit être unique chez Apple : celui fourni est un exemple et sera peut-être refusé.
  Tout le reste en découle automatiquement :
  - l'identifiant des widgets devient `<identifiant>.widgets` ;
  - l'App Group devient `group.<identifiant>`.
- **`DASHMADE_METEO = NON`** retire la capacité WeatherKit des deux cibles. **Avec un compte gratuit, cette valeur est
  obligatoire** : sinon la signature échoue. L'app fonctionne normalement ; le widget Météo affiche un état
  « Météo indisponible », sans jamais inventer de valeur.

---

## 4. Signature (Signing & Capabilities)

1. **Xcode > Settings… > Accounts** : cliquez **+** et ajoutez votre identifiant Apple.
2. Dans le navigateur de projet, cliquez sur **Dashmade** (l'icône bleue), puis pour **chaque cible**, d'abord
   **DashmadeApp** puis **DashmadeWidgets** :
   - ouvrez l'onglet **Signing & Capabilities** ;
   - cochez **Automatically manage signing** ;
   - choisissez votre **Team** (« Personal Team » pour un compte gratuit) ;
   - dans la capacité **App Groups**, vérifiez que `group.<votre identifiant>` est **coché**. S'il est en rouge,
     cliquez sur le bouton d'actualisation.
3. Les **deux cibles** doivent avoir **le même App Group**. Sinon les widgets ne voient pas vos créations
   et affichent un modèle du catalogue.

### Météo réelle (Apple Developer Program uniquement)

1. Sur [developer.apple.com/account](https://developer.apple.com/account), ouvrez **Certificates, Identifiers & Profiles > Identifiers**.
2. Ouvrez l'identifiant de l'app (`<identifiant>`). Dans l'onglet **App Services**, cochez **WeatherKit**,
   puis enregistrez (**Save**).
3. Faites de même pour l'identifiant des widgets (`<identifiant>.widgets`).
4. Gardez `DASHMADE_METEO = OUI`. L'activation du service peut demander un certain délai (souvent une trentaine de
   minutes) avant que les premières requêtes réussissent.

> Les identifiants n'apparaissent dans le portail qu'après une première compilation avec signature automatique.
> Compilez une fois, puis activez WeatherKit.

---

## 5. Installer sur l'iPhone

1. Branchez l'iPhone au Mac. Déverrouillez-le et touchez **Se fier à cet ordinateur**.
2. Activez le **mode développeur** sur l'iPhone :
   - ouvrez **Réglages > Confidentialité et sécurité > Mode développeur** ;
   - activez-le, puis laissez l'iPhone redémarrer ;
   - l'option apparaît après le premier branchement à Xcode.
3. Dans Xcode, choisissez le schéma **DashmadeApp** et, comme destination, **votre iPhone**.
4. Lancez avec **Product > Run** (⌘R).
5. **Compte gratuit** : au premier lancement, iOS signale un « développeur non approuvé ». Pour l'autoriser :
   - ouvrez **Réglages > Général > VPN et gestion de l'appareil** ;
   - touchez votre identifiant Apple, puis **Faire confiance**.
6. Au premier lancement de DASHMADE, faites ceci :
   - créez au moins une création (onglet **Créer**) ;
   - dans **Réglages**, autorisez le **calendrier** si vous voulez le widget Calendrier ;
   - choisissez un **lieu météo** (une ville ou votre position actuelle).

> Avec un compte gratuit, l'app cesse de s'ouvrir **au bout de 7 jours**. Rebranchez l'iPhone et relancez ⌘R :
> vos créations sont conservées.

### Essayer les widgets sur l'écran d'accueil de l'iPhone (avant la voiture)

1. Sur l'écran d'accueil, faites un appui long sur une zone vide, puis touchez **Modifier > Ajouter des widgets**.
2. Cherchez **DASHMADE**. Choisissez Photo, Horloge, Calendrier ou Météo (petite taille), puis **Ajouter le widget**.
3. Pour choisir la création affichée : appui long sur le widget, puis **Modifier le widget > Création**.

C'est le même widget que celui qui s'affiche dans CarPlay. La suite se trouve dans [`CARPLAY.md`](CARPLAY.md).

---

## 6. Lancer les tests et les aperçus

| Quoi | Comment |
|---|---|
| Tests de la logique commune (57 tests) | Terminal : `cd ios/DashmadeKit && swift test`. Ou dans Xcode : schéma **DashmadeApp**, puis **Product > Test** (⌘U). |
| Tests de rendu, de photo et de partage (cible `DashmadeTests`) | Schéma **DashmadeApp**, destination un **simulateur iPhone sous iOS 26**, puis **Product > Test** (⌘U). |
| Aperçus des widgets | Ouvrez `ios/Widgets/DashmadeWidgets.swift`, puis affichez le **Canvas** avec **Editor > Canvas** (⌥⌘↩). |
| Un widget sur l'écran d'accueil du simulateur | Choisissez le schéma **DashmadeWidgets**, puis lancez ⌘R. |

Dans le simulateur :
- **Calendrier** : il est vide par défaut. Ajoutez des événements dans l'app Calendrier du simulateur.
- **Météo** : elle peut ne pas répondre. Le widget affiche alors « Météo indisponible ».

---

## 7. Problèmes fréquents

| Message ou symptôme | Solution |
|---|---|
| *No account for team…* | Ajoutez votre identifiant Apple dans Xcode > Settings > Accounts. |
| *Failed to register bundle identifier* | L'identifiant est déjà pris : changez `DASHMADE_BUNDLE_ID`. |
| *Provisioning profile doesn't include the com.apple.developer.weatherkit entitlement* | Avec un compte gratuit, mettez `DASHMADE_METEO = NON`. Sinon, activez WeatherKit sur **les deux** identifiants (étape 4). |
| *Personal development teams do not support…* | Une capacité n'est pas disponible avec un compte gratuit : vérifiez que `DASHMADE_METEO = NON`. |
| Les widgets affichent un modèle au lieu de votre création | Les deux cibles n'ont pas le même App Group, ou l'app n'a pas encore été ouverte. Ouvrez DASHMADE une fois. |
| *Missing package product 'DashmadeKit'* | **File > Packages > Reset Package Caches**, puis **Product > Clean Build Folder** (⇧⌘K). |
| L'app ne s'ouvre plus après une semaine | Compte gratuit : relancez l'installation depuis Xcode (⌘R). |
| Erreur de compilation Swift | Le code n'a jamais été compilé par Xcode (voir l'encadré en haut). Envoyez le message exact et le nom du fichier. |
