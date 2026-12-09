import XCTest
@testable import DashmadeKit

final class MeteoTests: XCTestCase {
    let t = Date(timeIntervalSince1970: 1_800_000_000)
    let lieu = LieuMeteo(nom: "Annecy", latitude: 45.9, longitude: 6.12, source: .ville)
    func mesure(_ age: TimeInterval, lat: Double = 45.9) -> InstantaneMeteo {
        InstantaneMeteo(lieu: "Annecy", latitude: lat, longitude: 6.12, temperature: 2, minimum: -3, maximum: 5,
                        symbole: "snowflake", condition: "Neige", recueLe: t.addingTimeInterval(-age))
    }

    func testJamaisDeMeteoSansLieu() {
        XCTAssertEqual(EtatMeteo.evaluer(lieu: nil, cache: mesure(0), erreur: nil, maintenant: t), .indisponible(.lieuNonChoisi))
        let invalide = LieuMeteo(nom: "?", latitude: 200, longitude: 0, source: .ville)
        XCTAssertEqual(EtatMeteo.evaluer(lieu: invalide, cache: nil, erreur: nil, maintenant: t), .indisponible(.lieuNonChoisi))
    }

    func testFraicheAncienneOuTropAncienne() {
        XCTAssertEqual(EtatMeteo.evaluer(lieu: lieu, cache: mesure(600), erreur: nil, maintenant: t), .disponible(mesure(600), ancienne: false))
        XCTAssertEqual(EtatMeteo.evaluer(lieu: lieu, cache: mesure(2 * 3600), erreur: .reseau, maintenant: t),
                       .disponible(mesure(2 * 3600), ancienne: true))
        XCTAssertEqual(EtatMeteo.evaluer(lieu: lieu, cache: mesure(4 * 3600), erreur: .reseau, maintenant: t), .indisponible(.reseau),
                       "au-delà de 3 h, la donnée n'est plus montrée")
        XCTAssertEqual(EtatMeteo.evaluer(lieu: lieu, cache: nil, erreur: .serviceNonAutorise, maintenant: t), .indisponible(.serviceNonAutorise))
        XCTAssertEqual(EtatMeteo.evaluer(lieu: lieu, cache: nil, erreur: nil, maintenant: t), .indisponible(.pasEncoreDeDonnees))
    }

    func testMesureDUnAutreLieuIgnoree() {
        XCTAssertEqual(EtatMeteo.evaluer(lieu: lieu, cache: mesure(60, lat: 48.85), erreur: nil, maintenant: t), .indisponible(.pasEncoreDeDonnees))
    }

    func testFormatTemperature() {
        XCTAssertEqual(FormatTemperature.texte(celsius: 3.4, unite: .celsius, systemeMetrique: false), "3°")
        XCTAssertEqual(FormatTemperature.texte(celsius: -0.4, unite: .celsius, systemeMetrique: true), "0°")
        XCTAssertEqual(FormatTemperature.texte(celsius: 20, unite: .fahrenheit, systemeMetrique: true), "68°")
        XCTAssertEqual(FormatTemperature.texte(celsius: 20, unite: .systeme, systemeMetrique: false), "68°")
        XCTAssertEqual(FormatTemperature.texte(celsius: .nan, unite: .celsius, systemeMetrique: true), "—")
        XCTAssertEqual(FormatTemperature.minMax(mesure(0), unite: .celsius, systemeMetrique: true), "-3° / 5°")
    }
}

final class CalendrierTests: XCTestCase {
    var cal: Calendar = { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "Europe/Paris")!; return c }()
    lazy var t: Date = cal.date(from: DateComponents(year: 2026, month: 12, day: 8, hour: 10))!
    func ev(_ id: String, _ debutH: Double, _ dureeH: Double, journee: Bool = false) -> EvenementResume {
        EvenementResume(id: id, titre: id, debut: t.addingTimeInterval(debutH * 3600), fin: t.addingTimeInterval((debutH + dureeH) * 3600), journeeEntiere: journee)
    }

    func testProchainsEvenements() {
        let liste = [ev("fini", -3, 1), ev("plus-tard", 5, 1), ev("en-cours", -0.5, 1), ev("bientot", 1, 1),
                     ev("anniversaire", -10, 24, journee: true), ev("loin", 72, 1)]
        XCTAssertEqual(SelectionEvenements.prochains(liste, a: t, nombre: 2, calendrier: cal).map(\.id), ["en-cours", "bientot"])
        XCTAssertEqual(SelectionEvenements.prochains(liste, a: t, nombre: 9, calendrier: cal).map(\.id),
                       ["en-cours", "bientot", "plus-tard", "anniversaire"])
        XCTAssertTrue(SelectionEvenements.prochains(liste, a: t, nombre: 0, calendrier: cal).isEmpty)
    }

    func testSourceDesEvenements() {
        let directs = [ev("a", 1, 1)]
        XCTAssertEqual(SelectionEvenements.etat(directs: directs, copie: nil, a: t, nombre: 2), .evenements(directs, copieDu: nil))
        XCTAssertEqual(SelectionEvenements.etat(directs: [], copie: nil, a: t, nombre: 2), .evenements([], copieDu: nil),
                       "autorisé mais rien de prévu : liste vide (pas une erreur)")
        let copie = InstantaneCalendrier(evenements: [ev("b", 2, 1)], enregistreLe: t.addingTimeInterval(-3600))
        XCTAssertEqual(SelectionEvenements.etat(directs: nil, copie: copie, a: t, nombre: 2), .evenements([ev("b", 2, 1)], copieDu: copie.enregistreLe))
        let perimee = InstantaneCalendrier(evenements: [ev("b", 2, 1)], enregistreLe: t.addingTimeInterval(-13 * 3600))
        XCTAssertEqual(SelectionEvenements.etat(directs: nil, copie: perimee, a: t, nombre: 2), .nonAutorise)
        XCTAssertEqual(SelectionEvenements.etat(directs: nil, copie: nil, a: t, nombre: 2), .nonAutorise)
    }

    func testTitreVideEtFinAvantDebut() {
        let e = EvenementResume(id: "x", titre: "", debut: t, fin: t.addingTimeInterval(-60))
        XCTAssertEqual(e.titre, "Sans titre")
        XCTAssertEqual(e.fin, e.debut)
    }
}

final class PlanificationTests: XCTestCase {
    var cal: Calendar = { var c = Calendar(identifier: .gregorian); c.timeZone = TimeZone(identifier: "Europe/Paris")!; return c }()
    func date(_ h: Int, _ m: Int) -> Date { cal.date(from: DateComponents(year: 2026, month: 12, day: 8, hour: h, minute: m))! }
    func creation(_ style: StyleHorloge, texte: TextePhoto = .heure) -> Creation {
        var c = Creation(nom: "x", modeleID: "x", univers: "x", palette: .parDefaut)
        c.horloge.style = style; c.textePhoto = texte
        return c
    }

    func testHorlogeNumeriqueSansEntreeParMinute() {
        let p = Planification.plan(type: .horloge, creation: creation(.numerique), maintenant: date(10, 7), calendrier: cal)
        XCTAssertEqual(p.dates, [date(10, 7)], "l'heure est mise à jour par le système : une seule entrée")
        XCTAssertEqual(p.rechargement, date(22, 7))
    }

    func testCadranUneEntreeParHeurePleine() {
        let p = Planification.plan(type: .horloge, creation: creation(.cadran), maintenant: date(10, 7), calendrier: cal)
        XCTAssertEqual(p.dates.count, 25)
        XCTAssertEqual(p.dates[1], date(11, 0))
        XCTAssertEqual(p.dates.last, cal.date(byAdding: .hour, value: 24, to: date(10, 0)))
        XCTAssertEqual(p.rechargement, p.dates.last)
        for (a, b) in zip(p.dates.dropFirst(), p.dates.dropFirst(2)) { XCTAssertEqual(b.timeIntervalSince(a), 3600) }
    }

    func testPhotoSansHeureNeSuitPasLeCadran() {
        let p = Planification.plan(type: .photo, creation: creation(.cadran, texte: .titre), maintenant: date(10, 7), calendrier: cal)
        XCTAssertEqual(p.dates.count, 1)
    }

    func testCalendrierBasculeAuxDebutsEtFins() {
        let e1 = EvenementResume(id: "1", titre: "A", debut: date(11, 0), fin: date(12, 0))
        let e2 = EvenementResume(id: "2", titre: "B", debut: date(12, 2), fin: date(13, 0))   // 2 min après la fin de A
        let e3 = EvenementResume(id: "3", titre: "C", debut: date(10, 9), fin: date(23, 59))  // 2 min après maintenant
        let p = Planification.plan(type: .calendrier, creation: creation(.numerique), maintenant: date(10, 7),
                                   evenements: [e1, e2, e3], calendrier: cal)
        XCTAssertEqual(p.dates, [date(10, 7), date(11, 0), date(12, 0), date(13, 0)],
                       "dates trop proches (< 5 min) fusionnées ; fin au-delà de 12 h ignorée")
        XCTAssertEqual(p.rechargement, date(11, 7))
        for (a, b) in zip(p.dates, p.dates.dropFirst()) { XCTAssertGreaterThanOrEqual(b.timeIntervalSince(a), Planification.ecartMinimal) }
    }

    func testMeteoReessaiPlusRapideApresEchec() {
        let ok = Planification.plan(type: .meteo, creation: creation(.numerique), maintenant: date(10, 0), meteoReussie: true, calendrier: cal)
        let ko = Planification.plan(type: .meteo, creation: creation(.numerique), maintenant: date(10, 0), meteoReussie: false, calendrier: cal)
        XCTAssertEqual(ok.rechargement, date(10, 45))
        XCTAssertEqual(ko.rechargement, date(10, 15))
    }

    func testBudgetQuotidienRespecte() {
        // Rechargements par jour pour chaque type : tous sous la fourchette basse d'Apple (40).
        for type in TypeWidget.allCases {
            for style in StyleHorloge.allCases {
                let p = Planification.plan(type: type, creation: creation(style), maintenant: date(9, 30), meteoReussie: true, calendrier: cal)
                let parJour = 86400 / p.rechargement.timeIntervalSince(date(9, 30))
                XCTAssertLessThanOrEqual(parJour, 40, "\(type) \(style)")
                XCTAssertLessThanOrEqual(p.dates.count, Planification.entreesMax)
            }
        }
    }

    func testHeureEnCours() {
        let r = Planification.heureEnCours(date(14, 25), calendrier: cal)
        XCTAssertEqual(r.lowerBound, date(14, 0))
        XCTAssertEqual(r.upperBound, date(15, 0))
    }
}

final class ResolutionTests: XCTestCase {
    func c(_ nom: String, _ t: TimeInterval) -> Creation {
        Creation(nom: nom, modeleID: "m", univers: "u", palette: .parDefaut, creeLe: Date(timeIntervalSince1970: t),
                 modifieLe: Date(timeIntervalSince1970: t))
    }

    func testOrdreDePriorite() throws {
        let a = c("A", 1), b = c("B", 2), d = c("D", 3)
        let catalogue = try Catalogue.integre()
        var r = ReglagesPartages()
        XCTAssertEqual(ResolutionCreation.resoudre(idConfigure: nil, type: .horloge, creations: [a, b, d], reglages: r, catalogue: catalogue).origine, .recente)
        XCTAssertEqual(ResolutionCreation.resoudre(idConfigure: nil, type: .horloge, creations: [a, b, d], reglages: r, catalogue: catalogue).creation.nom, "D")
        r.selectionCarPlay = [UUID(), b.id]
        XCTAssertEqual(ResolutionCreation.resoudre(idConfigure: nil, type: .horloge, creations: [a, b, d], reglages: r, catalogue: catalogue).creation.nom, "B")
        r.definirCreationParDefaut(a.id, pour: .horloge)
        let parDefaut = ResolutionCreation.resoudre(idConfigure: nil, type: .horloge, creations: [a, b, d], reglages: r, catalogue: catalogue)
        XCTAssertEqual(parDefaut.creation.nom, "A"); XCTAssertEqual(parDefaut.origine, .parDefaut)
        XCTAssertEqual(ResolutionCreation.resoudre(idConfigure: nil, type: .meteo, creations: [a, b, d], reglages: r, catalogue: catalogue).creation.nom, "B",
                       "le défaut d'un autre type de widget ne s'applique pas")
        let configure = ResolutionCreation.resoudre(idConfigure: d.id, type: .horloge, creations: [a, b, d], reglages: r, catalogue: catalogue)
        XCTAssertEqual(configure.creation.nom, "D"); XCTAssertEqual(configure.origine, .configuration)
        XCTAssertEqual(ResolutionCreation.resoudre(idConfigure: UUID(), type: .horloge, creations: [a, b, d], reglages: r, catalogue: catalogue).origine, .parDefaut,
                       "création configurée supprimée : repli sans erreur")
    }

    func testSansAucuneCreationLeModeleConseilleEstAffiche() throws {
        let catalogue = try Catalogue.integre()
        for type in TypeWidget.allCases {
            let r1 = ResolutionCreation.resoudre(idConfigure: nil, type: type, creations: [], reglages: .init(), catalogue: catalogue)
            let r2 = ResolutionCreation.resoudre(idConfigure: nil, type: type, creations: [], reglages: .init(), catalogue: catalogue)
            XCTAssertEqual(r1.origine, .modele)
            XCTAssertEqual(catalogue.modele(id: r1.creation.modeleID)?.widgetConseille, type)
            XCTAssertEqual(r1.creation.id, r2.creation.id, "identifiant stable entre deux rendus")
        }
        let secours = ResolutionCreation.resoudre(idConfigure: nil, type: .meteo, creations: [], reglages: .init(), catalogue: nil)
        XCTAssertEqual(secours.creation.modeleID, "secours")
    }

    func testSuggestionsSelectionDAbord() {
        let a = c("A", 1), b = c("B", 2), d = c("D", 3)
        let s = ResolutionCreation.suggestions(creations: [a, b, d], reglages: ReglagesPartages(selectionCarPlay: [a.id]))
        XCTAssertEqual(s.map(\.nom), ["A", "D", "B"])
    }

    func testIdentifiantStable() {
        XCTAssertEqual(ResolutionCreation.idStable("noel"), ResolutionCreation.idStable("noel"))
        XCTAssertNotEqual(ResolutionCreation.idStable("noel"), ResolutionCreation.idStable("hiver"))
    }
}

final class SupabaseFuturTests: XCTestCase {
    func jwt(_ payload: String) -> String {
        let b = Data(payload.utf8).base64EncodedString().replacingOccurrences(of: "=", with: "")
            .replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_")
        return "eyJhbGciOiJIUzI1NiJ9.\(b).signature"
    }

    func testInactiveSansConfiguration() {
        XCTAssertNil(ConfigurationSupabase(url: "", cleAnon: ""))
        XCTAssertNil(ConfigurationSupabase(url: nil, cleAnon: "sb_publishable_x"))
        XCTAssertNil(ConfigurationSupabase(url: "http://exemple.supabase.co", cleAnon: "sb_publishable_x"), "HTTPS obligatoire")
    }

    func testClesSecretesRefusees() {
        XCTAssertNil(ConfigurationSupabase(url: "https://x.supabase.co", cleAnon: "sb_secret_abc"))
        XCTAssertNil(ConfigurationSupabase(url: "https://x.supabase.co", cleAnon: jwt(#"{"iss":"supabase","role":"service_role"}"#)))
        XCTAssertNotNil(ConfigurationSupabase(url: "https://x.supabase.co", cleAnon: jwt(#"{"iss":"supabase","role":"anon"}"#)))
        XCTAssertNotNil(ConfigurationSupabase(url: "https://x.supabase.co", cleAnon: "sb_publishable_abc"))
    }

    func testRequeteLectureSeule() throws {
        let c = try XCTUnwrap(ConfigurationSupabase(url: "https://x.supabase.co", cleAnon: "sb_publishable_abc"))
        let r = c.requeteModeles()
        XCTAssertEqual(r.httpMethod ?? "GET", "GET")
        XCTAssertEqual(r.url?.absoluteString, "https://x.supabase.co/rest/v1/modeles_widgets?select=*&visible=eq.true&order=position.asc")
        XCTAssertEqual(r.value(forHTTPHeaderField: "apikey"), "sb_publishable_abc")
    }

    func testFusionAvecLeCatalogueIntegre() throws {
        let integre = try Catalogue.integre()
        let distants = #"""
        [{"id":"noel-sapin-dore","nom":"Sapin doré (édition 2027)","univers":"noel","palette":{"fond_haut":"#7A0F1E","fond_bas":"#2B0509","surface":"#FFFFFF1F","texte":"#FFF6E5","accent":"#F2C14E"},"position":0},
         {"id":"nouveau","nom":"Nouveau","univers":"hiver","palette":{"fond_haut":"#000000","fond_bas":"#000000","surface":"#000000","texte":"#FFFFFF","accent":"#FFFFFF"},"position":99},
         {"id":"intrus","nom":"Intrus","univers":"inconnu","palette":{"fond_haut":"#000000","fond_bas":"#000000","surface":"#000000","texte":"#FFFFFF","accent":"#FFFFFF"}}]
        """#
        let f = try ConfigurationSupabase.fusionner(integre: integre, lignesDistantes: Data(distants.utf8))
        XCTAssertEqual(f.modele(id: "noel-sapin-dore")?.nom, "Sapin doré (édition 2027)")
        XCTAssertNotNil(f.modele(id: "nouveau"))
        XCTAssertNil(f.modele(id: "intrus"))
        XCTAssertEqual(f.modeles.count, integre.modeles.count + 1)
    }
}
