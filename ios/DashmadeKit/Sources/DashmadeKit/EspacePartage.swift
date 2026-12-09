import Foundation

/// Lieu utilisé pour la météo, choisi dans l'app (jamais deviné).
public struct LieuMeteo: Codable, Hashable, Sendable {
    public enum Source: String, Codable, Sendable { case ville, position }
    public var nom: String
    public var latitude: Double
    public var longitude: Double
    public var source: Source
    public var enregistreLe: Date

    public init(nom: String, latitude: Double, longitude: Double, source: Source, enregistreLe: Date = Date()) {
        self.nom = nom; self.latitude = latitude; self.longitude = longitude; self.source = source; self.enregistreLe = enregistreLe
    }

    public var estValide: Bool {
        latitude.isFinite && longitude.isFinite && (-90...90).contains(latitude) && (-180...180).contains(longitude)
    }

    enum CodingKeys: String, CodingKey { case nom, latitude, longitude, source, enregistreLe = "enregistre_le" }
}

/// Réglages communs à l'app et aux widgets.
public struct ReglagesPartages: Codable, Hashable, Sendable {
    /// Création utilisée par défaut pour chaque type de widget (clé : `TypeWidget.rawValue`).
    public var creationParWidget: [String: UUID]
    /// Créations proposées en premier lors du choix dans la configuration des widgets (« sélection CarPlay »).
    public var selectionCarPlay: [UUID]
    public var lieuMeteo: LieuMeteo?

    public init(creationParWidget: [String: UUID] = [:], selectionCarPlay: [UUID] = [], lieuMeteo: LieuMeteo? = nil) {
        self.creationParWidget = creationParWidget; self.selectionCarPlay = selectionCarPlay; self.lieuMeteo = lieuMeteo
    }

    public func creationParDefaut(pour type: TypeWidget) -> UUID? { creationParWidget[type.rawValue] }
    public mutating func definirCreationParDefaut(_ id: UUID?, pour type: TypeWidget) { creationParWidget[type.rawValue] = id }

    /// Retire les références à des créations supprimées.
    public mutating func nettoyer(idsExistants: Set<UUID>) {
        creationParWidget = creationParWidget.filter { idsExistants.contains($0.value) }
        var vus = Set<UUID>()
        selectionCarPlay = selectionCarPlay.filter { idsExistants.contains($0) && vus.insert($0).inserted }
    }

    enum CodingKeys: String, CodingKey {
        case creationParWidget = "creation_par_widget", selectionCarPlay = "selection_carplay", lieuMeteo = "lieu_meteo"
    }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        creationParWidget = c.souple(.creationParWidget, [:])
        selectionCarPlay = c.souple(.selectionCarPlay, [])
        lieuMeteo = try? c.decodeIfPresent(LieuMeteo.self, forKey: .lieuMeteo)
    }
}

public enum ErreurStockage: Error, Equatable, CustomStringConvertible {
    case conteneurIndisponible(String)
    case nomDeFichierInvalide(String)
    case ecritureImpossible(String)

    public var description: String {
        switch self {
        case .conteneurIndisponible(let g):
            return "Le dossier partagé « \(g) » est inaccessible. Vérifiez la capacité App Groups de l'app ET de l'extension."
        case .nomDeFichierInvalide(let n): return "Nom de fichier refusé : \(n)"
        case .ecritureImpossible(let m): return "Enregistrement impossible : \(m)"
        }
    }
}

/// Dossier partagé entre l'app et l'extension WidgetKit (App Group).
///
/// Organisation :
/// ```
/// creations.json        liste des créations (format « dashmade-creations », version 1)
/// reglages.json         réglages partagés (widget par défaut, sélection CarPlay, lieu météo)
/// meteo.json            dernière météo RÉELLE reçue d'Apple Weather (cache)
/// calendrier.json       résumé des prochains événements écrit par l'app (secours du widget)
/// Images/               images recadrées prêtes pour les widgets
/// Originaux/            photos importées (réduites), pour recadrer à nouveau
/// ```
/// Les écritures sont atomiques : l'extension ne lit jamais un fichier à moitié écrit.
public final class EspacePartage: @unchecked Sendable {
    public let racine: URL
    private let verrou = NSLock()
    private let fm = FileManager.default

    public static let formatCreations = "dashmade-creations"

    public init(racine: URL) throws {
        self.racine = racine
        for d in [racine, racine.appendingPathComponent("Images"), racine.appendingPathComponent("Originaux")] {
            try FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
        }
    }

    #if canImport(Darwin)
    /// Espace de l'App Group dont l'identifiant figure dans l'Info.plist (clé `DashmadeAppGroup`).
    public static func appGroup(bundle: Bundle = .main) throws -> EspacePartage {
        let groupe = identifiantAppGroup(bundle: bundle)
        guard let url = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: groupe) else {
            throw ErreurStockage.conteneurIndisponible(groupe)
        }
        return try EspacePartage(racine: url.appendingPathComponent("Dashmade", isDirectory: true))
    }
    #endif

    /// Identifiant de l'App Group lu dans l'Info.plist (rempli par Xcode à partir des réglages du projet).
    public static func identifiantAppGroup(bundle: Bundle = .main) -> String {
        (bundle.object(forInfoDictionaryKey: "DashmadeAppGroup") as? String).flatMap { $0.isEmpty ? nil : $0 }
            ?? "group.fr.dashmade.app"
    }

    // MARK: Créations

    private struct FichierCreations: Codable {
        var format: String
        var version: Int
        var creations: [Creation]
    }

    /// Toutes les créations, la plus récemment modifiée en premier. Fichier absent ou illisible : liste vide.
    public func creations() -> [Creation] {
        guard let data = try? Data(contentsOf: url("creations.json")),
              let f = try? EspacePartage.decodeur.decode(FichierCreations.self, from: data),
              f.format == EspacePartage.formatCreations else { return [] }
        return f.creations.sorted { $0.modifieLe > $1.modifieLe }
    }

    public func creation(id: UUID) -> Creation? { creations().first { $0.id == id } }

    /// Ajoute ou remplace une création (même identifiant). Met à jour la date de modification.
    @discardableResult
    public func enregistrer(_ creation: Creation, maintenant: Date = Date()) throws -> Creation {
        verrou.lock(); defer { verrou.unlock() }
        var c = creation
        c.normaliser()
        c.modifieLe = maintenant
        var toutes = creations().filter { $0.id != c.id }
        toutes.append(c)
        try ecrireCreations(toutes)
        return c
    }

    /// Supprime une création, ses images et ses références dans les réglages.
    public func supprimer(id: UUID) throws {
        verrou.lock(); defer { verrou.unlock() }
        let toutes = creations()
        if let c = toutes.first(where: { $0.id == id }), let p = c.photo {
            try? fm.removeItem(at: urlImage(p.fichierRendu))
            try? fm.removeItem(at: urlOriginal(p.fichierOriginal))
        }
        let restantes = toutes.filter { $0.id != id }
        try ecrireCreations(restantes)
        var r = reglages()
        r.nettoyer(idsExistants: Set(restantes.map(\.id)))
        try ecrireJSON(r, "reglages.json")
    }

    private func ecrireCreations(_ liste: [Creation]) throws {
        try ecrireJSON(FichierCreations(format: EspacePartage.formatCreations, version: 1, creations: liste), "creations.json")
    }

    // MARK: Réglages, météo, calendrier

    public func reglages() -> ReglagesPartages {
        lireJSON(ReglagesPartages.self, "reglages.json") ?? ReglagesPartages()
    }

    public func enregistrerReglages(_ r: ReglagesPartages) throws {
        verrou.lock(); defer { verrou.unlock() }
        var r = r
        r.nettoyer(idsExistants: Set(creations().map(\.id)))
        try ecrireJSON(r, "reglages.json")
    }

    public func meteoEnCache() -> InstantaneMeteo? { lireJSON(InstantaneMeteo.self, "meteo.json") }
    public func enregistrerMeteo(_ m: InstantaneMeteo) throws { try ecrireJSON(m, "meteo.json") }
    public func effacerMeteo() { try? fm.removeItem(at: url("meteo.json")) }

    public func calendrierEnregistre() -> InstantaneCalendrier? { lireJSON(InstantaneCalendrier.self, "calendrier.json") }
    public func enregistrerCalendrier(_ c: InstantaneCalendrier) throws { try ecrireJSON(c, "calendrier.json") }
    public func effacerCalendrier() { try? fm.removeItem(at: url("calendrier.json")) }

    // MARK: Images

    public func urlImage(_ nom: String) -> URL { racine.appendingPathComponent("Images").appendingPathComponent(nom) }
    public func urlOriginal(_ nom: String) -> URL { racine.appendingPathComponent("Originaux").appendingPathComponent(nom) }

    public func ecrireImage(_ data: Data, nom: String) throws { try ecrireFichier(data, urlImage(try EspacePartage.verifierNom(nom))) }
    public func ecrireOriginal(_ data: Data, nom: String) throws { try ecrireFichier(data, urlOriginal(try EspacePartage.verifierNom(nom))) }

    /// Données de l'image prête pour le widget, si elle existe.
    public func donneesImage(_ nom: String) -> Data? { try? Data(contentsOf: urlImage(nom)) }

    /// Supprime les images qui ne sont plus utilisées par aucune création. Renvoie le nombre de fichiers supprimés.
    @discardableResult
    public func nettoyerImages() -> Int {
        let photos = creations().compactMap(\.photo)
        let gardes = Set(photos.map(\.fichierRendu)), originaux = Set(photos.map(\.fichierOriginal))
        var n = 0
        for (dossier, garder) in [("Images", gardes), ("Originaux", originaux)] {
            let d = racine.appendingPathComponent(dossier)
            for f in (try? fm.contentsOfDirectory(atPath: d.path)) ?? [] where !garder.contains(f) {
                if (try? fm.removeItem(at: d.appendingPathComponent(f))) != nil { n += 1 }
            }
        }
        return n
    }

    /// Noms de fichiers pour une nouvelle version de la photo d'une création.
    public static func nomsFichiers(creation id: UUID, revision: Int) -> (rendu: String, original: String) {
        ("\(id.uuidString.lowercased())-r\(revision).jpg", "\(id.uuidString.lowercased())-original-r\(revision).jpg")
    }

    /// Refuse les chemins (« / », « .. ») : un nom de fichier ne peut pas sortir de son dossier.
    static func verifierNom(_ nom: String) throws -> String {
        let ok = !nom.isEmpty && nom.count <= 120 && !nom.contains("/") && !nom.contains("\\") && nom != "." && nom != ".."
            && !nom.hasPrefix(".") && nom.unicodeScalars.allSatisfy { $0.value >= 0x20 }
        guard ok else { throw ErreurStockage.nomDeFichierInvalide(nom) }
        return nom
    }

    // MARK: Outils

    static let encodeur: JSONEncoder = {
        let e = JSONEncoder()
        e.outputFormatting = [.prettyPrinted, .sortedKeys]
        e.dateEncodingStrategy = .iso8601
        return e
    }()
    static let decodeur: JSONDecoder = {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .iso8601
        return d
    }()

    private func url(_ nom: String) -> URL { racine.appendingPathComponent(nom) }

    private func lireJSON<T: Decodable>(_ type: T.Type, _ nom: String) -> T? {
        guard let data = try? Data(contentsOf: url(nom)) else { return nil }
        return try? EspacePartage.decodeur.decode(T.self, from: data)
    }

    private func ecrireJSON<T: Encodable>(_ valeur: T, _ nom: String) throws {
        let data: Data
        do { data = try EspacePartage.encodeur.encode(valeur) } catch { throw ErreurStockage.ecritureImpossible("\(error)") }
        try ecrireFichier(data, url(nom))
    }

    private func ecrireFichier(_ data: Data, _ url: URL) throws {
        do { try data.write(to: url, options: [.atomic]) } catch { throw ErreurStockage.ecritureImpossible(error.localizedDescription) }
    }
}
