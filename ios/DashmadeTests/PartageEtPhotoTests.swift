import XCTest
import UIKit
import DashmadeUI

/// Partage app ↔ widget et préparation des photos (à lancer dans Xcode sur un simulateur iPhone).
final class PartageEtPhotoTests: XCTestCase {
    var dossier: URL!

    override func setUpWithError() throws {
        dossier = FileManager.default.temporaryDirectory.appendingPathComponent("dashmade-ios-\(UUID().uuidString)")
    }
    override func tearDownWithError() throws { try? FileManager.default.removeItem(at: dossier) }

    func testRecadrageExportePileLaZoneChoisie() throws {
        let jpeg = try XCTUnwrap(TestsImages.quadrants(cote: 1000).pngData())
        let source = try TraitementPhoto.importer(jpeg)
        // Zoom 2 et image poussée en bas à droite : on voit le quadrant rouge (haut gauche).
        let e = EtatRecadrage(zoom: 2, decalageX: 0.5, decalageY: 0.5)
        let (photo, apercu) = try TraitementPhoto.preparer(source, recadrage: e)
        XCTAssertEqual(apercu.cgImage?.width, 500)   // zone de 500 px (< 720 : pas d'agrandissement)
        let p = try XCTUnwrap(TestsImages.pixel(apercu, x: 250, y: 250))
        XCTAssertGreaterThan(p.0, 200); XCTAssertLessThan(p.1, 60); XCTAssertLessThan(p.2, 60)
        XCTAssertEqual(photo.recadrage, e)
    }

    func testOriginalReduitA2048() throws {
        let grande = TestsImages.quadrants(cote: 3000, largeur: 4000)
        let source = try TraitementPhoto.importer(try XCTUnwrap(grande.jpegData(compressionQuality: 0.9)))
        XCTAssertEqual(source.largeur, 2048)
        XCTAssertEqual(source.hauteur, 1536)
        let (_, apercu) = try TraitementPhoto.preparer(source, recadrage: .initial)
        XCTAssertEqual(apercu.cgImage?.width, 720)
        XCTAssertEqual(apercu.cgImage?.height, 720)
    }

    func testLeWidgetLitLImageEcriteParLApp() throws {
        let app = try EspacePartage(racine: dossier), widget = try EspacePartage(racine: dossier)
        let source = try TraitementPhoto.importer(try XCTUnwrap(TestsImages.quadrants(cote: 900).pngData()))
        let (photo, _) = try TraitementPhoto.preparer(source, recadrage: .initial)
        var creation = Creation(modele: try XCTUnwrap(Catalogue.integre().modele(id: "perso-portrait")))
        let noms = EspacePartage.nomsFichiers(creation: creation.id, revision: 1)
        try app.ecrireImage(photo.rendu, nom: noms.rendu)
        try app.ecrireOriginal(photo.original, nom: noms.original)
        creation.photo = PhotoCreation(fichierOriginal: noms.original, fichierRendu: noms.rendu,
                                       largeurOriginal: photo.largeur, hauteurOriginal: photo.hauteur)
        try app.enregistrer(creation)

        let lue = try XCTUnwrap(widget.creations().first)
        let image = try XCTUnwrap(widget.imageRendue(pour: lue))
        XCTAssertEqual(image.cgImage?.width, 720)
    }

    func testImageIllisibleRefusee() {
        XCTAssertThrowsError(try TraitementPhoto.importer(Data("pas une image".utf8)))
    }
}
