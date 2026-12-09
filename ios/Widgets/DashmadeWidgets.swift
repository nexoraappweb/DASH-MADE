import WidgetKit
import SwiftUI
import UIKit
import DashmadeUI

/// Extension WidgetKit DASHMADE : quatre widgets indépendants, tous en `systemSmall`
/// (seule famille affichée par CarPlay). Chacun se configure en choisissant une création.
@main
struct DashmadeWidgets: WidgetBundle {
    var body: some Widget {
        WidgetPhoto()
        WidgetHorloge()
        WidgetCalendrier()
        WidgetMeteo()
    }
}

struct WidgetPhoto: Widget {
    var body: some WidgetConfiguration { configurer(.photo) }
}

struct WidgetHorloge: Widget {
    var body: some WidgetConfiguration { configurer(.horloge) }
}

struct WidgetCalendrier: Widget {
    var body: some WidgetConfiguration { configurer(.calendrier) }
}

struct WidgetMeteo: Widget {
    var body: some WidgetConfiguration { configurer(.meteo) }
}

/// Configuration commune. Le fond reste **retirable** (valeur par défaut) : condition pour apparaître dans
/// CarPlay et StandBy. Aucune interaction n'est déclarée (les widgets sont purement visuels dans la voiture).
private func configurer(_ type: TypeWidget) -> some WidgetConfiguration {
    AppIntentConfiguration(kind: type.kind, intent: ChoixCreationIntent.self, provider: Fournisseur(type: type)) { entree in
        VueEntree(entree: entree)
    }
    .configurationDisplayName("DASHMADE \(type.libelle)")
    .description(type.descriptionGalerie)
    .supportedFamilies([.systemSmall])
}

/// Vue d'une entrée : fond système sur l'écran d'accueil, carte au premier plan quand le système retire le fond.
struct VueEntree: View {
    @Environment(\.showsWidgetContainerBackground) private var fondAffiche
    let entree: EntreeDashmade

    var body: some View {
        let image = entree.image.map { Image(uiImage: $0) }
        Group {
            if fondAffiche {
                ContenuWidget(type: entree.type, creation: entree.creation, image: image,
                              donnees: entree.donnees, date: entree.date)
            } else {
                CarteCreation(type: entree.type, creation: entree.creation, image: image,
                              donnees: entree.donnees, date: entree.date)
            }
        }
        .containerBackground(for: .widget) {
            FondCreation(type: entree.type, creation: entree.creation, image: image)
        }
        .widgetURL(lien)
    }

    /// Sur l'iPhone, toucher le widget ouvre la création dans l'app. Dans CarPlay, aucune ouverture n'a lieu.
    private var lien: URL? {
        if entree.origine == .modele { return URL(string: "dashmade://creer") }
        return URL(string: "dashmade://creation/\(entree.creation.id.uuidString)")
    }
}

// MARK: - Aperçus Xcode (données de modèles du catalogue, aucune météo inventée)

#Preview("Horloge", as: .systemSmall) {
    WidgetHorloge()
} timeline: {
    EntreeDashmade.apercu(.horloge, modele: "horloge-neon")
    EntreeDashmade.apercu(.horloge, modele: "horloge-cadran")
    EntreeDashmade.apercu(.horloge, modele: "noel-sapin-dore")
}

#Preview("Photo", as: .systemSmall) {
    WidgetPhoto()
} timeline: {
    EntreeDashmade.apercu(.photo, modele: "perso-portrait")
}

#Preview("Calendrier", as: .systemSmall) {
    WidgetCalendrier()
} timeline: {
    EntreeDashmade.apercu(.calendrier, modele: "cal-agenda")
}

#Preview("Météo", as: .systemSmall) {
    WidgetMeteo()
} timeline: {
    EntreeDashmade.apercu(.meteo, modele: "meteo-ciel")
}
