import SwiftUI
import WidgetKit
import DashmadeUI

/// Préparation de CarPlay : création par défaut de chaque widget, sélection, guide d'installation et limites.
struct CarPlayVue: View {
    @Environment(Magasin.self) private var magasin
    @State private var installes: [WidgetInfo] = []
    @State private var lectureInstalles = false

    var body: some View {
        NavigationStack {
            List {
                Section {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 14) {
                            ForEach(TypeWidget.allCases) { t in
                                let r = resolution(t)
                                VStack(spacing: 6) {
                                    ApercuCreation(creation: r.creation, type: t, mode: .carPlay, cote: 130)
                                    Text(t.libelle).font(.caption.weight(.semibold))
                                    Text(r.creation.nom).font(.caption2).foregroundStyle(.secondary).lineLimit(1)
                                }
                                .frame(width: 130)
                            }
                        }
                        .padding(.vertical, 6)
                    }
                    .listRowInsets(EdgeInsets(top: 8, leading: 16, bottom: 8, trailing: 16))
                } header: {
                    Text("Ce que vos widgets afficheront")
                } footer: {
                    Text("Aperçu indicatif, fond retiré comme dans CarPlay. Le rendu exact dépend de l'écran du véhicule.")
                }

                Section {
                    ForEach(TypeWidget.allCases) { t in
                        Picker(selection: parDefaut(t)) {
                            Text("Automatique").tag(UUID?.none)
                            ForEach(magasin.creations) { c in Text(c.nom).tag(Optional(c.id)) }
                        } label: {
                            Label(t.libelle, systemImage: t.symbole)
                        }
                    }
                } header: {
                    Text("Création affichée par défaut")
                } footer: {
                    Text("Utilisée quand aucun choix n'a été fait dans la configuration du widget (appui long sur le widget de l'iPhone > Modifier le widget). « Automatique » : votre sélection CarPlay, sinon la création la plus récente.")
                }

                Section {
                    if magasin.creations.isEmpty {
                        Text("Aucune création enregistrée.").foregroundStyle(.secondary)
                    }
                    ForEach(magasin.creations) { c in
                        Toggle(isOn: selection(c)) {
                            HStack(spacing: 12) {
                                ApercuCreation(creation: c, cote: 44)
                                Text(c.nom).lineLimit(1)
                            }
                        }
                    }
                } header: {
                    Text("Sélection CarPlay")
                } footer: {
                    Text("Ces créations sont proposées en premier lorsque vous configurez un widget DASHMADE.")
                }

                Section {
                    if lectureInstalles {
                        ProgressView()
                    } else if installes.isEmpty {
                        Text("iOS ne signale aucun widget DASHMADE installé pour le moment.")
                            .foregroundStyle(.secondary)
                    } else {
                        ForEach(TypeWidget.allCases) { t in
                            let n = installes.filter { $0.kind == t.kind }.count
                            if n > 0 {
                                LabeledContent(t.libelle, value: n == 1 ? "1 widget" : "\(n) widgets")
                            }
                        }
                    }
                    Button("Actualiser tous les widgets") { magasin.actualiserWidgets() }
                } header: {
                    Text("Widgets signalés par iOS")
                } footer: {
                    Text("Liste fournie par iOS (WidgetCenter). Elle ne précise pas si un widget est affiché dans CarPlay.")
                }

                Section {
                    Etape(numero: 1, texte: "Enregistrez au moins une création dans DASHMADE.")
                    Etape(numero: 2, texte: "Branchez ou connectez l'iPhone à la voiture, véhicule à l'arrêt.")
                    Etape(numero: 3, texte: "Sur l'iPhone : Réglages > Général > CarPlay > votre véhicule > Widgets.")
                    Etape(numero: 4, texte: "Ajoutez « DASHMADE Photo », « Horloge », « Calendrier » ou « Météo », puis ordonnez-les.")
                    Etape(numero: 5, texte: "Choisissez ici la création affichée par chaque widget.")
                } header: {
                    Text("Ajouter les widgets dans la voiture")
                }

                Section {
                    Limite(texte: "CarPlay affiche uniquement les petits widgets (systemSmall), agrandis, avec le fond retiré par le système.")
                    Limite(texte: "Aucune interaction dans la voiture : DASHMADE n'est pas une app CarPlay (catégories réservées par Apple). Le widget est purement visuel.")
                    Limite(texte: "Mises à jour limitées par iOS (environ 40 à 70 par jour). L'heure, elle, est mise à jour en direct par le système.")
                    Limite(texte: "La météo exige l'abonnement Apple Developer et la capacité WeatherKit. Sans données réelles : « Météo indisponible ».")
                    Limite(texte: "Batterie, vitesse ou informations du véhicule : aucune API ne les fournit à un widget. DASHMADE ne les affiche pas.")
                    Limite(texte: "iOS 26 ou ultérieur et un véhicule compatible CarPlay sont nécessaires.")
                } header: {
                    Text("Règles d'Apple")
                }
            }
            .navigationTitle("CarPlay")
            .task { await lireInstalles() }
            .refreshable { await lireInstalles() }
        }
    }

    private func resolution(_ t: TypeWidget) -> (creation: Creation, origine: ResolutionCreation.Origine) {
        ResolutionCreation.resoudre(idConfigure: nil, type: t, creations: magasin.creations,
                                    reglages: magasin.reglages, catalogue: magasin.catalogue)
    }

    private func parDefaut(_ t: TypeWidget) -> Binding<UUID?> {
        Binding(
            get: { magasin.reglages.creationParDefaut(pour: t) },
            set: { id in magasin.modifierReglages { $0.definirCreationParDefaut(id, pour: t) } }
        )
    }

    private func selection(_ c: Creation) -> Binding<Bool> {
        Binding(
            get: { magasin.reglages.selectionCarPlay.contains(c.id) },
            set: { actif in
                magasin.modifierReglages { r in
                    r.selectionCarPlay.removeAll { $0 == c.id }
                    if actif { r.selectionCarPlay.append(c.id) }
                }
            }
        )
    }

    private func lireInstalles() async {
        lectureInstalles = true
        defer { lectureInstalles = false }
        let tous = (try? await WidgetCenter.shared.currentConfigurations()) ?? []
        installes = tous.filter { $0.kind.hasPrefix("fr.dashmade.widget.") }
    }
}

private struct Etape: View {
    let numero: Int
    let texte: String
    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            Text("\(numero)")
                .font(.subheadline.weight(.bold))
                .frame(width: 24, height: 24)
                .background(Color.accentColor.opacity(0.18), in: Circle())
            Text(texte)
        }
    }
}

private struct Limite: View {
    let texte: String
    var body: some View {
        Label {
            Text(texte).font(.subheadline)
        } icon: {
            Image(systemName: "info.circle").foregroundStyle(.secondary)
        }
    }
}
