import Foundation

/// Rectangle exprimé en fractions de l'image (0 à 1).
public struct RectangleNormalise: Hashable, Sendable {
    public var x: Double, y: Double, largeur: Double, hauteur: Double
    public init(x: Double, y: Double, largeur: Double, hauteur: Double) {
        self.x = x; self.y = y; self.largeur = largeur; self.hauteur = hauteur
    }
}

/// Rectangle en pixels entiers (pour découper l'image).
public struct RectanglePixels: Hashable, Sendable {
    public var x: Int, y: Int, largeur: Int, hauteur: Int
}

/// Géométrie du recadrage carré utilisé par les widgets (aucune dépendance graphique : testable partout).
///
/// Convention : le carré visible mesure 1 × 1. À zoom 1, l'image le couvre exactement dans sa plus
/// petite dimension (« remplir »). Le décalage déplace le centre de l'image, en fraction du carré.
public enum RecadrageCarre {
    public static let zoomMin = 1.0
    public static let zoomMax = 5.0
    /// Côté de l'image préparée pour les widgets, en pixels. 720 px couvrent un widget small
    /// (170 pt × 3) agrandi dans CarPlay, tout en restant léger en mémoire pour l'extension.
    public static let coteRendu = 720
    /// Taille maximale de l'original conservé (plus grand côté).
    public static let coteMaxOriginal = 2048

    /// Taille de l'image affichée dans le carré (en unités du carré) pour un zoom donné.
    public static func tailleAffichee(largeur: Double, hauteur: Double, zoom: Double) -> (largeur: Double, hauteur: Double) {
        guard largeur > 0, hauteur > 0 else { return (1, 1) }
        let echelle = max(1 / largeur, 1 / hauteur) * borneZoom(zoom)
        return (largeur * echelle, hauteur * echelle)
    }

    /// Ramène le recadrage dans des limites valides : zoom borné et carré toujours entièrement couvert.
    public static func borner(_ e: EtatRecadrage, largeur: Double, hauteur: Double) -> EtatRecadrage {
        let z = borneZoom(e.zoom)
        let t = tailleAffichee(largeur: largeur, hauteur: hauteur, zoom: z)
        let maxX = max(0, (t.largeur - 1) / 2), maxY = max(0, (t.hauteur - 1) / 2)
        func b(_ v: Double, _ m: Double) -> Double { v.isFinite ? min(m, max(-m, v)) : 0 }
        return EtatRecadrage(zoom: z, decalageX: b(e.decalageX, maxX), decalageY: b(e.decalageY, maxY))
    }

    /// Partie de l'image visible dans le carré, en fractions de l'image.
    public static func zoneVisible(_ e: EtatRecadrage, largeur: Double, hauteur: Double) -> RectangleNormalise {
        guard largeur > 0, hauteur > 0 else { return RectangleNormalise(x: 0, y: 0, largeur: 1, hauteur: 1) }
        let r = borner(e, largeur: largeur, hauteur: hauteur)
        let t = tailleAffichee(largeur: largeur, hauteur: hauteur, zoom: r.zoom)
        // Bord gauche du carré (-0,5) dans le repère de l'image affichée (origine en haut à gauche).
        let gauche = (t.largeur / 2 - r.decalageX - 0.5) / t.largeur
        let haut = (t.hauteur / 2 - r.decalageY - 0.5) / t.hauteur
        let l = 1 / t.largeur, h = 1 / t.hauteur
        return RectangleNormalise(x: min(1 - l, max(0, gauche)), y: min(1 - h, max(0, haut)), largeur: l, hauteur: h)
    }

    /// Même zone en pixels, toujours carrée et contenue dans l'image.
    public static func zonePixels(_ e: EtatRecadrage, largeur: Int, hauteur: Int) -> RectanglePixels {
        guard largeur > 0, hauteur > 0 else { return RectanglePixels(x: 0, y: 0, largeur: 0, hauteur: 0) }
        let z = zoneVisible(e, largeur: Double(largeur), hauteur: Double(hauteur))
        let cote = max(1, min(min(largeur, hauteur), Int((z.largeur * Double(largeur)).rounded())))
        let x = min(largeur - cote, max(0, Int((z.x * Double(largeur)).rounded())))
        let y = min(hauteur - cote, max(0, Int((z.y * Double(hauteur)).rounded())))
        return RectanglePixels(x: x, y: y, largeur: cote, hauteur: cote)
    }

    /// Applique un glissement (en points d'écran) sur un carré de `cote` points.
    public static func deplacer(_ e: EtatRecadrage, de dx: Double, _ dy: Double, cote: Double,
                                largeur: Double, hauteur: Double) -> EtatRecadrage {
        guard cote > 0 else { return e }
        var n = e
        n.decalageX += dx / cote
        n.decalageY += dy / cote
        return borner(n, largeur: largeur, hauteur: hauteur)
    }

    /// Taille réduite d'une image pour qu'aucun côté ne dépasse `cote` (sans agrandir).
    public static func tailleReduite(largeur: Int, hauteur: Int, cote: Int = coteMaxOriginal) -> (largeur: Int, hauteur: Int) {
        guard largeur > 0, hauteur > 0 else { return (0, 0) }
        let m = max(largeur, hauteur)
        guard m > cote else { return (largeur, hauteur) }
        let f = Double(cote) / Double(m)
        return (max(1, Int((Double(largeur) * f).rounded())), max(1, Int((Double(hauteur) * f).rounded())))
    }

    private static func borneZoom(_ z: Double) -> Double { z.isFinite ? min(zoomMax, max(zoomMin, z)) : zoomMin }
}
