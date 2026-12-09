import XCTest
@testable import DashmadeKit

final class CouleurTests: XCTestCase {
    func testLectureEtEcritureHexadecimale() {
        XCTAssertEqual(Couleur(hex: "#FF0000"), Couleur(rouge: 1, vert: 0, bleu: 0))
        XCTAssertEqual(Couleur(hex: "0f0")?.hex, "#00FF00")
        XCTAssertEqual(Couleur(hex: "#FFFFFF80")?.opacite ?? 0, 128.0 / 255, accuracy: 0.0001)
        XCTAssertEqual(Couleur(hex: "#ffffff80")?.hex, "#FFFFFF80")
        XCTAssertEqual(Couleur(hex: " #7A0F1E ")?.hex, "#7A0F1E")
        for invalide in ["", "#12", "#GGGGGG", "#12345", "#1234567", "rouge"] {
            XCTAssertNil(Couleur(hex: invalide), invalide)
        }
    }

    func testContrasteWCAG() {
        XCTAssertEqual(Couleur.blanc.contraste(avec: .noir), 21, accuracy: 0.01)
        XCTAssertEqual(Couleur.blanc.contraste(avec: .blanc), 1, accuracy: 0.0001)
        // Gris #777 sur blanc ≈ 4,48 (valeur de référence WCAG)
        XCTAssertEqual(Couleur(hex: "#777777")!.contraste(avec: .blanc), 4.48, accuracy: 0.02)
    }

    func testValeursHorsBornesRamenees() {
        let c = Couleur(rouge: 2, vert: -1, bleu: .nan, opacite: 5)
        XCTAssertEqual(c, Couleur(rouge: 1, vert: 0, bleu: 0, opacite: 1))
        XCTAssertEqual(Couleur.noir.melange(avec: .blanc, 0.5).rouge, 0.5, accuracy: 0.0001)
    }

    func testCouleurCodableEnTexte() throws {
        let data = try JSONEncoder().encode(["c": Couleur(hex: "#2F5BFF")!])
        XCTAssertEqual(String(data: data, encoding: .utf8), ##"{"c":"#2F5BFF"}"##)
        XCTAssertThrowsError(try JSONDecoder().decode([String: Couleur].self, from: Data(#"{"c":"bleu"}"#.utf8)))
    }

    func testPaletteTexteIllisibleRemplace() {
        var p = Palette.parDefaut
        p.texte = Couleur(hex: "#1F2A4D")!   // même teinte que le fond : illisible
        XCTAssertFalse(p.texteLisible)
        XCTAssertEqual(p.texteSur, .blanc)
        p.fondHaut = Couleur(hex: "#FFFFFF")!; p.fondBas = Couleur(hex: "#F0F0F0")!; p.texte = Couleur(hex: "#FAFAFA")!
        XCTAssertEqual(p.texteSur, .noir)
    }
}

final class CreationTests: XCTestCase {
    func modele() throws -> ModeleWidget { try XCTUnwrap(Catalogue.integre().modele(id: "noel-sapin-dore")) }

    func testCreationDepuisModele() throws {
        let m = try modele()
        let c = Creation(modele: m)
        XCTAssertEqual(c.nom, "Sapin doré")
        XCTAssertEqual(c.modeleID, m.id)
        XCTAssertEqual(c.univers, "noel")
        XCTAssertEqual(c.palette, m.palette)
        XCTAssertEqual(c.decor, .guirlande)
        XCTAssertEqual(c.titre, "Joyeux Noël")
        XCTAssertNil(c.photo)
    }

    func testNormalisationDesLimites() {
        var c = Creation(nom: "   ", modeleID: "x", univers: "x", palette: .parDefaut,
                         titre: String(repeating: "a", count: 100), voile: 3,
                         calendrier: ReglagesCalendrier(nombre: 9))
        XCTAssertEqual(c.nom, "Ma création")
        XCTAssertEqual(c.titre.count, Creation.longueurMaxTitre)
        XCTAssertEqual(c.voile, Creation.voileMax)
        XCTAssertEqual(c.calendrier.nombre, 2)
        c.voile = -.infinity; c.normaliser()
        XCTAssertEqual(c.voile, 0.25)
    }

    func testAllerRetourJSON() throws {
        var c = Creation(modele: try modele(), maintenant: Date(timeIntervalSince1970: 1_800_000_000))
        c.photo = PhotoCreation(fichierOriginal: "a.jpg", fichierRendu: "b.jpg", largeurOriginal: 4000, hauteurOriginal: 3000,
                                recadrage: EtatRecadrage(zoom: 1.5, decalageX: 0.1, decalageY: -0.05), revision: 3)
        c.horloge = ReglagesHorloge(style: .cadran, secondes: true, afficheDate: false)
        let data = try EspacePartage.encodeur.encode(c)
        let relu = try EspacePartage.decodeur.decode(Creation.self, from: data)
        XCTAssertEqual(relu, c)
        let texte = String(data: data, encoding: .utf8)!
        XCTAssertTrue(texte.contains("\"modele_id\""), "clés en snake_case partagées avec la boutique")
    }

    func testLectureTolerante() throws {
        // Fichier d'une version future : champs manquants, valeurs inconnues, champ en plus.
        let json = #"""
        {"id":"6F1C2C1E-7A0B-4C7E-9E8B-2B1C3D4E5F60","nom":"Test","decor":"licorne","typographie":"gothique",
         "horloge":{"style":"hologramme"},"nouveau_champ":42,"palette":{"fond_haut":"#000000"}}
        """#
        let c = try JSONDecoder().decode(Creation.self, from: Data(json.utf8))
        XCTAssertEqual(c.nom, "Test")
        XCTAssertEqual(c.decor, .aucun)
        XCTAssertEqual(c.typographie, .arrondie)
        XCTAssertEqual(c.horloge.style, .numerique)
        XCTAssertTrue(c.horloge.afficheDate)
        XCTAssertEqual(c.palette, .parDefaut, "palette incomplète → palette par défaut")
    }

    func testIdentifiantObligatoire() {
        XCTAssertThrowsError(try JSONDecoder().decode(Creation.self, from: Data(#"{"nom":"x"}"#.utf8)))
    }

    func testKindsWidgetStables() {
        XCTAssertEqual(TypeWidget.allCases.map(\.kind), ["fr.dashmade.widget.photo", "fr.dashmade.widget.horloge",
                                                         "fr.dashmade.widget.calendrier", "fr.dashmade.widget.meteo"])
        XCTAssertTrue(StyleHorloge.cadran.actualisationHoraire)
        XCTAssertFalse(StyleHorloge.numerique.actualisationHoraire)
    }
}

final class CatalogueTests: XCTestCase {
    func testCatalogueIntegreValide() throws {
        let c = try Catalogue.integre()
        XCTAssertEqual(c.format, "dashmade-modeles-widgets")
        XCTAssertEqual(c.modeles.count, 30)
        XCTAssertEqual(Set(c.univers.map(\.id)),
                       ["noel", "hiver", "personnages", "fonds", "horloges", "calendriers", "meteo", "boutique"])
        XCTAssertEqual(c.universUtilises.count, c.univers.count, "chaque univers a au moins un modèle")
        for t in TypeWidget.allCases {
            XCTAssertFalse(c.modelesVisibles.filter { $0.widgetConseille == t }.isEmpty, "aucun modèle conseillé pour \(t)")
        }
    }

    func testTousLesModelesSontLisibles() throws {
        for m in try Catalogue.integre().modeles {
            XCTAssertGreaterThanOrEqual(m.palette.texte.contraste(avec: m.palette.fondHaut), 3, "\(m.id) : texte / haut du fond")
            XCTAssertGreaterThanOrEqual(m.palette.texte.contraste(avec: m.palette.fondBas), 3, "\(m.id) : texte / bas du fond")
        }
    }

    func testLienAvecLaBoutique() throws {
        let liens = try Catalogue.integre().modeles.compactMap(\.creationBoutique)
        XCTAssertEqual(Set(liens), ["epure", "nuit-profonde", "cuivre-ardoise", "circuit", "prisme", "signature", "brume", "neon-doux"])
    }

    func testRechercheSansAccentsNiCasse() throws {
        let c = try Catalogue.integre()
        XCTAssertTrue(c.rechercher("noel").contains { $0.id == "noel-sapin-dore" })
        XCTAssertTrue(c.rechercher("MÉTÉO").contains { $0.id == "meteo-ciel" })
        XCTAssertEqual(c.rechercher("  ").count, c.modelesVisibles.count)
        XCTAssertTrue(c.rechercher("zzzz").isEmpty)
        XCTAssertEqual(c.modeles(univers: "noel").count, 5)
    }

    func testCatalogueInvalideRefuse() {
        func lire(_ s: String) -> Error? { do { _ = try Catalogue.lire(Data(s.utf8)); return nil } catch { return error } }
        let p = ##"{"fond_haut":"#000000","fond_bas":"#000000","surface":"#000000","texte":"#FFFFFF","accent":"#FFFFFF"}"##
        XCTAssertEqual(lire(#"{"format":"autre","version":1,"univers":[],"modeles":[]}"#) as? ErreurCatalogue, .formatInconnu("autre"))
        XCTAssertEqual(lire(#"{"format":"dashmade-modeles-widgets","version":9,"univers":[],"modeles":[]}"#) as? ErreurCatalogue,
                       .versionNonPriseEnCharge(9))
        XCTAssertEqual(lire(#"{"format":"dashmade-modeles-widgets","version":1,"univers":[{"id":"u","nom":"U","description":"","symbole":"x"}],"modeles":[{"id":"a","nom":"A","univers":"u","palette":\#(p)},{"id":"a","nom":"B","univers":"u","palette":\#(p)}]}"#) as? ErreurCatalogue,
                       .identifiantEnDouble("a"))
        XCTAssertEqual(lire(#"{"format":"dashmade-modeles-widgets","version":1,"univers":[],"modeles":[{"id":"a","nom":"A","univers":"u","palette":\#(p)}]}"#) as? ErreurCatalogue,
                       .universInconnu(modele: "a", univers: "u"))
    }
}
