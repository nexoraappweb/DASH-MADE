import Foundation

/// Planification des timelines WidgetKit, conforme aux recommandations d'Apple :
/// - l'heure et la date sont affichées par le SYSTÈME (`Text(.currentDate, format:)`), sans entrée par minute ;
/// - les entrées sont espacées d'au moins 5 minutes (sauf la bascule d'heure qui suit immédiatement « maintenant ») ;
/// - les rechargements restent bien en dessous du budget quotidien (environ 40 à 70 par widget).
public enum Planification {
    /// Écart minimal entre deux entrées facultatives (recommandation Apple : environ 5 minutes).
    public static let ecartMinimal: TimeInterval = 5 * 60
    /// Nombre maximal d'entrées par timeline.
    public static let entreesMax = 48

    public struct Plan: Equatable, Sendable {
        /// Dates des entrées (la première est toujours « maintenant »).
        public var dates: [Date]
        /// Date à laquelle WidgetKit doit redemander une timeline (`.after`).
        public var rechargement: Date
    }

    /// - Parameters:
    ///   - evenements: événements connus (widget Calendrier) pour basculer au début et à la fin de chacun.
    ///   - meteoReussie: résultat de la dernière requête météo (widget Météo) ; nil si sans objet.
    public static func plan(type: TypeWidget, creation: Creation, maintenant: Date, evenements: [EvenementResume] = [],
                            meteoReussie: Bool? = nil, calendrier: Calendar = .current) -> Plan {
        var obligatoires: [Date] = []
        var facultatives: [Date] = []
        let rechargement: Date

        switch type {
        case .horloge, .photo:
            let horloge = type == .horloge || creation.textePhoto == .heure
            if horloge && creation.horloge.style.actualisationHoraire {
                // Anneau des minutes : une entrée à chaque heure pleine pendant 24 h.
                obligatoires = heuresPleines(apres: maintenant, nombre: 24, calendrier: calendrier)
                rechargement = obligatoires.last ?? maintenant.addingTimeInterval(24 * 3600)
            } else {
                // L'heure et la date s'actualisent seules : un rechargement de confort toutes les 12 h suffit
                // (l'app recharge les widgets dès qu'une création change).
                rechargement = maintenant.addingTimeInterval(12 * 3600)
            }
        case .calendrier:
            let limite = maintenant.addingTimeInterval(12 * 3600)
            for e in evenements {
                for d in [e.debut, e.fin] where d > maintenant && d <= limite { facultatives.append(d) }
            }
            // Nouveaux rendez-vous saisis ailleurs : relecture toutes les heures (24 rechargements par jour).
            rechargement = maintenant.addingTimeInterval(3600)
        case .meteo:
            // 45 min après une réussite (32 par jour), 15 min après un échec pour réessayer vite.
            rechargement = maintenant.addingTimeInterval(meteoReussie == false ? 15 * 60 : 45 * 60)
        }

        var dates = [maintenant]
        for d in obligatoires.sorted() where d > maintenant { dates.append(d) }
        for d in facultatives.sorted() where dates.allSatisfy({ abs($0.timeIntervalSince(d)) >= ecartMinimal }) {
            dates.append(d)
        }
        dates.sort()
        if dates.count > entreesMax { dates = Array(dates.prefix(entreesMax)) }
        return Plan(dates: dates, rechargement: max(rechargement, maintenant.addingTimeInterval(ecartMinimal)))
    }

    /// Prochaines heures pleines strictement après `date`.
    public static func heuresPleines(apres date: Date, nombre: Int, calendrier: Calendar = .current) -> [Date] {
        guard nombre > 0, let debut = calendrier.dateInterval(of: .hour, for: date)?.start else { return [] }
        return (1...nombre).compactMap { calendrier.date(byAdding: .hour, value: $0, to: debut) }
    }

    /// Intervalle de l'heure en cours (pour l'anneau des minutes du cadran).
    public static func heureEnCours(_ date: Date, calendrier: Calendar = .current) -> ClosedRange<Date> {
        let i = calendrier.dateInterval(of: .hour, for: date) ?? DateInterval(start: date, duration: 3600)
        return i.start...i.end
    }
}

/// Choix de la création affichée par un widget.
public enum ResolutionCreation {
    public enum Origine: Equatable, Sendable {
        /// Choisie dans la configuration du widget.
        case configuration
        /// Création par défaut définie dans l'app pour ce type de widget.
        case parDefaut
        /// Première création de la sélection CarPlay.
        case selection
        /// Création la plus récente.
        case recente
        /// Aucune création : modèle du catalogue conseillé pour ce widget.
        case modele
    }

    /// Ordre de priorité : configuration du widget → défaut de l'app → sélection CarPlay → plus récente → modèle.
    /// Garantit qu'un widget n'est jamais vide, même si la configuration n'est pas modifiable depuis la voiture.
    public static func resoudre(idConfigure: UUID?, type: TypeWidget, creations: [Creation], reglages: ReglagesPartages,
                                catalogue: Catalogue?) -> (creation: Creation, origine: Origine) {
        func trouver(_ id: UUID?) -> Creation? { id.flatMap { i in creations.first { $0.id == i } } }
        if let c = trouver(idConfigure) { return (c, .configuration) }
        if let c = trouver(reglages.creationParDefaut(pour: type)) { return (c, .parDefaut) }
        if let c = reglages.selectionCarPlay.lazy.compactMap({ trouver($0) }).first { return (c, .selection) }
        if let c = creations.max(by: { $0.modifieLe < $1.modifieLe }) { return (c, .recente) }
        let modele = catalogue?.modelesVisibles.first { $0.widgetConseille == type } ?? catalogue?.modelesVisibles.first
            ?? Catalogue.modeleDeSecours
        // Identifiant stable dérivé du modèle : l'aperçu ne « clignote » pas entre deux rechargements.
        return (Creation(modele: modele, id: idStable(modele.id), maintenant: Date(timeIntervalSince1970: 0)), .modele)
    }

    /// Créations proposées dans la configuration du widget : sélection CarPlay d'abord, puis les autres.
    public static func suggestions(creations: [Creation], reglages: ReglagesPartages) -> [Creation] {
        let selection = reglages.selectionCarPlay.compactMap { id in creations.first { $0.id == id } }
        let autres = creations.filter { c in !selection.contains { $0.id == c.id } }.sorted { $0.modifieLe > $1.modifieLe }
        return selection + autres
    }

    /// UUID déterministe (version 5 simplifiée, FNV-1a) pour un texte.
    static func idStable(_ texte: String) -> UUID {
        var h1: UInt64 = 0xcbf29ce484222325, h2: UInt64 = 0x84222325cbf29ce4
        for b in texte.utf8 {
            h1 = (h1 ^ UInt64(b)) &* 0x100000001b3
            h2 = (h2 ^ UInt64(b)) &* 0x100000001b3 &+ 0x9e3779b97f4a7c15
        }
        var o = [UInt8](repeating: 0, count: 16)
        for i in 0..<8 { o[i] = UInt8((h1 >> (8 * UInt64(i))) & 0xff); o[8 + i] = UInt8((h2 >> (8 * UInt64(i))) & 0xff) }
        o[6] = (o[6] & 0x0f) | 0x50; o[8] = (o[8] & 0x3f) | 0x80
        return UUID(uuid: (o[0], o[1], o[2], o[3], o[4], o[5], o[6], o[7], o[8], o[9], o[10], o[11], o[12], o[13], o[14], o[15]))
    }
}
