import SwiftUI
import UIKit
import Observation
import WidgetKit
import DashmadeUI

enum Onglet: Hashable {
    case creer, creations, carPlay, reglages
}

/// État de l'application : catalogue, créations et réglages partagés avec les widgets (App Group).
@MainActor
@Observable
final class Magasin {
    private(set) var catalogue: Catalogue
    private(set) var creations: [Creation] = []
    private(set) var reglages = ReglagesPartages()
    /// Données réelles (météo en cache, calendrier) utilisées par les aperçus. Jamais de valeur inventée.
    private(set) var donneesApercu = DonneesWidget()
    var erreur: String?
    var onglet: Onglet = .creer
    /// Création ouverte dans l'éditeur (depuis « Mes créations » ou un widget).
    var creationOuverte: Creation?

    let espace: EspacePartage?
    @ObservationIgnored private var cacheImages: [String: UIImage] = [:]

    init() {
        if let c = try? Catalogue.integre() {
            catalogue = c
        } else {
            catalogue = Catalogue(univers: [Univers(id: "horloges", nom: "Horloges")], modeles: [Catalogue.modeleDeSecours])
        }
        do {
            espace = try EspacePartage.appGroup()
        } catch {
            espace = nil
            erreur = "Stockage partagé indisponible : \(error). Vérifiez l'App Group dans Xcode (voir la documentation)."
        }
        recharger()
    }

    // MARK: Lecture

    func recharger() {
        creations = espace?.creations() ?? []
        reglages = espace?.reglages() ?? ReglagesPartages()
        actualiserDonneesApercu()
    }

    func actualiserDonneesApercu() {
        let maintenant = Date()
        let meteo = EtatMeteo.evaluer(lieu: reglages.lieuMeteo, cache: espace?.meteoEnCache(), erreur: nil, maintenant: maintenant)
        let calendrier = SelectionEvenements.etat(directs: ServiceCalendrier.evenements(a: maintenant), copie: nil,
                                                  a: maintenant, nombre: 20)
        donneesApercu = DonneesWidget(meteo: meteo, calendrier: calendrier)
    }

    func image(pour creation: Creation) -> UIImage? {
        guard let nom = creation.photo?.fichierRendu, let espace else { return nil }
        if let i = cacheImages[nom] { return i }
        let i = espace.imageRendue(pour: creation)
        if let i { cacheImages[nom] = i }
        return i
    }

    func modele(de creation: Creation) -> ModeleWidget? { catalogue.modele(id: creation.modeleID) }

    func typeConseille(pour creation: Creation) -> TypeWidget {
        if creation.aUnePhoto { return .photo }
        return modele(de: creation)?.widgetConseille ?? .horloge
    }

    func nomUnivers(_ id: String) -> String { catalogue.univers.first { $0.id == id }?.nom ?? id }

    // MARK: Écriture

    /// Enregistre la création, avec éventuellement une nouvelle photo (original réduit + rendu 720 px).
    @discardableResult
    func enregistrer(_ creation: Creation, nouvellePhoto: PhotoPreparee? = nil) -> Creation? {
        guard let espace else {
            erreur = "Impossible d'enregistrer : le stockage partagé avec les widgets est indisponible."
            return nil
        }
        do {
            var c = creation
            if let p = nouvellePhoto {
                let revision = (creation.photo?.revision ?? 0) + 1
                let noms = EspacePartage.nomsFichiers(creation: c.id, revision: revision)
                try espace.ecrireOriginal(p.original, nom: noms.original)
                try espace.ecrireImage(p.rendu, nom: noms.rendu)
                c.photo = PhotoCreation(fichierOriginal: noms.original, fichierRendu: noms.rendu,
                                        largeurOriginal: p.largeur, hauteurOriginal: p.hauteur,
                                        recadrage: p.recadrage, revision: revision)
            }
            let enregistree = try espace.enregistrer(c)
            _ = espace.nettoyerImages()
            cacheImages = [:]
            recharger()
            actualiserWidgets()
            return enregistree
        } catch {
            erreur = "Enregistrement impossible : \(error)"
            return nil
        }
    }

    func supprimer(_ creation: Creation) {
        guard let espace else { return }
        do {
            try espace.supprimer(id: creation.id)
            _ = espace.nettoyerImages()
            cacheImages = [:]
            recharger()
            actualiserWidgets()
        } catch {
            erreur = "Suppression impossible : \(error)"
        }
    }

    /// Copie indépendante (les fichiers de la photo sont dupliqués : supprimer l'une n'affecte pas l'autre).
    func dupliquer(_ creation: Creation) {
        guard let espace else { return }
        var copie = creation
        copie.id = UUID()
        copie.nom = String("\(creation.nom) (copie)".prefix(Creation.longueurMaxNom))
        copie.creeLe = Date()
        do {
            if let photo = creation.photo {
                let noms = EspacePartage.nomsFichiers(creation: copie.id, revision: 1)
                if let rendu = espace.donneesImage(photo.fichierRendu) { try espace.ecrireImage(rendu, nom: noms.rendu) }
                if let original = try? Data(contentsOf: espace.urlOriginal(photo.fichierOriginal)) {
                    try espace.ecrireOriginal(original, nom: noms.original)
                }
                copie.photo?.fichierRendu = noms.rendu
                copie.photo?.fichierOriginal = noms.original
                copie.photo?.revision = 1
            }
            try espace.enregistrer(copie)
            recharger()
            actualiserWidgets()
        } catch {
            erreur = "Duplication impossible : \(error)"
        }
    }

    func modifierReglages(_ modification: (inout ReglagesPartages) -> Void) {
        guard let espace else { return }
        var r = reglages
        modification(&r)
        do {
            try espace.enregistrerReglages(r)
            recharger()
            actualiserWidgets()
        } catch {
            erreur = "Réglages non enregistrés : \(error)"
        }
    }

    func actualiserWidgets() {
        WidgetCenter.shared.reloadAllTimelines()
    }

    // MARK: Données externes

    /// Au retour au premier plan : copie du calendrier pour les widgets et météo si le cache est ancien.
    func auPremierPlan() async {
        recharger()
        guard let espace else { return }
        ServiceCalendrier.enregistrerCopie(dans: espace)
        WidgetCenter.shared.reloadTimelines(ofKind: TypeWidget.calendrier.kind)
        if ServiceMeteo.doitActualiser(cache: espace.meteoEnCache(), lieu: reglages.lieuMeteo) {
            _ = await actualiserMeteo()
        }
    }

    /// Interroge WeatherKit (données réelles uniquement). Renvoie la raison de l'échec éventuel.
    func actualiserMeteo() async -> RaisonMeteo? {
        guard let espace else { return .inconnue }
        let raison = await ServiceMeteo.actualiser(lieu: reglages.lieuMeteo, espace: espace)
        actualiserDonneesApercu()
        WidgetCenter.shared.reloadTimelines(ofKind: TypeWidget.meteo.kind)
        return raison
    }

    func choisirLieu(_ lieu: LieuMeteo?) async {
        modifierReglages { $0.lieuMeteo = lieu }
        espace?.effacerMeteo()
        if lieu != nil { _ = await actualiserMeteo() } else { actualiserDonneesApercu() }
    }

    // MARK: Liens

    /// `dashmade://creation/<id>` (depuis un widget de l'écran d'accueil) ou `dashmade://creer`.
    func ouvrir(_ url: URL) {
        guard url.scheme == "dashmade" else { return }
        if url.host == "creation", let id = UUID(uuidString: url.lastPathComponent),
           let c = creations.first(where: { $0.id == id }) {
            onglet = .creations
            creationOuverte = c
        } else {
            onglet = .creer
        }
    }
}
