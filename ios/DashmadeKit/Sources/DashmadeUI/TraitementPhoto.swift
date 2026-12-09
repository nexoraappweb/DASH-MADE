#if canImport(UIKit)
import UIKit
import ImageIO
import DashmadeKit

/// Photo prête à être enregistrée : original réduit et image recadrée pour le widget.
public struct PhotoPreparee {
    /// JPEG de l'original réduit à 2048 px (sert à recadrer de nouveau plus tard).
    public var original: Data
    /// JPEG carré 720 × 720 px lu par le widget.
    public var rendu: Data
    public var largeur: Int
    public var hauteur: Int
    public var recadrage: EtatRecadrage
}

/// Photo importée, avant recadrage.
public struct PhotoSource: Identifiable {
    public let id = UUID()
    public let image: UIImage
    public let jpeg: Data
    public var largeur: Int { image.cgImage?.width ?? Int(image.size.width) }
    public var hauteur: Int { image.cgImage?.height ?? Int(image.size.height) }

    public init(image: UIImage, jpeg: Data) {
        self.image = image
        self.jpeg = jpeg
    }
}

public enum TraitementPhoto {
    public enum Erreur: LocalizedError {
        case illisible
        case encodage
        public var errorDescription: String? {
            switch self {
            case .illisible: return "Cette image ne peut pas être lue."
            case .encodage: return "L'image n'a pas pu être préparée."
            }
        }
    }

    /// Réduit l'image à 2048 px au plus, applique l'orientation de l'appareil photo et la ré-encode en JPEG.
    /// Le ré-encodage retire les métadonnées (dont la position GPS) de la copie conservée par DASHMADE.
    public static func importer(_ donnees: Data) throws -> PhotoSource {
        guard let source = CGImageSourceCreateWithData(donnees as CFData, nil) else { throw Erreur.illisible }
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: RecadrageCarre.coteMaxOriginal,
            kCGImageSourceShouldCacheImmediately: true
        ]
        guard let cg = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { throw Erreur.illisible }
        let image = UIImage(cgImage: cg)
        guard let jpeg = image.jpegData(compressionQuality: 0.9) else { throw Erreur.encodage }
        return PhotoSource(image: image, jpeg: jpeg)
    }

    /// Relit un original déjà enregistré (pour recadrer de nouveau).
    public static func relire(_ jpeg: Data) -> PhotoSource? {
        guard let image = UIImage(data: jpeg), image.cgImage != nil else { return nil }
        return PhotoSource(image: image, jpeg: jpeg)
    }

    /// Découpe la zone choisie et produit l'image carrée lue par le widget.
    public static func preparer(_ source: PhotoSource, recadrage: EtatRecadrage) throws -> (photo: PhotoPreparee, apercu: UIImage) {
        guard let cg = source.image.cgImage else { throw Erreur.illisible }
        let zone = RecadrageCarre.zonePixels(recadrage, largeur: cg.width, hauteur: cg.height)
        guard let decoupe = cg.cropping(to: CGRect(x: zone.x, y: zone.y, width: zone.largeur, height: zone.hauteur)) else {
            throw Erreur.illisible
        }
        let cote = CGFloat(min(RecadrageCarre.coteRendu, max(1, zone.largeur)))
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = true
        let rendu = UIGraphicsImageRenderer(size: CGSize(width: cote, height: cote), format: format).image { _ in
            UIImage(cgImage: decoupe).draw(in: CGRect(x: 0, y: 0, width: cote, height: cote))
        }
        guard let jpeg = rendu.jpegData(compressionQuality: 0.85) else { throw Erreur.encodage }
        let photo = PhotoPreparee(original: source.jpeg, rendu: jpeg, largeur: cg.width, hauteur: cg.height,
                                  recadrage: RecadrageCarre.borner(recadrage, largeur: Double(cg.width), hauteur: Double(cg.height)))
        return (photo, rendu)
    }
}
#endif
