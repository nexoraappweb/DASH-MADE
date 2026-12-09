import XCTest
import SwiftUI
import DashmadeUI

/// Rendu des widgets (à lancer dans Xcode sur un simulateur iPhone : Produit > Tester).
/// Chaque modèle du catalogue est rendu dans chaque widget, fond affiché (écran d'accueil)
/// et fond retiré (CarPlay / StandBy), sans photo et avec photo.
@MainActor
final class RenduWidgetsTests: XCTestCase {
    func rendre<V: View>(_ vue: V, cote: CGFloat = 170) throws -> UIImage {
        let renderer = ImageRenderer(content: vue.frame(width: cote, height: cote))
        renderer.scale = 2
        return try XCTUnwrap(renderer.uiImage, "rendu impossible")
    }

    func testTousLesModelesDansTousLesWidgets() throws {
        let catalogue = try Catalogue.integre()
        let donnees = DonneesWidget(meteo: .indisponible(.lieuNonChoisi), calendrier: .nonAutorise)
        for modele in catalogue.modelesVisibles {
            let creation = Creation(modele: modele)
            for type in TypeWidget.allCases {
                for mode in ModeApercu.allCases {
                    let image = try rendre(ApercuWidget(type: type, creation: creation, image: nil, donnees: donnees, mode: mode))
                    XCTAssertEqual(image.size.width, 170, accuracy: 0.5, "\(modele.id) \(type) \(mode)")
                }
            }
        }
    }

    func testPhotoAfficheeDansLesTroisPresentations() throws {
        let photo = Image(uiImage: TestsImages.quadrants(cote: 720))
        var creation = Creation(modele: try XCTUnwrap(Catalogue.integre().modele(id: "perso-portrait")))
        for style in StylePhoto.allCases {
            creation.stylePhoto = style
            for mode in ModeApercu.allCases {
                _ = try rendre(ApercuWidget(type: .photo, creation: creation, image: photo, donnees: DonneesWidget(), mode: mode))
            }
        }
    }

    func testEtatsSansDonnees() throws {
        let creation = Creation(modele: try XCTUnwrap(Catalogue.integre().modele(id: "meteo-ciel")))
        for raison in [RaisonMeteo.lieuNonChoisi, .pasEncoreDeDonnees, .serviceNonAutorise, .reseau, .inconnue] {
            _ = try rendre(ContenuWidget(type: .meteo, creation: creation, image: nil,
                                         donnees: DonneesWidget(meteo: .indisponible(raison)), date: Date()))
        }
        _ = try rendre(ContenuWidget(type: .calendrier, creation: creation, image: nil,
                                     donnees: DonneesWidget(calendrier: .evenements([], copieDu: nil)), date: Date()))
    }

    func testTousLesDecorsEtHorloges() throws {
        var creation = Creation(modele: try XCTUnwrap(Catalogue.integre().modele(id: "horloge-neon")))
        for decor in Decor.allCases {
            creation.decor = decor
            for style in StyleHorloge.allCases {
                creation.horloge.style = style
                _ = try rendre(CarteCreation(type: .horloge, creation: creation, image: nil, donnees: DonneesWidget(), date: Date()))
            }
        }
    }
}

enum TestsImages {
    /// Image de test à quatre quadrants : rouge (haut gauche), vert (haut droite), bleu (bas gauche), blanc (bas droite).
    static func quadrants(cote: CGFloat, largeur: CGFloat? = nil) -> UIImage {
        let l = largeur ?? cote
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = true
        return UIGraphicsImageRenderer(size: CGSize(width: l, height: cote), format: format).image { ctx in
            UIColor.red.setFill(); ctx.fill(CGRect(x: 0, y: 0, width: l / 2, height: cote / 2))
            UIColor.green.setFill(); ctx.fill(CGRect(x: l / 2, y: 0, width: l / 2, height: cote / 2))
            UIColor.blue.setFill(); ctx.fill(CGRect(x: 0, y: cote / 2, width: l / 2, height: cote / 2))
            UIColor.white.setFill(); ctx.fill(CGRect(x: l / 2, y: cote / 2, width: l / 2, height: cote / 2))
        }
    }

    /// Couleur d'un pixel (r, g, b entre 0 et 255).
    static func pixel(_ image: UIImage, x: Int, y: Int) -> (Int, Int, Int)? {
        guard let cg = image.cgImage else { return nil }
        var octets = [UInt8](repeating: 0, count: 4)
        guard let ctx = CGContext(data: &octets, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
                                  space: CGColorSpaceCreateDeviceRGB(),
                                  bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        ctx.draw(cg, in: CGRect(x: -x, y: y - cg.height + 1, width: cg.width, height: cg.height))
        return (Int(octets[0]), Int(octets[1]), Int(octets[2]))
    }
}
