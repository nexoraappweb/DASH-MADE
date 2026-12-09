import Foundation

/// Résumé d'un événement de calendrier (lu avec EventKit, avec l'autorisation de l'utilisateur).
public struct EvenementResume: Codable, Hashable, Identifiable, Sendable {
    public var id: String
    public var titre: String
    public var debut: Date
    public var fin: Date
    public var journeeEntiere: Bool
    public var couleur: Couleur?
    public var lieu: String?

    public init(id: String, titre: String, debut: Date, fin: Date, journeeEntiere: Bool = false,
                couleur: Couleur? = nil, lieu: String? = nil) {
        self.id = id
        self.titre = titre.isEmpty ? "Sans titre" : titre
        self.debut = debut
        self.fin = max(fin, debut)
        self.journeeEntiere = journeeEntiere
        self.couleur = couleur
        self.lieu = lieu
    }

    public func enCours(a date: Date) -> Bool { debut <= date && date < fin }

    enum CodingKeys: String, CodingKey { case id, titre, debut, fin, journeeEntiere = "journee_entiere", couleur, lieu }
}

/// Copie des prochains événements écrite par l'app, utilisée par le widget s'il ne peut pas lire EventKit lui-même.
public struct InstantaneCalendrier: Codable, Hashable, Sendable {
    public var evenements: [EvenementResume]
    public var enregistreLe: Date

    public init(evenements: [EvenementResume], enregistreLe: Date) { self.evenements = evenements; self.enregistreLe = enregistreLe }

    /// Au-delà de cette durée, la copie n'est plus utilisée (des rendez-vous ont pu changer).
    public static let dureeValidite: TimeInterval = 12 * 3600

    public func estUtilisable(a date: Date) -> Bool {
        let age = date.timeIntervalSince(enregistreLe)
        return age >= -60 && age < InstantaneCalendrier.dureeValidite
    }

    enum CodingKeys: String, CodingKey { case evenements, enregistreLe = "enregistre_le" }
}

/// Ce que le widget Calendrier doit afficher.
public enum EtatCalendrier: Hashable, Sendable {
    /// Événements à venir (éventuellement aucun), et date de la copie si elle vient de l'app.
    case evenements([EvenementResume], copieDu: Date?)
    case nonAutorise
}

public enum SelectionEvenements {
    /// Horizon de recherche des événements.
    public static let horizon: TimeInterval = 36 * 3600

    /// Prochains événements à afficher à `date` : en cours ou à venir, les horaires d'abord par ordre de début,
    /// puis les journées entières du jour. Les événements terminés sont exclus.
    public static func prochains(_ liste: [EvenementResume], a date: Date, nombre: Int, calendrier: Calendar = .current) -> [EvenementResume] {
        guard nombre > 0 else { return [] }
        let limite = date.addingTimeInterval(horizon)
        let actifs = liste.filter { $0.fin > date && $0.debut < limite }
        let horaires = actifs.filter { !$0.journeeEntiere }.sorted { ($0.debut, $0.titre) < ($1.debut, $1.titre) }
        let journees = actifs.filter { $0.journeeEntiere && (calendrier.isDate($0.debut, inSameDayAs: date) || $0.enCours(a: date)) }
            .sorted { $0.titre < $1.titre }
        var resultat: [EvenementResume] = []
        for e in horaires + journees where !resultat.contains(where: { $0.id == e.id }) {
            resultat.append(e)
            if resultat.count == nombre { break }
        }
        return resultat
    }

    /// Décide la source à utiliser : lecture directe (EventKit autorisé dans l'extension), sinon copie de l'app.
    public static func etat(directs: [EvenementResume]?, copie: InstantaneCalendrier?, a date: Date, nombre: Int) -> EtatCalendrier {
        if let directs { return .evenements(prochains(directs, a: date, nombre: nombre), copieDu: nil) }
        if let copie, copie.estUtilisable(a: date) {
            return .evenements(prochains(copie.evenements, a: date, nombre: nombre), copieDu: copie.enregistreLe)
        }
        return .nonAutorise
    }
}
