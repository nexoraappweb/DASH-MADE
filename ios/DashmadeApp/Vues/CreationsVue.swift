import SwiftUI
import DashmadeUI

/// Liste des créations enregistrées : modifier, dupliquer, supprimer.
struct CreationsVue: View {
    @Environment(Magasin.self) private var magasin
    @State private var aSupprimer: Creation?

    var body: some View {
        @Bindable var magasin = magasin
        NavigationStack {
            Group {
                if magasin.creations.isEmpty {
                    ContentUnavailableView {
                        Label("Aucune création", systemImage: "square.dashed")
                    } description: {
                        Text("Choisissez un modèle dans l'onglet Créer, personnalisez-le et enregistrez-le.")
                    } actions: {
                        Button("Voir les modèles") { magasin.onglet = .creer }
                            .buttonStyle(.borderedProminent)
                    }
                } else {
                    List {
                        ForEach(magasin.creations) { c in
                            Button { magasin.creationOuverte = c } label: { LigneCreation(creation: c) }
                                .buttonStyle(.plain)
                                .swipeActions(edge: .trailing) {
                                    Button(role: .destructive) { aSupprimer = c } label: { Label("Supprimer", systemImage: "trash") }
                                    Button { magasin.dupliquer(c) } label: { Label("Dupliquer", systemImage: "plus.square.on.square") }
                                        .tint(.indigo)
                                }
                                .contextMenu {
                                    Button { magasin.creationOuverte = c } label: { Label("Modifier", systemImage: "pencil") }
                                    Button { magasin.dupliquer(c) } label: { Label("Dupliquer", systemImage: "plus.square.on.square") }
                                    Button(role: .destructive) { aSupprimer = c } label: { Label("Supprimer", systemImage: "trash") }
                                }
                        }
                    }
                }
            }
            .navigationTitle("Mes créations")
            .sheet(item: $magasin.creationOuverte) { c in
                EditeurVue(creation: c, estNouvelle: false, typeInitial: magasin.typeConseille(pour: c))
            }
            .confirmationDialog("Supprimer « \(aSupprimer?.nom ?? "") » ?",
                                isPresented: Binding(get: { aSupprimer != nil }, set: { if !$0 { aSupprimer = nil } }),
                                titleVisibility: .visible, presenting: aSupprimer) { c in
                Button("Supprimer", role: .destructive) { magasin.supprimer(c) }
            } message: { _ in
                Text("La création, sa photo recadrée et son original seront effacés de cet iPhone. Les widgets qui l'affichaient passeront automatiquement à une autre création.")
            }
        }
    }
}

struct LigneCreation: View {
    @Environment(Magasin.self) private var magasin
    let creation: Creation

    var body: some View {
        HStack(spacing: 14) {
            ApercuCreation(creation: creation, cote: 76)
            VStack(alignment: .leading, spacing: 4) {
                Text(creation.nom).font(.headline).lineLimit(1)
                Text(magasin.nomUnivers(creation.univers)).font(.subheadline).foregroundStyle(.secondary)
                HStack(spacing: 6) {
                    if magasin.reglages.selectionCarPlay.contains(creation.id) {
                        Badge(texte: "CarPlay", symbole: "car.fill")
                    }
                    ForEach(TypeWidget.allCases.filter { magasin.reglages.creationParDefaut(pour: $0) == creation.id }) { t in
                        Badge(texte: t.libelle, symbole: t.symbole)
                    }
                }
                Text("Modifiée \(creation.modifieLe.formatted(.relative(presentation: .named)))")
                    .font(.caption)
                    .foregroundStyle(.tertiary)
            }
            Spacer(minLength: 0)
            Image(systemName: "chevron.right").foregroundStyle(.tertiary)
        }
        .padding(.vertical, 4)
        .contentShape(Rectangle())
    }
}

struct Badge: View {
    let texte: String
    let symbole: String
    var body: some View {
        Label(texte, systemImage: symbole)
            .font(.caption2.weight(.semibold))
            .padding(.horizontal, 7)
            .padding(.vertical, 3)
            .background(Color.accentColor.opacity(0.15), in: Capsule())
            .foregroundStyle(Color.accentColor)
    }
}
