#if canImport(SwiftUI) && canImport(UIKit)
import SwiftUI
import DashmadeKit

/// Les quatre styles d'horloge. L'heure affichée est **toujours l'heure réelle**, mise à jour par le système
/// (`TimeDataSource.currentDate`) : aucune entrée de timeline par minute, conformément aux règles WidgetKit.
public struct HorlogeVue: View {
    let creation: Creation
    /// Date de l'entrée de timeline : sert uniquement à placer l'aiguille des heures du cadran.
    let date: Date
    let couleurTexte: Color
    let accent: Color
    let surface: Color

    public init(creation: Creation, date: Date, couleurTexte: Color, accent: Color, surface: Color) {
        self.creation = creation
        self.date = date
        self.couleurTexte = couleurTexte
        self.accent = accent
        self.surface = surface
    }

    private var typo: Typographie { creation.typographie }

    public var body: some View {
        switch creation.horloge.style {
        case .numerique: numerique
        case .empilee: empilee
        case .tuiles: tuiles
        case .cadran: cadran
        }
    }

    private var numerique: some View {
        TexteVivant(creation.horloge.secondes ? FormatsDashmade.heureSecondes : FormatsDashmade.heure)
            .font(typo.police(creation.horloge.secondes ? 30 : 42, .bold))
            .monospacedDigit()
            .lineLimit(1)
            .minimumScaleFactor(0.45)
            .foregroundStyle(couleurTexte)
    }

    private var empilee: some View {
        VStack(alignment: .leading, spacing: -8) {
            TexteVivant(FormatsDashmade.heures).foregroundStyle(couleurTexte)
            TexteVivant(FormatsDashmade.minutes).foregroundStyle(accent)
        }
        .font(typo.police(44, .heavy))
        .monospacedDigit()
        .lineLimit(1)
        .minimumScaleFactor(0.5)
    }

    private var tuiles: some View {
        HStack(spacing: 6) {
            tuile(FormatsDashmade.heures)
            tuile(FormatsDashmade.minutes)
        }
    }

    private func tuile(_ format: Date.FormatStyle) -> some View {
        TexteVivant(format)
            .font(typo.police(36, .bold))
            .monospacedDigit()
            .lineLimit(1)
            .minimumScaleFactor(0.5)
            .foregroundStyle(couleurTexte)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 10)
            .background(surface, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
    }

    /// Cadran : graduations, aiguille des heures (positionnée à chaque heure pleine grâce aux entrées horaires),
    /// anneau des minutes animé en continu par le système (`ProgressView(timerInterval:)`).
    private var cadran: some View {
        GeometryReader { geo in
            let d = min(geo.size.width, geo.size.height)
            let rayon = d / 2
            ZStack {
                Circle().fill(surface)
                ForEach(0..<12, id: \.self) { i in
                    Capsule()
                        .fill(couleurTexte.opacity(i % 3 == 0 ? 0.9 : 0.45))
                        .frame(width: i % 3 == 0 ? 3 : 2, height: i % 3 == 0 ? d * 0.09 : d * 0.05)
                        .offset(y: -rayon + d * 0.13)
                        .rotationEffect(.degrees(Double(i) * 30))
                }
                ProgressView(timerInterval: Planification.heureEnCours(date), countsDown: false) {
                    EmptyView()
                } currentValueLabel: {
                    EmptyView()
                }
                .progressViewStyle(.circular)
                .tint(accent)
                .frame(width: d, height: d)
                Capsule()
                    .fill(couleurTexte)
                    .frame(width: max(3, d * 0.04), height: rayon * 0.5)
                    .offset(y: -rayon * 0.25)
                    .rotationEffect(angleHeure)
                Circle().fill(accent).frame(width: d * 0.08, height: d * 0.08)
            }
            .frame(width: d, height: d)
            .position(x: geo.size.width / 2, y: geo.size.height / 2)
        }
    }

    private var angleHeure: Angle {
        let heure = Calendar.current.component(.hour, from: date) % 12
        return .degrees(Double(heure) * 30)
    }
}
#endif
