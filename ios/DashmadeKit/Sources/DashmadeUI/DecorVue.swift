#if canImport(SwiftUI) && canImport(UIKit)
import SwiftUI
import DashmadeKit

/// Décor dessiné par-dessus le fond : flocons, guirlande, étoiles, collines, aurore, sucre d'orge, paillettes, néon.
/// Formes vectorielles et symboles système uniquement (aucune image protégée), positions déterministes
/// (même création → même décor à chaque rendu du widget).
public struct DecorVue: View {
    let decor: Decor
    let palette: Palette
    let elements: [ElementDecor]

    public init(decor: Decor, palette: Palette, graine: UInt64) {
        self.decor = decor
        self.palette = palette
        self.elements = GeometrieDecor.elements(decor, graine: graine)
    }

    public var body: some View {
        GeometryReader { geo in
            let w = geo.size.width, h = geo.size.height, c = min(w, h)
            ZStack {
                switch decor {
                case .aucun:
                    EmptyView()
                case .neige:
                    symboles("snowflake", couleur: { _ in .white }, w: w, h: h, c: c)
                case .etoiles:
                    ForEach(Array(elements.enumerated()), id: \.offset) { _, e in
                        Circle()
                            .fill(Color.white.opacity(e.opacite))
                            .frame(width: max(1.5, e.taille * c), height: max(1.5, e.taille * c))
                            .shadow(color: .white.opacity(0.6), radius: e.taille * c)
                            .position(x: e.x * w, y: e.y * h)
                    }
                case .paillettes:
                    symboles("sparkle", couleur: { i in i % 2 == 0 ? palette.accentColor : .white }, w: w, h: h, c: c)
                case .guirlande:
                    guirlande(w: w, h: h, c: c)
                case .collines:
                    collines(w: w, h: h)
                case .aurore:
                    aurore(w: w, h: h, c: c)
                case .sucreOrge:
                    sucreOrge(w: w, c: c)
                case .neon:
                    RoundedRectangle(cornerRadius: c * 0.14, style: .continuous)
                        .inset(by: c * 0.045)
                        .stroke(palette.accentColor, lineWidth: max(1.5, c * 0.014))
                        .shadow(color: palette.accentColor, radius: c * 0.03)
                        .shadow(color: palette.accentColor.opacity(0.6), radius: c * 0.07)
                }
            }
            .frame(width: w, height: h)
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    private func symboles(_ nom: String, couleur: @escaping (Int) -> Color, w: CGFloat, h: CGFloat, c: CGFloat) -> some View {
        ForEach(Array(elements.enumerated()), id: \.offset) { i, e in
            Image(systemName: nom)
                .font(.system(size: max(5, e.taille * c), weight: .semibold))
                .foregroundStyle(couleur(i).opacity(e.opacite))
                .rotationEffect(.degrees(e.rotation))
                .position(x: e.x * w, y: e.y * h)
        }
    }

    private static let couleursAmpoules: [Color] = [
        Color(red: 1.0, green: 0.27, blue: 0.27), Color(red: 1.0, green: 0.82, blue: 0.3),
        Color(red: 0.3, green: 0.85, blue: 0.45), Color(red: 0.35, green: 0.65, blue: 1.0)
    ]

    private func guirlande(w: CGFloat, h: CGFloat, c: CGFloat) -> some View {
        ZStack {
            Path { p in
                p.move(to: CGPoint(x: 0, y: GeometrieDecor.courbeGuirlande(0) * h))
                for i in 1...32 {
                    let t = Double(i) / 32
                    p.addLine(to: CGPoint(x: t * w, y: GeometrieDecor.courbeGuirlande(t) * h))
                }
            }
            .stroke(Color.black.opacity(0.45), lineWidth: max(1, c * 0.008))
            ForEach(Array(elements.enumerated()), id: \.offset) { _, e in
                let couleur = DecorVue.couleursAmpoules[e.teinte % DecorVue.couleursAmpoules.count]
                Capsule()
                    .fill(couleur)
                    .frame(width: e.taille * c * 0.62, height: e.taille * c)
                    .shadow(color: couleur.opacity(0.9), radius: c * 0.025)
                    .rotationEffect(.degrees(e.rotation))
                    .position(x: e.x * w, y: e.y * h + e.taille * c * 0.45)
            }
        }
    }

    private func collines(w: CGFloat, h: CGFloat) -> some View {
        ZStack {
            Path { p in
                p.move(to: CGPoint(x: 0, y: h * 0.84))
                p.addQuadCurve(to: CGPoint(x: w, y: h * 0.8), control: CGPoint(x: w * 0.55, y: h * 0.66))
                p.addLine(to: CGPoint(x: w, y: h))
                p.addLine(to: CGPoint(x: 0, y: h))
                p.closeSubpath()
            }
            .fill(Color.white.opacity(0.22))
            Path { p in
                p.move(to: CGPoint(x: 0, y: h * 0.9))
                p.addQuadCurve(to: CGPoint(x: w, y: h * 0.92), control: CGPoint(x: w * 0.3, y: h * 0.78))
                p.addLine(to: CGPoint(x: w, y: h))
                p.addLine(to: CGPoint(x: 0, y: h))
                p.closeSubpath()
            }
            .fill(Color.white.opacity(0.35))
        }
    }

    private func aurore(w: CGFloat, h: CGFloat, c: CGFloat) -> some View {
        ZStack {
            Ellipse()
                .fill(Color(red: 0.36, green: 1.0, blue: 0.69).opacity(0.38))
                .frame(width: w * 1.2, height: h * 0.28)
                .rotationEffect(.degrees(-14))
                .position(x: w * 0.45, y: h * 0.2)
            Ellipse()
                .fill(Color(red: 0.69, green: 0.49, blue: 1.0).opacity(0.32))
                .frame(width: w * 1.0, height: h * 0.22)
                .rotationEffect(.degrees(10))
                .position(x: w * 0.62, y: h * 0.34)
        }
        .blur(radius: c * 0.07)
    }

    private func sucreOrge(w: CGFloat, c: CGFloat) -> some View {
        let bande = c * 0.075, rayure = c * 0.05
        return ZStack {
            Rectangle().fill(Color.white.opacity(0.92))
            HStack(spacing: rayure) {
                ForEach(0..<24, id: \.self) { _ in
                    Rectangle()
                        .fill(Color(red: 0.86, green: 0.1, blue: 0.18))
                        .frame(width: rayure, height: bande * 3)
                        .rotationEffect(.degrees(35))
                }
            }
        }
        .frame(width: w, height: bande)
        .clipped()
        .position(x: w / 2, y: bande / 2)
    }
}
#endif
