import XCTest
@testable import DashmadeKit

/// Partage app ↔ extension : deux instances sur le même dossier simulent les deux processus.
final class EspacePartageTests: XCTestCase {
    var dossier: URL!
    var app: EspacePartage!
    var widget: EspacePartage!

    override func setUpWithError() throws {
        dossier = FileManager.default.temporaryDirectory.appendingPathComponent("dashmade-tests-\(UUID().uuidString)")
        app = try EspacePartage(racine: dossier)
        widget = try EspacePartage(racine: dossier)
    }
    override func tearDownWithError() throws { try? FileManager.default.removeItem(at: dossier) }

    func creation(_ nom: String) throws -> Creation {
        var c = Creation(modele: try XCTUnwrap(Catalogue.integre().modele(id: "hiver-flocons")))
        c.nom = nom
        return c
    }

    func testVideAuDepart() {
        XCTAssertTrue(widget.creations().isEmpty)
        XCTAssertEqual(widget.reglages(), ReglagesPartages())
        XCTAssertNil(widget.meteoEnCache())
        XCTAssertNil(widget.calendrierEnregistre())
    }

    func testCreationEcriteParLAppLueParLeWidget() throws {
        let t0 = Date(timeIntervalSince1970: 1_800_000_000)
        let a = try app.enregistrer(try creation("A"), maintenant: t0)
        let b = try app.enregistrer(try creation("B"), maintenant: t0.addingTimeInterval(60))
        XCTAssertEqual(widget.creations().map(\.nom), ["B", "A"], "plus récente en premier")
        XCTAssertEqual(widget.creation(id: a.id)?.nom, "A")
        var a2 = a; a2.nom = "A modifiée"
        try app.enregistrer(a2, maintenant: t0.addingTimeInterval(120))
        XCTAssertEqual(widget.creations().map(\.nom), ["A modifiée", "B"])
        XCTAssertEqual(widget.creations().count, 2, "même identifiant : remplacée, pas dupliquée")
        XCTAssertEqual(widget.creation(id: b.id)?.modifieLe, t0.addingTimeInterval(60))
    }

    func testSuppressionCompleteImagesEtReferences() throws {
        var c = try creation("Photo")
        let noms = EspacePartage.nomsFichiers(creation: c.id, revision: 1)
        try app.ecrireImage(Data([1, 2, 3]), nom: noms.rendu)
        try app.ecrireOriginal(Data([4, 5]), nom: noms.original)
        c.photo = PhotoCreation(fichierOriginal: noms.original, fichierRendu: noms.rendu, largeurOriginal: 10, hauteurOriginal: 10)
        try app.enregistrer(c)
        var r = ReglagesPartages(); r.definirCreationParDefaut(c.id, pour: .photo); r.selectionCarPlay = [c.id]
        try app.enregistrerReglages(r)
        XCTAssertEqual(widget.donneesImage(noms.rendu), Data([1, 2, 3]))
        XCTAssertEqual(widget.reglages().creationParDefaut(pour: .photo), c.id)

        try app.supprimer(id: c.id)
        XCTAssertTrue(widget.creations().isEmpty)
        XCTAssertNil(widget.donneesImage(noms.rendu))
        XCTAssertFalse(FileManager.default.fileExists(atPath: app.urlOriginal(noms.original).path))
        XCTAssertNil(widget.reglages().creationParDefaut(pour: .photo))
        XCTAssertTrue(widget.reglages().selectionCarPlay.isEmpty)
    }

    func testNettoyageDesImagesOrphelines() throws {
        var c = try creation("C")
        let n2 = EspacePartage.nomsFichiers(creation: c.id, revision: 2)
        let n1 = EspacePartage.nomsFichiers(creation: c.id, revision: 1)
        for n in [n1.rendu, n2.rendu] { try app.ecrireImage(Data([0]), nom: n) }
        for n in [n1.original, n2.original] { try app.ecrireOriginal(Data([0]), nom: n) }
        c.photo = PhotoCreation(fichierOriginal: n2.original, fichierRendu: n2.rendu, largeurOriginal: 1, hauteurOriginal: 1, revision: 2)
        try app.enregistrer(c)
        XCTAssertEqual(app.nettoyerImages(), 2, "l'ancienne révision (rendu + original) est supprimée")
        XCTAssertNotNil(app.donneesImage(n2.rendu))
        XCTAssertNil(app.donneesImage(n1.rendu))
    }

    func testNomsDeFichiersDangereuxRefuses() {
        for n in ["../creations.json", "a/b.jpg", ".cache", "", "..", String(repeating: "x", count: 200), "a\u{0}b"] {
            XCTAssertThrowsError(try app.ecrireImage(Data([1]), nom: n), n)
        }
        XCTAssertNoThrow(try app.ecrireImage(Data([1]), nom: "ok-r1.jpg"))
    }

    func testFichiersIllisiblesIgnores() throws {
        try Data("pas du json".utf8).write(to: dossier.appendingPathComponent("creations.json"))
        try Data("{".utf8).write(to: dossier.appendingPathComponent("reglages.json"))
        XCTAssertTrue(widget.creations().isEmpty)
        XCTAssertEqual(widget.reglages(), ReglagesPartages())
        try Data(#"{"format":"autre","version":1,"creations":[]}"#.utf8).write(to: dossier.appendingPathComponent("creations.json"))
        XCTAssertTrue(widget.creations().isEmpty)
    }

    func testReglagesNettoyesALEnregistrement() throws {
        let c = try app.enregistrer(try creation("X"))
        let fantome = UUID()
        try app.enregistrerReglages(ReglagesPartages(creationParWidget: ["horloge": fantome, "photo": c.id],
                                                     selectionCarPlay: [fantome, c.id, c.id]))
        let r = widget.reglages()
        XCTAssertEqual(r.creationParWidget, ["photo": c.id])
        XCTAssertEqual(r.selectionCarPlay, [c.id], "références inconnues et doublons retirés")
    }

    func testMeteoEtCalendrierPartages() throws {
        let t = Date(timeIntervalSince1970: 1_800_000_000)
        let m = InstantaneMeteo(lieu: "Grenoble", latitude: 45.19, longitude: 5.72, temperature: 3.4, minimum: -1, maximum: 6,
                                symbole: "cloud.snow", condition: "Neige", recueLe: t)
        try app.enregistrerMeteo(m)
        XCTAssertEqual(widget.meteoEnCache(), m)
        let cal = InstantaneCalendrier(evenements: [EvenementResume(id: "1", titre: "Garage", debut: t, fin: t.addingTimeInterval(3600))], enregistreLe: t)
        try app.enregistrerCalendrier(cal)
        XCTAssertEqual(widget.calendrierEnregistre(), cal)
        app.effacerMeteo(); app.effacerCalendrier()
        XCTAssertNil(widget.meteoEnCache()); XCTAssertNil(widget.calendrierEnregistre())
    }

    func testFormatDuFichierCreations() throws {
        try app.enregistrer(try creation("F"))
        let json = try JSONSerialization.jsonObject(with: Data(contentsOf: dossier.appendingPathComponent("creations.json"))) as? [String: Any]
        XCTAssertEqual(json?["format"] as? String, "dashmade-creations")
        XCTAssertEqual(json?["version"] as? Int, 1)
    }
}
