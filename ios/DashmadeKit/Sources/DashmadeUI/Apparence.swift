#if canImport(SwiftUI) && canImport(UIKit)
import SwiftUI
import UIKit
import DashmadeKit

// MARK: - Couleurs

public extension Couleur {
    /// Couleur SwiftUI (espace sRGB).
    var color: Color { Color(.sRGB, red: rouge, green: vert, blue: bleu, opacity: opacite) }

    init(uiColor: UIColor) {
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 1
        if !uiColor.getRed(&r, green: &g, blue: &b, alpha: &a) {
            var blanc: CGFloat = 0
            if uiColor.getWhite(&blanc, alpha: &a) { r = blanc; g = blanc; b = blanc }
        }
        // Les valeurs hors de 0…1 (sRGB étendu) sont ramenées dans les bornes par Couleur.
        self.init(rouge: Double(r), vert: Double(g), bleu: Double(b), opacite: Double(a))
    }

    init(color: Color) { self.init(uiColor: UIColor(color)) }
    init(cgColor: CGColor) { self.init(uiColor: UIColor(cgColor: cgColor)) }
}

public extension Palette {
    /// Dégradé du fond, du haut vers le bas.
    var degrade: LinearGradient {
        LinearGradient(colors: [fondHaut.color, fondBas.color], startPoint: .top, endPoint: .bottom)
    }
    /// Couleur de texte garantie lisible sur le fond (contraste ≥ 3:1, sinon blanc ou noir).
    var texteColor: Color { texteSur.color }
    /// Accent utilisé pour du texte : remplacé par la couleur de texte s'il manque de contraste.
    var accentLisible: Color { accent.contraste(avec: fondMoyen) >= 3 ? accent.color : texteSur.color }
    var accentColor: Color { accent.color }
    var surfaceColor: Color { surface.color }
}

// MARK: - Typographies

public extension Typographie {
    /// Police système déclinée selon le style choisi (aucune police externe à embarquer).
    func police(_ taille: CGFloat, _ poids: Font.Weight = .semibold) -> Font {
        switch self {
        case .systeme: return .system(size: taille, weight: poids, design: .default)
        case .arrondie: return .system(size: taille, weight: poids, design: .rounded)
        case .serif: return .system(size: taille, weight: poids, design: .serif)
        case .mono: return .system(size: taille, weight: poids, design: .monospaced)
        case .etroite: return .system(size: taille, weight: poids, design: .default).width(.condensed)
        }
    }
}

// MARK: - Formats de date (mis à jour en direct par le système via TimeDataSource)

public enum FormatsDashmade {
    /// « 14:05 » ou « 2:05 PM » selon les réglages de l'iPhone.
    public static var heure: Date.FormatStyle { Date.FormatStyle(date: .omitted, time: .shortened) }
    public static var heureSecondes: Date.FormatStyle { Date.FormatStyle(date: .omitted, time: .standard) }
    public static var heures: Date.FormatStyle { Date.FormatStyle().hour(.twoDigits(amPM: .omitted)) }
    public static var minutes: Date.FormatStyle { Date.FormatStyle().minute(.twoDigits) }
    /// « mar. 8 déc. »
    public static var dateCourte: Date.FormatStyle { Date.FormatStyle().weekday(.abbreviated).day().month(.abbreviated) }
    /// « mardi »
    public static var jourSemaine: Date.FormatStyle { Date.FormatStyle().weekday(.wide) }
    /// « 8 »
    public static var jour: Date.FormatStyle { Date.FormatStyle().day(.defaultDigits) }
    /// « décembre »
    public static var mois: Date.FormatStyle { Date.FormatStyle().month(.wide) }
}

/// Texte affichant l'heure ou la date **actuelles**, mis à jour par le système (pas d'entrée de timeline par minute).
public struct TexteVivant: View {
    let format: Date.FormatStyle
    public init(_ format: Date.FormatStyle) { self.format = format }
    public var body: some View {
        Text(TimeDataSource<Date>.currentDate, format: format)
    }
}
#endif
