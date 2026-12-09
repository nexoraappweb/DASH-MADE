import SwiftUI
import UIKit
import DashmadeUI

struct RacineVue: View {
    @Environment(Magasin.self) private var magasin
    @Environment(\.scenePhase) private var phase

    var body: some View {
        @Bindable var magasin = magasin
        TabView(selection: $magasin.onglet) {
            Tab("Créer", systemImage: "sparkles", value: Onglet.creer) {
                GalerieVue()
            }
            Tab("Mes créations", systemImage: "square.grid.2x2", value: Onglet.creations) {
                CreationsVue()
            }
            Tab("CarPlay", systemImage: "car", value: Onglet.carPlay) {
                CarPlayVue()
            }
            Tab("Réglages", systemImage: "gearshape", value: Onglet.reglages) {
                ReglagesVue()
            }
        }
        .tint(Color(red: 0.95, green: 0.62, blue: 0.24))
        .onChange(of: phase) { _, nouvelle in
            if nouvelle == .active {
                Task { await magasin.auPremierPlan() }
            }
        }
        .alert("DASHMADE", isPresented: Binding(get: { magasin.erreur != nil }, set: { if !$0 { magasin.erreur = nil } })) {
            Button("OK", role: .cancel) { magasin.erreur = nil }
        } message: {
            Text(magasin.erreur ?? "")
        }
    }
}

/// Carte d'aperçu réutilisée par la galerie, la liste des créations et l'écran CarPlay.
struct ApercuCreation: View {
    @Environment(Magasin.self) private var magasin
    let creation: Creation
    var type: TypeWidget? = nil
    var mode: ModeApercu = .accueil
    var cote: CGFloat = 150
    /// Image fournie directement (éditeur, photo pas encore enregistrée).
    var imageForcee: UIImage? = nil

    var body: some View {
        let t = type ?? magasin.typeConseille(pour: creation)
        let image = (imageForcee ?? magasin.image(pour: creation)).map { Image(uiImage: $0) }
        ApercuWidget(type: t, creation: creation, image: image, donnees: magasin.donneesApercu, mode: mode, cote: cote)
            .shadow(color: .black.opacity(0.18), radius: 8, y: 4)
    }
}
