import Foundation

/// Élément de décor positionné en fractions du widget (0 à 1), pour un dessin identique à chaque rendu.
public struct ElementDecor: Hashable, Sendable {
    public var x: Double
    public var y: Double
    /// Taille en fraction du côté du widget.
    public var taille: Double
    public var rotation: Double
    public var opacite: Double
    /// Indice de couleur (pour alterner les couleurs d'une guirlande, par exemple).
    public var teinte: Int
}

/// Générateur pseudo-aléatoire déterministe (SplitMix64) : même graine → même décor.
public struct GenerateurDecor: Sendable {
    private var etat: UInt64
    public init(graine: UInt64) { etat = graine &+ 0x9E3779B97F4A7C15 }
    public mutating func suivant() -> Double {
        etat = etat &+ 0x9E3779B97F4A7C15
        var z = etat
        z = (z ^ (z >> 30)) &* 0xBF58476D1CE4E5B9
        z = (z ^ (z >> 27)) &* 0x94D049BB133111EB
        z ^= (z >> 31)
        return Double(z >> 11) / Double(1 << 53)
    }
    public mutating func entre(_ a: Double, _ b: Double) -> Double { a + (b - a) * suivant() }

    /// Graine stable à partir d'un texte (identifiant de création).
    public static func graine(_ texte: String) -> UInt64 {
        texte.utf8.reduce(UInt64(0xcbf29ce484222325)) { ($0 ^ UInt64($1)) &* 0x100000001b3 }
    }
}

public enum GeometrieDecor {
    /// Positions des éléments d'un décor. Les éléments évitent la zone centrale réservée au texte
    /// quand `zoneTexte` est fournie (fractions du widget).
    public static func elements(_ decor: Decor, graine: UInt64, zoneTexte: RectangleNormalise? = nil) -> [ElementDecor] {
        var g = GenerateurDecor(graine: graine)
        func libre(_ x: Double, _ y: Double) -> Bool {
            guard let z = zoneTexte else { return true }
            return !(x > z.x && x < z.x + z.largeur && y > z.y && y < z.y + z.hauteur)
        }
        switch decor {
        case .aucun, .aurore, .neon, .sucreOrge, .collines:
            // Décors faits de formes continues (dessinés directement), pas d'éléments dispersés.
            return []
        case .neige:
            return disperser(&g, nombre: 16, taille: 0.035...0.09, opacite: 0.45...0.95, libre: libre)
        case .etoiles:
            return disperser(&g, nombre: 22, taille: 0.012...0.04, opacite: 0.4...1, libre: libre, haut: 0.0...0.75)
        case .paillettes:
            return disperser(&g, nombre: 12, taille: 0.03...0.07, opacite: 0.5...1, libre: libre)
        case .guirlande:
            // Ampoules le long d'une courbe en haut du widget, couleurs alternées.
            let n = 9
            return (0..<n).map { i in
                let x = 0.06 + 0.88 * Double(i) / Double(n - 1)
                return ElementDecor(x: x, y: courbeGuirlande(x), taille: 0.055, rotation: g.entre(-20, 20),
                                    opacite: 1, teinte: i % 4)
            }
        }
    }

    /// Hauteur (fraction) du fil de la guirlande à l'abscisse x : arc tendu entre les deux coins hauts.
    public static func courbeGuirlande(_ x: Double) -> Double {
        let t = min(1, max(0, x))
        return 0.07 + 0.11 * (1 - pow(2 * t - 1, 2))
    }

    private static func disperser(_ g: inout GenerateurDecor, nombre: Int, taille: ClosedRange<Double>,
                                  opacite: ClosedRange<Double>, libre: (Double, Double) -> Bool,
                                  haut: ClosedRange<Double> = 0.0...1.0) -> [ElementDecor] {
        var r: [ElementDecor] = []
        var essais = 0
        while r.count < nombre && essais < nombre * 20 {
            essais += 1
            let x = g.entre(0.04, 0.96), y = g.entre(max(0.04, haut.lowerBound), min(0.96, haut.upperBound))
            let t = g.entre(taille.lowerBound, taille.upperBound)
            let rot = g.entre(0, 60), op = g.entre(opacite.lowerBound, opacite.upperBound)
            guard libre(x, y), r.allSatisfy({ hypot($0.x - x, $0.y - y) > 0.09 }) else { continue }
            r.append(ElementDecor(x: x, y: y, taille: t, rotation: rot, opacite: op, teinte: r.count % 3))
        }
        return r
    }
}
