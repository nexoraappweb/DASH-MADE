import Foundation

/// Univers de modèles (Noël, hiver, personnages…).
public struct Univers: Codable, Hashable, Identifiable, Sendable {
    public var id: String
    public var nom: String
    public var description: String
    /// Nom de symbole SF Symbols.
    public var symbole: String

    public init(id: String, nom: String, description: String = "", symbole: String = "sparkles") {
        self.id = id; self.nom = nom; self.description = description; self.symbole = symbole
    }
}

/// Modèle du catalogue : point de départ d'une création.
public struct ModeleWidget: Codable, Hashable, Identifiable, Sendable {
    public var id: String
    public var nom: String
    public var univers: String
    public var resume: String
    public var palette: Palette
    public var decor: Decor
    public var typographie: Typographie
    public var titre: String
    public var sousTitre: String
    public var horloge: StyleHorloge
    public var stylePhoto: StylePhoto
    /// Widget dans lequel le modèle est le plus beau (mis en avant dans l'app).
    public var widgetConseille: TypeWidget
    /// Le modèle est pensé pour une photo personnelle.
    public var photoConseillee: Bool
    /// Identifiant de la création correspondante dans la boutique web (table `creations`), si elle existe.
    public var creationBoutique: String?
    public var visible: Bool
    public var position: Int

    enum CodingKeys: String, CodingKey {
        case id, nom, univers, resume, palette, decor, typographie = "typo", titre, sousTitre = "sous_titre", horloge
        case stylePhoto = "style_photo", widgetConseille = "widget_conseille", photoConseillee = "photo_conseillee"
        case creationBoutique = "creation_boutique", visible, position
    }

    public init(id: String, nom: String, univers: String, resume: String = "", palette: Palette, decor: Decor = .aucun,
                typographie: Typographie = .arrondie, titre: String = "", sousTitre: String = "",
                horloge: StyleHorloge = .numerique, stylePhoto: StylePhoto = .pleine, widgetConseille: TypeWidget = .horloge,
                photoConseillee: Bool = false, creationBoutique: String? = nil, visible: Bool = true, position: Int = 0) {
        self.id = id; self.nom = nom; self.univers = univers; self.resume = resume; self.palette = palette
        self.decor = decor; self.typographie = typographie; self.titre = titre; self.sousTitre = sousTitre
        self.horloge = horloge; self.stylePhoto = stylePhoto; self.widgetConseille = widgetConseille
        self.photoConseillee = photoConseillee; self.creationBoutique = creationBoutique
        self.visible = visible; self.position = position
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        nom = try c.decode(String.self, forKey: .nom)
        univers = c.souple(.univers, "")
        resume = c.souple(.resume, "")
        palette = try c.decode(Palette.self, forKey: .palette)
        decor = c.souple(.decor, Decor.aucun)
        typographie = c.souple(.typographie, Typographie.repli)
        titre = c.souple(.titre, "")
        sousTitre = c.souple(.sousTitre, "")
        horloge = c.souple(.horloge, StyleHorloge.repli)
        stylePhoto = c.souple(.stylePhoto, StylePhoto.repli)
        widgetConseille = c.souple(.widgetConseille, TypeWidget.repli)
        photoConseillee = c.souple(.photoConseillee, false)
        creationBoutique = try? c.decodeIfPresent(String.self, forKey: .creationBoutique)
        visible = c.souple(.visible, true)
        position = c.souple(.position, 0)
    }
}

public enum ErreurCatalogue: Error, Equatable, CustomStringConvertible {
    case formatInconnu(String)
    case versionNonPriseEnCharge(Int)
    case vide
    case identifiantEnDouble(String)
    case universInconnu(modele: String, univers: String)

    public var description: String {
        switch self {
        case .formatInconnu(let f): return "Format de catalogue inconnu : \(f)"
        case .versionNonPriseEnCharge(let v): return "Version de catalogue non prise en charge : \(v)"
        case .vide: return "Le catalogue ne contient aucun modèle visible."
        case .identifiantEnDouble(let id): return "Identifiant de modèle en double : \(id)"
        case .universInconnu(let m, let u): return "Le modèle \(m) appartient à un univers inconnu : \(u)"
        }
    }
}

/// Catalogue partagé (`shared/modeles-widgets.json`), identique pour l'app, le widget et la boutique.
public struct Catalogue: Codable, Hashable, Sendable {
    public static let formatAttendu = "dashmade-modeles-widgets"
    public static let versionMax = 1

    public var format: String
    public var version: Int
    public var univers: [Univers]
    public var modeles: [ModeleWidget]

    public init(univers: [Univers], modeles: [ModeleWidget]) {
        format = Catalogue.formatAttendu; version = 1; self.univers = univers; self.modeles = modeles
    }

    /// Lit et vérifie un catalogue.
    public static func lire(_ data: Data) throws -> Catalogue {
        let c = try JSONDecoder().decode(Catalogue.self, from: data)
        try c.verifier()
        return c
    }

    /// Catalogue intégré au module (copie de `shared/modeles-widgets.json`).
    public static func integre() throws -> Catalogue {
        guard let url = Bundle.module.url(forResource: "modeles-widgets", withExtension: "json") else {
            throw ErreurCatalogue.formatInconnu("fichier modeles-widgets.json absent du module")
        }
        return try lire(Data(contentsOf: url))
    }

    public func verifier() throws {
        guard format == Catalogue.formatAttendu else { throw ErreurCatalogue.formatInconnu(format) }
        guard version >= 1, version <= Catalogue.versionMax else { throw ErreurCatalogue.versionNonPriseEnCharge(version) }
        var vus = Set<String>()
        let idsUnivers = Set(univers.map(\.id))
        for m in modeles {
            guard vus.insert(m.id).inserted else { throw ErreurCatalogue.identifiantEnDouble(m.id) }
            guard idsUnivers.contains(m.univers) else { throw ErreurCatalogue.universInconnu(modele: m.id, univers: m.univers) }
        }
        guard modeles.contains(where: \.visible) else { throw ErreurCatalogue.vide }
    }

    /// Modèles visibles, dans l'ordre d'affichage.
    public var modelesVisibles: [ModeleWidget] {
        modeles.filter(\.visible).sorted { ($0.position, $0.nom) < ($1.position, $1.nom) }
    }

    public func modeles(univers id: String) -> [ModeleWidget] { modelesVisibles.filter { $0.univers == id } }

    public func modele(id: String) -> ModeleWidget? { modeles.first { $0.id == id } }

    /// Univers qui contiennent au moins un modèle visible.
    public var universUtilises: [Univers] {
        let ids = Set(modelesVisibles.map(\.univers))
        return univers.filter { ids.contains($0.id) }
    }

    /// Recherche simple (nom, résumé, univers), insensible à la casse et aux accents.
    public func rechercher(_ texte: String) -> [ModeleWidget] {
        let q = Catalogue.normaliser(texte)
        guard !q.isEmpty else { return modelesVisibles }
        let nomsUnivers = Dictionary(uniqueKeysWithValues: univers.map { ($0.id, $0.nom) })
        return modelesVisibles.filter { m in
            [m.nom, m.resume, nomsUnivers[m.univers] ?? ""].contains { Catalogue.normaliser($0).contains(q) }
        }
    }

    static func normaliser(_ s: String) -> String {
        s.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: Locale(identifier: "fr_FR"))
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }

    /// Modèle de secours si le catalogue est illisible (le widget n'est jamais vide).
    public static let modeleDeSecours = ModeleWidget(
        id: "secours", nom: "DASHMADE", univers: "horloges", resume: "", palette: .parDefaut, decor: .aucun,
        typographie: .arrondie, horloge: .numerique, widgetConseille: .horloge)
}
