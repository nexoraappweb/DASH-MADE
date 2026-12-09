#if canImport(SwiftUI) && canImport(UIKit)
import SwiftUI
import DashmadeKit

/// Contexte d'aperçu dans l'application.
public enum ModeApercu: String, CaseIterable, Identifiable, Sendable {
    /// Écran d'accueil de l'iPhone : fond du widget affiché.
    case accueil
    /// CarPlay / StandBy : le système retire le fond, la création est dessinée dans une carte.
    case carPlay
    public var id: String { rawValue }
    public var libelle: String {
        switch self {
        case .accueil: return "iPhone"
        case .carPlay: return "CarPlay"
        }
    }
}

/// Aperçu **indicatif** d'un widget dans l'app. Il réutilise exactement les vues du widget, rendues à la taille
/// d'un widget small (170 pt) puis agrandies. Le rendu réel dans CarPlay dépend du véhicule et doit être
/// vérifié dans le CarPlay Simulator ou dans la voiture.
public struct ApercuWidget: View {
    let type: TypeWidget
    let creation: Creation
    let image: Image?
    let donnees: DonneesWidget
    let mode: ModeApercu
    let cote: CGFloat

    public static let coteNatif: CGFloat = 170

    public init(type: TypeWidget, creation: Creation, image: Image?, donnees: DonneesWidget,
                mode: ModeApercu = .accueil, cote: CGFloat = 170) {
        self.type = type
        self.creation = creation
        self.image = image
        self.donnees = donnees
        self.mode = mode
        self.cote = cote
    }

    public var body: some View {
        let n = ApercuWidget.coteNatif
        contenu
            .frame(width: n, height: n)
            .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
            .scaleEffect(cote / n)
            .frame(width: cote, height: cote)
            .accessibilityElement(children: .combine)
            .accessibilityLabel("Aperçu du widget \(type.libelle) : \(creation.nom)")
    }

    @ViewBuilder
    private var contenu: some View {
        switch mode {
        case .accueil:
            ContenuWidget(type: type, creation: creation, image: image, donnees: donnees, date: Date())
                .padding(16)
                .background { FondCreation(type: type, creation: creation, image: image) }
        case .carPlay:
            CarteCreation(type: type, creation: creation, image: image, donnees: donnees, date: Date())
                .padding(10)
                .background(Color(white: 0.11))
        }
    }
}
#endif
