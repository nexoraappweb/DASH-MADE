import SwiftUI
import UIKit
import DashmadeUI

/// Galerie des modèles, classés par univers (Noël, hiver, personnages, fonds, horloges, calendriers, météo, boutique).
struct GalerieVue: View {
    @Environment(Magasin.self) private var magasin
    @State private var recherche = ""
    @State private var univers: String?
    @State private var brouillon: Creation?

    private let colonnes = [GridItem(.adaptive(minimum: 158, maximum: 220), spacing: 16)]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    filtres
                    if modeles.isEmpty {
                        ContentUnavailableView.search(text: recherche)
                    } else {
                        LazyVGrid(columns: colonnes, spacing: 22) {
                            ForEach(modeles) { m in
                                Button { brouillon = Creation(modele: m) } label: { CarteModele(modele: m) }
                                    .buttonStyle(.plain)
                            }
                        }
                        .padding(.horizontal)
                    }
                    Text("Les personnages protégés (films, dessins animés, marques) ne sont pas fournis : l'univers « Personnages » utilise vos propres photos.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .padding()
                }
                .padding(.top, 8)
            }
            .navigationTitle("Créer")
            .searchable(text: $recherche, prompt: "Noël, neige, horloge, météo…")
            .sheet(item: $brouillon) { c in
                EditeurVue(creation: c, estNouvelle: true, typeInitial: magasin.modele(de: c)?.widgetConseille ?? .horloge)
            }
        }
    }

    private var modeles: [ModeleWidget] {
        let base = magasin.catalogue.rechercher(recherche)
        guard let univers else { return base }
        return base.filter { $0.univers == univers }
    }

    private var filtres: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                puce("Tous", symbole: "square.grid.3x3", id: nil)
                ForEach(magasin.catalogue.universUtilises) { u in
                    puce(u.nom, symbole: u.symbole, id: u.id)
                }
            }
            .padding(.horizontal)
        }
    }

    private func puce(_ nom: String, symbole: String, id: String?) -> some View {
        let actif = univers == id
        return Button {
            withAnimation(.snappy) { univers = id }
        } label: {
            Label(nom, systemImage: symbole)
                .font(.subheadline.weight(.semibold))
                .padding(.horizontal, 14)
                .padding(.vertical, 8)
                .background(actif ? Color.accentColor : Color(.secondarySystemBackground), in: Capsule())
                .foregroundStyle(actif ? Color.white : Color.primary)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(actif ? .isSelected : [])
    }
}

struct CarteModele: View {
    @Environment(Magasin.self) private var magasin
    let modele: ModeleWidget

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ApercuCreation(creation: Creation(modele: modele, id: UUID(), maintenant: .distantPast),
                           type: modele.widgetConseille, cote: 158)
            VStack(alignment: .leading, spacing: 2) {
                Text(modele.nom).font(.headline).lineLimit(1)
                HStack(spacing: 4) {
                    Image(systemName: modele.widgetConseille.symbole)
                    Text(modele.widgetConseille.libelle)
                    if modele.photoConseillee {
                        Text("· votre photo")
                    }
                }
                .font(.caption)
                .foregroundStyle(.secondary)
                if !modele.resume.isEmpty {
                    Text(modele.resume)
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .lineLimit(2)
                }
            }
        }
        .contentShape(Rectangle())
    }
}
