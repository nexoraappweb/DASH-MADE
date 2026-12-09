import XCTest
@testable import DashmadeKit

final class RecadrageTests: XCTestCase {
    func testImageCarreeZoomUn() {
        let z = RecadrageCarre.zoneVisible(.initial, largeur: 1000, hauteur: 1000)
        XCTAssertEqual(z, RectangleNormalise(x: 0, y: 0, largeur: 1, hauteur: 1))
    }

    func testPaysageCentre() {
        // 4000 × 3000 : le carré visible fait 3000 × 3000 px, centré.
        let z = RecadrageCarre.zoneVisible(.initial, largeur: 4000, hauteur: 3000)
        XCTAssertEqual(z.largeur, 0.75, accuracy: 1e-9)
        XCTAssertEqual(z.hauteur, 1, accuracy: 1e-9)
        XCTAssertEqual(z.x, 0.125, accuracy: 1e-9)
        XCTAssertEqual(RecadrageCarre.zonePixels(.initial, largeur: 4000, hauteur: 3000),
                       RectanglePixels(x: 500, y: 0, largeur: 3000, hauteur: 3000))
    }

    func testZoomEtDecalage() {
        // Portrait 3000 × 4000, zoom 2, image poussée vers la droite : on voit davantage la gauche.
        let e = EtatRecadrage(zoom: 2, decalageX: 0.25, decalageY: 0)
        let p = RecadrageCarre.zonePixels(e, largeur: 3000, hauteur: 4000)
        XCTAssertEqual(p.largeur, 1500)
        XCTAssertEqual(p.hauteur, 1500)
        XCTAssertEqual(p.x, 375)          // centre déplacé de 0,25 carré = 375 px vers la gauche du centre (1500 - 750 - 375)
        XCTAssertEqual(p.y, 1250)         // centré verticalement : (4000 - 1500) / 2
    }

    func testBornesToujoursCouvertes() {
        // Décalage excessif ramené au bord ; zoom hors limites borné.
        let b = RecadrageCarre.borner(EtatRecadrage(zoom: 50, decalageX: 99, decalageY: -99), largeur: 2000, hauteur: 1000)
        XCTAssertEqual(b.zoom, RecadrageCarre.zoomMax)
        let t = RecadrageCarre.tailleAffichee(largeur: 2000, hauteur: 1000, zoom: b.zoom)
        XCTAssertEqual(b.decalageX, (t.largeur - 1) / 2, accuracy: 1e-9)
        XCTAssertEqual(b.decalageY, -(t.hauteur - 1) / 2, accuracy: 1e-9)
        for zoom in [1.0, 1.7, 3.2, 5] {
            for dx in [-2.0, -0.3, 0, 0.4, 2] {
                let p = RecadrageCarre.zonePixels(EtatRecadrage(zoom: zoom, decalageX: dx, decalageY: dx / 2), largeur: 4032, hauteur: 3024)
                XCTAssertEqual(p.largeur, p.hauteur, "zone toujours carrée")
                XCTAssertGreaterThanOrEqual(p.x, 0); XCTAssertGreaterThanOrEqual(p.y, 0)
                XCTAssertLessThanOrEqual(p.x + p.largeur, 4032); XCTAssertLessThanOrEqual(p.y + p.hauteur, 3024)
            }
        }
        let n = RecadrageCarre.borner(EtatRecadrage(zoom: .nan, decalageX: .infinity, decalageY: 0), largeur: 100, hauteur: 100)
        XCTAssertEqual(n, EtatRecadrage(zoom: 1, decalageX: 0, decalageY: 0))
    }

    func testGlissement() {
        let e = RecadrageCarre.deplacer(EtatRecadrage(zoom: 2), de: 30, 0, cote: 300, largeur: 1000, hauteur: 1000)
        XCTAssertEqual(e.decalageX, 0.1, accuracy: 1e-9)
        let bloque = RecadrageCarre.deplacer(.initial, de: 300, 300, cote: 300, largeur: 1000, hauteur: 1000)
        XCTAssertEqual(bloque, .initial, "à zoom 1 sur une image carrée, aucun déplacement possible")
    }

    func testReductionDesOriginaux() {
        XCTAssertTrue(RecadrageCarre.tailleReduite(largeur: 4032, hauteur: 3024) == (2048, 1536))
        XCTAssertTrue(RecadrageCarre.tailleReduite(largeur: 800, hauteur: 600) == (800, 600))
        XCTAssertTrue(RecadrageCarre.tailleReduite(largeur: 0, hauteur: 10) == (0, 0))
    }
}

final class DecorTests: XCTestCase {
    func testDecorDeterministeEtDansLeWidget() {
        for d in Decor.allCases {
            let a = GeometrieDecor.elements(d, graine: 42), b = GeometrieDecor.elements(d, graine: 42)
            XCTAssertEqual(a, b, "\(d) : même graine, même décor")
            for e in a {
                XCTAssertTrue((0...1).contains(e.x) && (0...1).contains(e.y), "\(d) hors du widget")
            }
        }
        XCTAssertNotEqual(GeometrieDecor.elements(.neige, graine: 1), GeometrieDecor.elements(.neige, graine: 2))
        XCTAssertEqual(GeometrieDecor.elements(.guirlande, graine: 7).count, 9)
        XCTAssertGreaterThanOrEqual(GeometrieDecor.elements(.neige, graine: 7).count, 10)
    }

    func testZoneDeTexteEvitee() {
        let zone = RectangleNormalise(x: 0.2, y: 0.3, largeur: 0.6, hauteur: 0.4)
        for g in UInt64(0)..<20 {
            for e in GeometrieDecor.elements(.neige, graine: g, zoneTexte: zone) {
                XCTAssertFalse(e.x > 0.2 && e.x < 0.8 && e.y > 0.3 && e.y < 0.7)
            }
        }
    }

    func testGuirlandeTendue() {
        XCTAssertEqual(GeometrieDecor.courbeGuirlande(0), 0.07, accuracy: 1e-9)
        XCTAssertEqual(GeometrieDecor.courbeGuirlande(1), 0.07, accuracy: 1e-9)
        XCTAssertEqual(GeometrieDecor.courbeGuirlande(0.5), 0.18, accuracy: 1e-9)
    }

    func testGraineStable() {
        XCTAssertEqual(GenerateurDecor.graine("abc"), GenerateurDecor.graine("abc"))
        XCTAssertNotEqual(GenerateurDecor.graine("abc"), GenerateurDecor.graine("abd"))
    }
}
