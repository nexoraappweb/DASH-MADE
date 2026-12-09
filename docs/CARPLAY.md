# DASHMADE dans CarPlay — Activer les widgets et ce qu'il faut savoir

> **État réel** : les widgets DASHMADE suivent les règles publiées par Apple pour CarPlay. Ils n'ont **jamais été affichés
> dans CarPlay**, ni dans le CarPlay Simulator, ni dans une voiture. Aucun test navigateur ne remplace ces essais.
> Il reste à les faire avec un iPhone réel (voir § 6 et [`RAPPORT-TESTS-V3.md`](RAPPORT-TESTS-V3.md)).

---

## 1. Ce que CarPlay permet, et ce qu'il ne permet pas

Apple autorise **une seule** façon d'afficher un contenu personnalisé sur l'écran d'accueil CarPlay : les **widgets** d'une app
installée sur l'iPhone, à partir d'**iOS 26**. DASHMADE fournit quatre widgets :

| Widget | Ce qu'il affiche | Source des données |
|---|---|---|
| **Photo** | Votre photo recadrée, votre décor, et l'heure, la date ou un titre. | Image préparée par l'app. |
| **Horloge** | L'heure exacte en direct, dans l'un des 4 styles (numérique, empilée, tuiles, cadran). | Horloge du système. |
| **Calendrier** | Le jour, la date et vos prochains rendez-vous. | Calendrier de l'iPhone (EventKit), si vous l'avez autorisé. |
| **Météo** | La température, le ciel, le minimum et le maximum au lieu choisi. | **Apple Weather (WeatherKit)**, données réelles uniquement. |

Règles d'Apple dont DASHMADE tient compte :
- **Taille** : CarPlay n'affiche que la petite taille (`systemSmall`), **agrandie**, dans des piles à gauche de
  l'écran. Le nombre de piles dépend de l'écran du véhicule.
- **Fond retiré** : CarPlay supprime le fond des widgets et les affiche en couleurs. DASHMADE dessine donc la création
  (dégradé, photo, décor) **dans une carte arrondie** qui fait partie du widget.
- **Aucune interaction en voiture** : DASHMADE n'appartient à aucune catégorie d'app CarPlay (audio, navigation, recharge…).
  Ses widgets sont donc **purement visuels**. Un toucher ne fait rien (CarPlay peut les atténuer). Tout se règle sur l'iPhone.
- **Le fond d'écran CarPlay** ne peut pas être remplacé par une app. Ce n'est pas proposé.
- **Batterie, autonomie, réseau** : aucune API ne permet à un widget de les afficher. Ce n'est pas proposé, et rien n'est simulé.

---

## 2. Préparer vos widgets sur l'iPhone

1. Dans DASHMADE, onglet **Créer** : choisissez un modèle (Noël, Hiver et neige, Personnages et thèmes, Fonds personnalisés,
   Horloges, Calendriers, Météo, Styles de la boutique). Ensuite :
   - personnalisez la photo, les textes, les couleurs, le décor et l'horloge ;
   - dans l'aperçu, basculez sur **CarPlay** ;
   - touchez **Enregistrer**.
2. Onglet **CarPlay** :
   - **Ce que vos widgets afficheront** : aperçu indicatif des 4 widgets, fond retiré.
   - **Création affichée par défaut** : pour chaque type de widget, choisissez une création, ou laissez **Automatique**.
   - **Sélection CarPlay** : cochez les créations à proposer en premier.
3. Pour le calendrier et la météo, ouvrez l'onglet **Réglages** de l'app :
   - autorisez l'accès au **Calendrier** ;
   - choisissez un **lieu météo**.

**Quelle création un widget affiche-t-il ?** Toujours la première disponible dans cet ordre :

1. la création choisie dans la configuration du widget (appui long sur le widget, puis **Modifier le widget**) ;
2. la création par défaut définie dans l'onglet CarPlay ;
3. la première création de votre sélection CarPlay ;
4. votre création la plus récente ;
5. un modèle du catalogue.

Un widget n'est donc jamais vide. C'est aussi ce qui le rend utilisable quand la configuration n'est pas modifiable
depuis la voiture.

---

## 3. Ajouter les widgets dans CarPlay

À faire **sur l'iPhone**, véhicule **à l'arrêt** :

1. Connectez l'iPhone à la voiture (CarPlay filaire ou sans fil) au moins une fois, pour que le véhicule apparaisse dans les réglages.
2. Sur l'iPhone, ouvrez **Réglages > Général > CarPlay**, puis touchez **votre véhicule**.
3. Touchez **Widgets**.
4. Touchez **Ajouter** (ou **+**), cherchez **DASHMADE**, puis choisissez un widget (Photo, Horloge, Calendrier ou Météo).
5. Réorganisez l'ordre ou les piles, et supprimez les widgets inutiles.
6. Si vous voulez que vos widgets restent affichés, désactivez éventuellement la **rotation intelligente** et les
   **suggestions de widgets**.

Les libellés exacts peuvent varier selon la version d'iOS. Si DASHMADE n'apparaît pas dans la liste :
- ouvrez l'app DASHMADE une fois ;
- vérifiez que l'iPhone est sous iOS 26 ou ultérieur ;
- redémarrez l'iPhone ;
- vérifiez que l'app installée depuis Xcode n'a pas expiré (compte gratuit : 7 jours).

---

## 4. Mises à jour des informations

| Information | Comportement |
|---|---|
| Heure et date | Affichées **en direct par le système** (dates dynamiques) : elles avancent seules, minuit compris, sans consommer le budget d'actualisation. |
| Cadran (style d'horloge) | L'anneau des minutes est animé par le système ; l'aiguille des heures avance grâce à une entrée planifiée à chaque heure pleine. |
| Calendrier | Bascule prévue au début et à la fin de chaque rendez-vous affiché ; relecture toutes les heures pour voir les nouveaux rendez-vous. |
| Météo | Le widget redemande ses données environ toutes les 45 minutes (15 minutes après un échec), **quand iOS l'autorise** : chaque widget a un budget d'actualisations limité par jour. Une nouvelle requête n'est envoyée que si la mesure a plus de 30 minutes. Après 75 minutes, le widget indique « relevé à hh:mm » ; après 3 heures, la mesure n'est plus affichée et laisse place à « Météo indisponible ». |
| Sans réseau | Pas de nouvelle météo. L'heure, la photo et le calendrier continuent de s'afficher. |

Ouvrir l'app DASHMADE sur l'iPhone relance une actualisation de la météo et du calendrier, puis des widgets.

---

## 5. Lisibilité en voiture

Les 30 modèles ont été vérifiés automatiquement : le texte a un contraste d'au moins 3:1 sur les deux couleurs du fond.
Chaque widget affiche une seule information principale, en grands caractères.

Si vous changez les couleurs d'une création, l'app vous avertit quand le texte devient peu lisible. Le widget affiche alors automatiquement le texte en blanc ou en noir.

À vérifier dans la voiture (§ 6) :
- de jour, en plein soleil ;
- de nuit ;
- à distance de conduite.

---

## 6. Tester CarPlay sans voiture, puis dans la voiture

| Moyen | Ce qu'il exige | Ce qu'il prouve |
|---|---|---|
| Aperçu « CarPlay » dans l'app DASHMADE | Rien | **Rien sur CarPlay.** C'est une simulation visuelle approximative (fond retiré, carte agrandie). |
| Aperçus Xcode (Canvas) et tests `DashmadeTests` | Un Mac avec Xcode | Le rendu SwiftUI du widget, pas son affichage dans CarPlay. |
| **CarPlay Simulator** (app Mac des *Additional Tools for Xcode*, sur developer.apple.com/download) | Un Mac et **un iPhone réel relié au Mac** | L'apparence et le comportement dans CarPlay, avec la plus grande fidélité possible sans voiture. |
| Simulateur iOS > *I/O > External Displays > CarPlay* | Un Mac avec Xcode | À essayer. Je ne peux pas garantir qu'il affiche les widgets tiers. |
| **Véhicule compatible CarPlay** | iPhone sous iOS 26+ et voiture | La seule validation complète : taille réelle, lisibilité, luminosité, connexion sans fil. |

Liste de vérification pour l'essai en voiture :
- [ ] Les 4 widgets DASHMADE apparaissent dans Réglages > Général > CarPlay > véhicule > Widgets.
- [ ] Ils s'affichent, et la carte arrondie est entièrement visible (rien de coupé).
- [ ] L'heure est juste et avance seule.
- [ ] Le calendrier montre les bons rendez-vous, ou un message clair s'il n'est pas autorisé.
- [ ] La météo correspond au lieu choisi. La mention «  Weather » est visible. Hors réseau : « Météo indisponible ».
- [ ] Le texte est lisible à distance, de jour comme de nuit.
- [ ] Un toucher sur le widget ne gêne pas la conduite.
- [ ] Après une nuit iPhone verrouillé, la date et l'heure sont justes au démarrage.

Notez ce que vous constatez, avec une photo de l'écran si possible. Les réglages visuels se corrigent dans le catalogue de
modèles, sans réécrire le code.
