import Foundation

/// Dernière météo RÉELLE reçue d'Apple Weather (WeatherKit). Aucune valeur n'est jamais inventée :
/// si ce cache n'existe pas ou est trop ancien, le widget affiche « Météo indisponible ».
public struct InstantaneMeteo: Codable, Hashable, Sendable {
    public var lieu: String
    public var latitude: Double
    public var longitude: Double
    /// Températures en degrés Celsius (conversion à l'affichage).
    public var temperature: Double
    public var minimum: Double?
    public var maximum: Double?
    /// Nom de symbole SF Symbols fourni par WeatherKit (`CurrentWeather.symbolName`).
    public var symbole: String
    /// Description localisée fournie par WeatherKit.
    public var condition: String
    /// Moment de la réception sur l'iPhone.
    public var recueLe: Date
    /// Moment de l'observation indiqué par Apple Weather.
    public var observeeLe: Date?
    public var lienLegal: String?

    public init(lieu: String, latitude: Double, longitude: Double, temperature: Double, minimum: Double? = nil,
                maximum: Double? = nil, symbole: String, condition: String, recueLe: Date, observeeLe: Date? = nil,
                lienLegal: String? = nil) {
        self.lieu = lieu; self.latitude = latitude; self.longitude = longitude; self.temperature = temperature
        self.minimum = minimum; self.maximum = maximum; self.symbole = symbole; self.condition = condition
        self.recueLe = recueLe; self.observeeLe = observeeLe; self.lienLegal = lienLegal
    }

    /// Ces données concernent-elles ce lieu ? (tolérance d'environ 2 km)
    public func concerne(_ lieu: LieuMeteo) -> Bool {
        abs(latitude - lieu.latitude) < 0.02 && abs(longitude - lieu.longitude) < 0.02
    }

    enum CodingKeys: String, CodingKey {
        case lieu, latitude, longitude, temperature, minimum, maximum, symbole, condition
        case recueLe = "recue_le", observeeLe = "observee_le", lienLegal = "lien_legal"
    }
}

/// Ce que le widget Météo doit afficher.
public enum EtatMeteo: Hashable, Sendable {
    case disponible(InstantaneMeteo, ancienne: Bool)
    case indisponible(RaisonMeteo)

    /// Durée pendant laquelle une mesure est considérée comme récente.
    public static let dureeFraiche: TimeInterval = 75 * 60
    /// Au-delà, la mesure n'est plus affichée du tout (elle pourrait tromper).
    public static let dureeMax: TimeInterval = 3 * 3600

    /// Décide quoi afficher à partir du lieu choisi, du cache et de l'éventuelle erreur de la dernière requête.
    public static func evaluer(lieu: LieuMeteo?, cache: InstantaneMeteo?, erreur: RaisonMeteo?, maintenant: Date) -> EtatMeteo {
        guard let lieu, lieu.estValide else { return .indisponible(.lieuNonChoisi) }
        if let cache, cache.concerne(lieu) {
            let age = maintenant.timeIntervalSince(cache.recueLe)
            if age >= -60, age < dureeMax { return .disponible(cache, ancienne: age > dureeFraiche) }
        }
        return .indisponible(erreur ?? .pasEncoreDeDonnees)
    }
}

public enum RaisonMeteo: String, Codable, Hashable, Sendable {
    case lieuNonChoisi
    case pasEncoreDeDonnees
    /// WeatherKit refuse la requête : capacité absente ou compte sans Apple Developer Program.
    case serviceNonAutorise
    case reseau
    case inconnue

    public var message: String {
        switch self {
        case .lieuNonChoisi: return "Choisissez un lieu dans DASHMADE"
        case .pasEncoreDeDonnees: return "Météo en attente"
        case .serviceNonAutorise: return "Service météo non activé"
        case .reseau: return "Hors connexion"
        case .inconnue: return "Météo indisponible"
        }
    }
}

public enum FormatTemperature {
    /// Convertit et arrondit : « 12° ». `systemeMetrique` reflète le réglage de l'iPhone quand l'unité est « système ».
    public static func texte(celsius: Double, unite: UniteTemperature, systemeMetrique: Bool) -> String {
        guard celsius.isFinite else { return "—" }
        let fahrenheit: Bool
        switch unite {
        case .celsius: fahrenheit = false
        case .fahrenheit: fahrenheit = true
        case .systeme: fahrenheit = !systemeMetrique
        }
        let v = fahrenheit ? celsius * 9 / 5 + 32 : celsius
        return "\(Int(v.rounded()))°"
    }

    /// « 4° / 11° » (minimum / maximum), ou nil si l'une des valeurs manque.
    public static func minMax(_ m: InstantaneMeteo, unite: UniteTemperature, systemeMetrique: Bool) -> String? {
        guard let mi = m.minimum, let ma = m.maximum else { return nil }
        return texte(celsius: mi, unite: unite, systemeMetrique: systemeMetrique) + " / " + texte(celsius: ma, unite: unite, systemeMetrique: systemeMetrique)
    }
}
