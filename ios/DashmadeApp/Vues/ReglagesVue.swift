import SwiftUI
import UIKit
import EventKit
import WeatherKit
import DashmadeUI

/// Réglages : accès au calendrier, lieu météo (WeatherKit), stockage partagé avec les widgets, confidentialité.
struct ReglagesVue: View {
    @Environment(Magasin.self) private var magasin
    @Environment(\.colorScheme) private var schema
    @Environment(\.openURL) private var ouvrirURL

    @State private var statutCalendrier = ServiceCalendrier.statut
    @State private var resultatMeteo: String?
    @State private var meteoEnCours = false
    @State private var positionEnCours = false
    @State private var attribution: WeatherAttribution?
    @State private var positionPonctuelle = PositionPonctuelle()

    var body: some View {
        NavigationStack {
            Form {
                sectionCalendrier
                sectionMeteo
                sectionPartage
                sectionConfidentialite
            }
            .navigationTitle("Réglages")
            .task { attribution = try? await WeatherService.shared.attribution }
            .onAppear { statutCalendrier = ServiceCalendrier.statut }
        }
    }

    // MARK: Calendrier

    private var sectionCalendrier: some View {
        Section {
            LabeledContent("Accès", value: libelle(statutCalendrier))
            switch statutCalendrier {
            case .notDetermined:
                Button("Autoriser l'accès au calendrier") {
                    Task {
                        _ = try? await ServiceCalendrier.demanderAcces()
                        statutCalendrier = ServiceCalendrier.statut
                        await magasin.auPremierPlan()
                    }
                }
            case .fullAccess:
                Button("Mettre à jour les widgets Calendrier") {
                    Task { await magasin.auPremierPlan() }
                }
            default:
                Button("Ouvrir les Réglages de l'iPhone") { ouvrirReglagesSysteme() }
            }
        } header: {
            Text("Calendrier")
        } footer: {
            Text("Lecture seule. Les titres, horaires et lieux de vos prochains événements sont affichés par le widget Calendrier et ne quittent pas votre iPhone.")
        }
    }

    private func libelle(_ s: EKAuthorizationStatus) -> String {
        switch s {
        case .fullAccess: return "Autorisé"
        case .notDetermined: return "Pas encore demandé"
        case .writeOnly: return "Ajout seulement (lecture refusée)"
        case .denied: return "Refusé"
        case .restricted: return "Restreint"
        @unknown default: return "Inconnu"
        }
    }

    // MARK: Météo

    private var sectionMeteo: some View {
        Section {
            LabeledContent("Lieu", value: magasin.reglages.lieuMeteo?.nom ?? "Aucun")
            NavigationLink("Chercher une ville") {
                RechercheVilleVue()
            }
            Button {
                Task { await utiliserPosition() }
            } label: {
                HStack {
                    Label("Utiliser ma position actuelle", systemImage: "location")
                    if positionEnCours { Spacer(); ProgressView() }
                }
            }
            .disabled(positionEnCours)
            if magasin.reglages.lieuMeteo != nil {
                Button {
                    Task { await actualiserMeteo() }
                } label: {
                    HStack {
                        Label("Actualiser la météo maintenant", systemImage: "arrow.clockwise")
                        if meteoEnCours { Spacer(); ProgressView() }
                    }
                }
                .disabled(meteoEnCours)
                Button("Retirer le lieu", role: .destructive) {
                    Task { await magasin.choisirLieu(nil) }
                }
            }
            etatMeteo
            if let resultatMeteo {
                Text(resultatMeteo).font(.footnote).foregroundStyle(.secondary)
            }
            attributionApple
        } header: {
            Text("Météo")
        } footer: {
            Text("Données fournies par Apple Weather (WeatherKit). Elles exigent l'abonnement Apple Developer et la capacité WeatherKit. Seules les coordonnées du lieu (arrondies à environ 1 km) sont envoyées à Apple. Sans données réelles, aucun chiffre n'est affiché.")
        }
    }

    @ViewBuilder
    private var etatMeteo: some View {
        switch magasin.donneesApercu.meteo {
        case .disponible(let m, let ancienne):
            LabeledContent("Dernier relevé", value: m.recueLe.formatted(date: .abbreviated, time: .shortened) + (ancienne ? " (ancien)" : ""))
        case .indisponible(let raison):
            LabeledContent("État", value: raison.message)
        case .none:
            EmptyView()
        }
    }

    @ViewBuilder
    private var attributionApple: some View {
        if let attribution {
            VStack(alignment: .leading, spacing: 6) {
                AsyncImage(url: schema == .dark ? attribution.combinedMarkDarkURL : attribution.combinedMarkLightURL) { image in
                    image.resizable().scaledToFit()
                } placeholder: {
                    Text("\u{F8FF} Weather").font(.footnote.weight(.semibold))
                }
                .frame(height: 14)
                Link("Sources des données et mentions légales", destination: attribution.legalPageURL)
                    .font(.footnote)
            }
        } else {
            Text("\u{F8FF} Weather").font(.footnote.weight(.semibold))
        }
    }

    private func actualiserMeteo() async {
        meteoEnCours = true
        defer { meteoEnCours = false }
        if let raison = await magasin.actualiserMeteo() {
            resultatMeteo = "Échec : \(raison.message)."
        } else {
            resultatMeteo = "Météo actualisée."
        }
    }

    private func utiliserPosition() async {
        positionEnCours = true
        defer { positionEnCours = false }
        do {
            let lieu = try await positionPonctuelle.obtenir()
            await magasin.choisirLieu(lieu)
            resultatMeteo = nil
        } catch {
            resultatMeteo = error.localizedDescription
        }
    }

    // MARK: Partage

    private var sectionPartage: some View {
        Section {
            LabeledContent("App Group", value: EspacePartage.identifiantAppGroup())
            LabeledContent("État", value: magasin.espace == nil ? "Indisponible" : "Disponible")
            LabeledContent("Créations", value: "\(magasin.creations.count)")
            Button("Actualiser tous les widgets") { magasin.actualiserWidgets() }
        } header: {
            Text("Partage avec les widgets")
        } footer: {
            Text("Les créations et les images recadrées sont enregistrées dans un dossier partagé (App Group) que l'extension de widgets lit.")
        }
    }

    private var sectionConfidentialite: some View {
        Section {
            Text("DASHMADE fonctionne sans compte et sans serveur : vos créations et vos photos restent sur cet iPhone. Seule la météo interroge un service en ligne (Apple Weather).")
                .font(.footnote)
            LabeledContent("Version", value: Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "—")
        } header: {
            Text("Confidentialité")
        }
    }

    private func ouvrirReglagesSysteme() {
        if let url = URL(string: UIApplication.openSettingsURLString) { ouvrirURL(url) }
    }
}

/// Recherche d'une ville pour la météo.
struct RechercheVilleVue: View {
    @Environment(Magasin.self) private var magasin
    @Environment(\.dismiss) private var dismiss
    @State private var texte = ""
    @State private var resultats: [Localisation.Resultat] = []
    @State private var recherche = false
    @State private var message: String?

    var body: some View {
        List {
            if recherche {
                ProgressView()
            }
            if let message {
                Text(message).foregroundStyle(.secondary)
            }
            ForEach(resultats) { r in
                Button {
                    Task {
                        await magasin.choisirLieu(Localisation.lieu(r))
                        dismiss()
                    }
                } label: {
                    VStack(alignment: .leading) {
                        Text(r.nom).foregroundStyle(.primary)
                        if !r.detail.isEmpty {
                            Text(r.detail).font(.caption).foregroundStyle(.secondary)
                        }
                    }
                }
            }
        }
        .navigationTitle("Ville")
        .searchable(text: $texte, placement: .navigationBarDrawer(displayMode: .always), prompt: "Grenoble, Lyon, Annecy…")
        .onSubmit(of: .search) { Task { await chercher() } }
        .task(id: texte) {
            // Recherche après une courte pause de saisie.
            guard texte.count >= 2 else { resultats = []; return }
            try? await Task.sleep(for: .milliseconds(450))
            guard !Task.isCancelled else { return }
            await chercher()
        }
    }

    private func chercher() async {
        recherche = true
        defer { recherche = false }
        do {
            resultats = try await Localisation.rechercher(texte)
            message = resultats.isEmpty ? "Aucun résultat." : nil
        } catch {
            if !Task.isCancelled { message = "Recherche impossible (connexion ?)." }
        }
    }
}
