import SwiftUI
import UIKit
import DashmadeUI

/// Recadrage carré : glisser pour cadrer, pincer (ou curseur) pour zoomer. La géométrie (bornes, zone exportée)
/// est calculée par DashmadeKit (`RecadrageCarre`), testée indépendamment de l'interface.
struct RecadrageVue: View {
    let source: PhotoSource
    let valider: (EtatRecadrage) -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var etat: EtatRecadrage
    @State private var departGlissement: EtatRecadrage?
    @State private var departZoom: EtatRecadrage?

    init(source: PhotoSource, etatInitial: EtatRecadrage, valider: @escaping (EtatRecadrage) -> Void) {
        self.source = source
        self.valider = valider
        _etat = State(initialValue: RecadrageCarre.borner(etatInitial, largeur: Double(source.largeur), hauteur: Double(source.hauteur)))
    }

    private var largeur: Double { Double(source.largeur) }
    private var hauteur: Double { Double(source.hauteur) }

    var body: some View {
        NavigationStack {
            VStack(spacing: 20) {
                GeometryReader { geo in
                    let cote = min(geo.size.width, geo.size.height)
                    let taille = RecadrageCarre.tailleAffichee(largeur: largeur, hauteur: hauteur, zoom: etat.zoom)
                    ZStack {
                        Image(uiImage: source.image)
                            .resizable()
                            .frame(width: taille.largeur * cote, height: taille.hauteur * cote)
                            .offset(x: etat.decalageX * cote, y: etat.decalageY * cote)
                        grille
                    }
                    .frame(width: cote, height: cote)
                    .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 28, style: .continuous).strokeBorder(.white.opacity(0.8), lineWidth: 2))
                    .contentShape(Rectangle())
                    .gesture(glisser(cote: cote).simultaneously(with: pincer))
                    .position(x: geo.size.width / 2, y: geo.size.height / 2)
                    .accessibilityLabel("Zone de recadrage")
                    .accessibilityHint("Faites glisser pour déplacer la photo, pincez pour zoomer.")
                }
                .aspectRatio(1, contentMode: .fit)
                .padding(.horizontal)

                HStack(spacing: 12) {
                    Image(systemName: "minus.magnifyingglass")
                    Slider(value: zoom, in: RecadrageCarre.zoomMin...RecadrageCarre.zoomMax)
                    Image(systemName: "plus.magnifyingglass")
                }
                .foregroundStyle(.secondary)
                .padding(.horizontal, 24)

                Text("Faites glisser pour cadrer, pincez pour zoomer. Le widget affichera exactement ce carré.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal)

                Button("Réinitialiser") {
                    withAnimation(.snappy) { etat = .initial }
                }
                Spacer(minLength: 0)
            }
            .padding(.top)
            .background(Color.black.opacity(0.92))
            .preferredColorScheme(.dark)
            .navigationTitle("Recadrer")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Annuler") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Valider") {
                        valider(etat)
                        dismiss()
                    }
                    .fontWeight(.semibold)
                }
            }
        }
    }

    /// Grille des tiers pour aider à composer.
    private var grille: some View {
        GeometryReader { g in
            Path { p in
                for i in 1...2 {
                    let x = g.size.width * CGFloat(i) / 3, y = g.size.height * CGFloat(i) / 3
                    p.move(to: CGPoint(x: x, y: 0)); p.addLine(to: CGPoint(x: x, y: g.size.height))
                    p.move(to: CGPoint(x: 0, y: y)); p.addLine(to: CGPoint(x: g.size.width, y: y))
                }
            }
            .stroke(.white.opacity(0.35), lineWidth: 1)
        }
        .allowsHitTesting(false)
    }

    private var zoom: Binding<Double> {
        Binding(
            get: { etat.zoom },
            set: { nouveau in
                var e = etat
                e.zoom = nouveau
                etat = RecadrageCarre.borner(e, largeur: largeur, hauteur: hauteur)
            }
        )
    }

    private func glisser(cote: CGFloat) -> some Gesture {
        DragGesture(minimumDistance: 0)
            .onChanged { valeur in
                let depart = departGlissement ?? etat
                if departGlissement == nil { departGlissement = etat }
                etat = RecadrageCarre.deplacer(depart, de: valeur.translation.width, valeur.translation.height,
                                               cote: Double(cote), largeur: largeur, hauteur: hauteur)
            }
            .onEnded { _ in departGlissement = nil }
    }

    private var pincer: some Gesture {
        MagnifyGesture()
            .onChanged { valeur in
                let depart = departZoom ?? etat
                if departZoom == nil { departZoom = etat }
                var e = depart
                e.zoom = depart.zoom * valeur.magnification
                etat = RecadrageCarre.borner(e, largeur: largeur, hauteur: hauteur)
            }
            .onEnded { _ in departZoom = nil }
    }
}
