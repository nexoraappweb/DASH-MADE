import Foundation

/// Couleur indépendante de l'interface (RVB + opacité, valeurs de 0 à 1).
/// Stockée en hexadécimal (« #RRGGBB » ou « #RRGGBBAA ») dans les fichiers partagés.
public struct Couleur: Hashable, Sendable {
    public var rouge: Double
    public var vert: Double
    public var bleu: Double
    public var opacite: Double

    public init(rouge: Double, vert: Double, bleu: Double, opacite: Double = 1) {
        self.rouge = Couleur.borne(rouge)
        self.vert = Couleur.borne(vert)
        self.bleu = Couleur.borne(bleu)
        self.opacite = Couleur.borne(opacite)
    }

    /// Lit « #RGB », « #RRGGBB » ou « #RRGGBBAA » (avec ou sans « # »). Renvoie nil si invalide.
    public init?(hex: String) {
        var s = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.hasPrefix("#") { s.removeFirst() }
        if s.count == 3 { s = s.map { "\($0)\($0)" }.joined() }
        guard s.count == 6 || s.count == 8, s.allSatisfy(\.isHexDigit), let v = UInt64(s, radix: 16) else { return nil }
        if s.count == 6 {
            self.init(rouge: Double((v >> 16) & 0xFF) / 255, vert: Double((v >> 8) & 0xFF) / 255, bleu: Double(v & 0xFF) / 255)
        } else {
            self.init(rouge: Double((v >> 24) & 0xFF) / 255, vert: Double((v >> 16) & 0xFF) / 255,
                      bleu: Double((v >> 8) & 0xFF) / 255, opacite: Double(v & 0xFF) / 255)
        }
    }

    /// Représentation hexadécimale en majuscules ; l'opacité n'est écrite que si elle n'est pas 1.
    public var hex: String {
        func h(_ x: Double) -> String { String(format: "%02X", Int((x * 255).rounded())) }
        return "#" + h(rouge) + h(vert) + h(bleu) + (opacite < 1 ? h(opacite) : "")
    }

    /// Luminance relative (WCAG 2.x), sans tenir compte de l'opacité.
    public var luminance: Double {
        func lin(_ c: Double) -> Double { c <= 0.03928 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4) }
        return 0.2126 * lin(rouge) + 0.7152 * lin(vert) + 0.0722 * lin(bleu)
    }

    /// Rapport de contraste WCAG entre deux couleurs opaques (de 1 à 21).
    public func contraste(avec autre: Couleur) -> Double {
        let a = luminance, b = autre.luminance
        return (max(a, b) + 0.05) / (min(a, b) + 0.05)
    }

    /// Mélange linéaire (t = 0 : self, t = 1 : autre).
    public func melange(avec autre: Couleur, _ t: Double) -> Couleur {
        let t = Couleur.borne(t)
        return Couleur(rouge: rouge + (autre.rouge - rouge) * t, vert: vert + (autre.vert - vert) * t,
                       bleu: bleu + (autre.bleu - bleu) * t, opacite: opacite + (autre.opacite - opacite) * t)
    }

    public func avecOpacite(_ o: Double) -> Couleur { Couleur(rouge: rouge, vert: vert, bleu: bleu, opacite: o) }

    public static let blanc = Couleur(rouge: 1, vert: 1, bleu: 1)
    public static let noir = Couleur(rouge: 0, vert: 0, bleu: 0)

    private static func borne(_ x: Double) -> Double { x.isFinite ? min(1, max(0, x)) : 0 }
}

extension Couleur: Codable {
    public init(from decoder: Decoder) throws {
        let c = try decoder.singleValueContainer()
        let s = try c.decode(String.self)
        guard let v = Couleur(hex: s) else {
            throw DecodingError.dataCorruptedError(in: c, debugDescription: "Couleur invalide : \(s)")
        }
        self = v
    }
    public func encode(to encoder: Encoder) throws {
        var c = encoder.singleValueContainer()
        try c.encode(hex)
    }
}

/// Palette d'une création. Toutes les couleurs sont modifiables par l'utilisateur.
public struct Palette: Codable, Hashable, Sendable {
    /// Dégradé du fond (haut → bas).
    public var fondHaut: Couleur
    public var fondBas: Couleur
    /// Couleur des pastilles et cadres posés sur le fond.
    public var surface: Couleur
    public var texte: Couleur
    public var accent: Couleur

    public init(fondHaut: Couleur, fondBas: Couleur, surface: Couleur, texte: Couleur, accent: Couleur) {
        self.fondHaut = fondHaut; self.fondBas = fondBas; self.surface = surface; self.texte = texte; self.accent = accent
    }

    enum CodingKeys: String, CodingKey {
        case fondHaut = "fond_haut", fondBas = "fond_bas", surface, texte, accent
    }

    /// Couleur moyenne du fond (pour les calculs de lisibilité).
    public var fondMoyen: Couleur { fondHaut.melange(avec: fondBas, 0.5) }

    /// Le texte est-il lisible sur le fond ? Seuil 3:1 (grands caractères, WCAG AA).
    public var texteLisible: Bool { texte.contraste(avec: fondMoyen) >= 3 }

    /// Couleur de texte garantissant la lisibilité : celle choisie si elle est lisible,
    /// sinon le blanc ou le noir selon le fond.
    public var texteSur: Couleur {
        if texteLisible { return texte }
        return Couleur.blanc.contraste(avec: fondMoyen) >= Couleur.noir.contraste(avec: fondMoyen) ? .blanc : .noir
    }

    public static let parDefaut = Palette(
        fondHaut: Couleur(hex: "#1F2A4D")!, fondBas: Couleur(hex: "#0B1020")!,
        surface: Couleur(hex: "#FFFFFF1F")!, texte: Couleur(hex: "#FFFFFF")!, accent: Couleur(hex: "#7CF0C8")!)
}
