import Foundation

/// Énumération stockée en texte qui ne casse jamais la lecture d'un fichier :
/// une valeur inconnue (fichier créé par une version plus récente) est remplacée par `repli`.
public protocol EnumAvecRepli: RawRepresentable, CaseIterable, Codable, Hashable, Sendable where RawValue == String {
    static var repli: Self { get }
    var libelle: String { get }
}

extension EnumAvecRepli {
    public init(from decoder: Decoder) throws {
        let s = try decoder.singleValueContainer().decode(String.self)
        self = Self(rawValue: s) ?? Self.repli
    }
}

/// Les widgets proposés par l'extension. Tous sont de la famille systemSmall (seule famille affichée dans CarPlay).
public enum TypeWidget: String, EnumAvecRepli, Identifiable {
    case photo, horloge, calendrier, meteo
    public static let repli = TypeWidget.horloge
    public var id: String { rawValue }

    /// Identifiant WidgetKit (« kind »). Ne jamais le modifier : les widgets déjà installés le référencent.
    public var kind: String { "fr.dashmade.widget." + rawValue }

    public var libelle: String {
        switch self {
        case .photo: return "Photo"
        case .horloge: return "Horloge"
        case .calendrier: return "Calendrier"
        case .meteo: return "Météo"
        }
    }

    /// Description affichée dans la galerie de widgets (commence par un verbe, conseil Apple).
    public var descriptionGalerie: String {
        switch self {
        case .photo: return "Affichez votre photo et votre décor DASHMADE, avec l'heure."
        case .horloge: return "Gardez l'heure exacte sous les yeux, dans le style de votre création."
        case .calendrier: return "Voyez la date et vos prochains rendez-vous en un coup d'œil."
        case .meteo: return "Consultez la météo réelle du lieu choisi (données Apple Weather)."
        }
    }

    public var symbole: String {
        switch self {
        case .photo: return "photo"
        case .horloge: return "clock"
        case .calendrier: return "calendar"
        case .meteo: return "cloud.sun"
        }
    }
}

/// Décors dessinés par l'app (formes et symboles, aucune image de tiers).
public enum Decor: String, EnumAvecRepli {
    case aucun, neige, guirlande, etoiles, collines, aurore, sucreOrge = "sucre_orge", paillettes, neon
    public static let repli = Decor.aucun
    public var libelle: String {
        switch self {
        case .aucun: return "Aucun"
        case .neige: return "Flocons"
        case .guirlande: return "Guirlande"
        case .etoiles: return "Nuit étoilée"
        case .collines: return "Collines enneigées"
        case .aurore: return "Aurore"
        case .sucreOrge: return "Sucre d'orge"
        case .paillettes: return "Paillettes"
        case .neon: return "Néon"
        }
    }
}

public enum Typographie: String, EnumAvecRepli {
    case systeme, arrondie, serif, mono, etroite
    public static let repli = Typographie.arrondie
    public var libelle: String {
        switch self {
        case .systeme: return "Classique"
        case .arrondie: return "Arrondie"
        case .serif: return "Élégante"
        case .mono: return "Rétro"
        case .etroite: return "Compacte"
        }
    }
}

/// Styles d'horloge. Tous affichent l'heure EXACTE mise à jour par le système (pas de valeur figée).
public enum StyleHorloge: String, EnumAvecRepli {
    /// Grands chiffres HH:MM.
    case numerique
    /// Heures au-dessus, minutes en dessous.
    case empilee
    /// Deux tuiles façon affichage rétro.
    case tuiles
    /// Cadran décoratif : anneau des minutes rempli en continu par le système + heure au centre.
    case cadran
    public static let repli = StyleHorloge.numerique
    public var libelle: String {
        switch self {
        case .numerique: return "Numérique"
        case .empilee: return "Empilée"
        case .tuiles: return "Tuiles"
        case .cadran: return "Cadran"
        }
    }
    /// Ce style a besoin d'une entrée de timeline à chaque heure pleine (anneau des minutes).
    public var actualisationHoraire: Bool { self == .cadran }
}

public enum StylePhoto: String, EnumAvecRepli {
    /// Photo sur tout le widget (sur l'écran d'accueil) ; dans CarPlay, présentée en carte arrondie.
    case pleine
    /// Photo dans un cadre arrondi avec marge.
    case cadre
    /// Portrait rond (personnages).
    case rond
    public static let repli = StylePhoto.pleine
    public var libelle: String {
        switch self {
        case .pleine: return "Plein cadre"
        case .cadre: return "Carte"
        case .rond: return "Portrait"
        }
    }
}

/// Ce qui est écrit sur le widget Photo.
public enum TextePhoto: String, EnumAvecRepli {
    case heure, date, titre, aucun
    public static let repli = TextePhoto.heure
    public var libelle: String {
        switch self {
        case .heure: return "L'heure"
        case .date: return "La date"
        case .titre: return "Mon titre"
        case .aucun: return "Rien"
        }
    }
}

public enum UniteTemperature: String, EnumAvecRepli {
    case systeme, celsius, fahrenheit
    public static let repli = UniteTemperature.systeme
    public var libelle: String {
        switch self {
        case .systeme: return "Selon l'iPhone"
        case .celsius: return "°C"
        case .fahrenheit: return "°F"
        }
    }
}
