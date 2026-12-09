import WidgetKit
import SwiftUI
import UIKit
import DashmadeUI

/// Accès au stockage partagé (App Group) depuis l'extension.
enum AccesPartage {
    static let catalogue: Catalogue? = try? Catalogue.integre()
    static func espace() -> EspacePartage? { try? EspacePartage.appGroup() }
}

struct EntreeDashmade: TimelineEntry {
    let date: Date
    let type: TypeWidget
    let creation: Creation
    let origine: ResolutionCreation.Origine
    /// Image recadrée 720 px (widget Photo uniquement).
    let image: UIImage?
    let donnees: DonneesWidget
}

/// Fournisseur de timeline commun aux quatre widgets.
/// Règles respectées : pas d'entrée par minute (l'heure est une date dynamique du système), entrées espacées
/// d'au moins 5 minutes, rechargements planifiés dans le budget quotidien (voir `Planification`, testée).
struct Fournisseur: AppIntentTimelineProvider {
    let type: TypeWidget

    func placeholder(in context: Context) -> EntreeDashmade {
        let r = ResolutionCreation.resoudre(idConfigure: nil, type: type, creations: [], reglages: ReglagesPartages(),
                                            catalogue: AccesPartage.catalogue)
        return EntreeDashmade(date: Date(), type: type, creation: r.creation, origine: r.origine, image: nil,
                              donnees: DonneesWidget(meteo: type == .meteo ? .indisponible(.pasEncoreDeDonnees) : nil,
                                                     calendrier: type == .calendrier ? .evenements([], copieDu: nil) : nil))
    }

    func snapshot(for configuration: ChoixCreationIntent, in context: Context) async -> EntreeDashmade {
        let maintenant = Date()
        let contexte = await preparer(configuration, maintenant: maintenant, reseau: !context.isPreview)
        return contexte.entree(a: maintenant)
    }

    func timeline(for configuration: ChoixCreationIntent, in context: Context) async -> Timeline<EntreeDashmade> {
        let maintenant = Date()
        let contexte = await preparer(configuration, maintenant: maintenant, reseau: true)
        let plan = Planification.plan(type: type, creation: contexte.creation, maintenant: maintenant,
                                      evenements: contexte.evenements, meteoReussie: contexte.meteoReussie)
        var dates = plan.dates
        if type == .meteo, let mesure = contexte.cacheMeteo {
            // Bascules honnêtes même si iOS retarde le rechargement : mention « relevé à » après 75 min,
            // puis « Météo indisponible » au-delà de 3 h.
            for d in [mesure.recueLe.addingTimeInterval(EtatMeteo.dureeFraiche),
                      mesure.recueLe.addingTimeInterval(EtatMeteo.dureeMax)] where d > maintenant {
                dates.append(d)
            }
            dates.sort()
        }
        return Timeline(entries: dates.map { contexte.entree(a: $0) }, policy: .after(plan.rechargement))
    }

    private func preparer(_ configuration: ChoixCreationIntent, maintenant: Date, reseau: Bool) async -> ContexteWidget {
        let espace = AccesPartage.espace()
        let creations = espace?.creations() ?? []
        let reglages = espace?.reglages() ?? ReglagesPartages()
        let r = ResolutionCreation.resoudre(idConfigure: configuration.creation?.id, type: type, creations: creations,
                                            reglages: reglages, catalogue: AccesPartage.catalogue)
        let image = type == .photo ? espace?.imageRendue(pour: r.creation) : nil

        var cacheMeteo: InstantaneMeteo?
        var erreurMeteo: RaisonMeteo?
        var meteoReussie: Bool?
        if type == .meteo {
            if let espace, reglages.lieuMeteo != nil {
                if reseau, ServiceMeteo.doitActualiser(cache: espace.meteoEnCache(), lieu: reglages.lieuMeteo, maintenant: maintenant) {
                    erreurMeteo = await ServiceMeteo.actualiser(lieu: reglages.lieuMeteo, espace: espace, maintenant: maintenant)
                }
                cacheMeteo = espace.meteoEnCache()
                meteoReussie = erreurMeteo == nil && cacheMeteo != nil
            } else {
                // Aucun lieu : rien à réessayer, l'app recharge le widget quand un lieu est choisi.
                meteoReussie = true
            }
        }

        var calendrier: EtatCalendrier?
        var evenements: [EvenementResume] = []
        if type == .calendrier {
            calendrier = SelectionEvenements.etat(directs: ServiceCalendrier.evenements(a: maintenant),
                                                  copie: espace?.calendrierEnregistre(), a: maintenant, nombre: 20)
            if case .evenements(let liste, _) = calendrier { evenements = liste }
        }

        return ContexteWidget(type: type, creation: r.creation, origine: r.origine, image: image,
                              lieu: reglages.lieuMeteo, cacheMeteo: cacheMeteo, erreurMeteo: erreurMeteo,
                              meteoReussie: meteoReussie, calendrier: calendrier, evenements: evenements)
    }
}

/// Tout ce qu'il faut pour produire les entrées d'une timeline.
struct ContexteWidget {
    let type: TypeWidget
    let creation: Creation
    let origine: ResolutionCreation.Origine
    let image: UIImage?
    let lieu: LieuMeteo?
    let cacheMeteo: InstantaneMeteo?
    let erreurMeteo: RaisonMeteo?
    let meteoReussie: Bool?
    let calendrier: EtatCalendrier?
    let evenements: [EvenementResume]

    /// L'état météo est réévalué pour chaque date : une donnée trop ancienne n'est jamais affichée.
    func entree(a date: Date) -> EntreeDashmade {
        let meteo: EtatMeteo? = type == .meteo
            ? EtatMeteo.evaluer(lieu: lieu, cache: cacheMeteo, erreur: erreurMeteo, maintenant: date)
            : nil
        return EntreeDashmade(date: date, type: type, creation: creation, origine: origine, image: image,
                              donnees: DonneesWidget(meteo: meteo, calendrier: calendrier))
    }
}

extension EntreeDashmade {
    /// Entrée d'aperçu Xcode à partir d'un modèle du catalogue. Météo : état « indisponible » (jamais de valeur inventée).
    static func apercu(_ type: TypeWidget, modele id: String) -> EntreeDashmade {
        let modele = AccesPartage.catalogue?.modele(id: id) ?? Catalogue.modeleDeSecours
        return EntreeDashmade(date: Date(), type: type, creation: Creation(modele: modele), origine: .modele, image: nil,
                              donnees: DonneesWidget(meteo: type == .meteo ? .indisponible(.lieuNonChoisi) : nil,
                                                     calendrier: type == .calendrier ? .nonAutorise : nil))
    }
}
