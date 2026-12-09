import Foundation

/// Réglages de l'horloge d'une création.
public struct ReglagesHorloge: Codable, Hashable, Sendable {
    public var style: StyleHorloge
    public var secondes: Bool
    public var afficheDate: Bool

    public init(style: StyleHorloge = .numerique, secondes: Bool = false, afficheDate: Bool = true) {
        self.style = style; self.secondes = secondes; self.afficheDate = afficheDate
    }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        style = c.souple(.style, StyleHorloge.repli)
        secondes = c.souple(.secondes, false)
        afficheDate = c.souple(.afficheDate, true)
    }
    enum CodingKeys: String, CodingKey { case style, secondes, afficheDate = "affiche_date" }
}

public struct ReglagesCalendrier: Codable, Hashable, Sendable {
    /// Nombre d'événements affichés (1 ou 2 : un petit widget doit rester lisible).
    public var nombre: Int
    public var afficheLieu: Bool

    public init(nombre: Int = 2, afficheLieu: Bool = false) { self.nombre = min(2, max(1, nombre)); self.afficheLieu = afficheLieu }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.init(nombre: c.souple(.nombre, 2), afficheLieu: c.souple(.afficheLieu, false))
    }
    enum CodingKeys: String, CodingKey { case nombre, afficheLieu = "affiche_lieu" }
}

public struct ReglagesMeteo: Codable, Hashable, Sendable {
    public var afficheMinMax: Bool
    public var unite: UniteTemperature

    public init(afficheMinMax: Bool = true, unite: UniteTemperature = .systeme) { self.afficheMinMax = afficheMinMax; self.unite = unite }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        afficheMinMax = c.souple(.afficheMinMax, true)
        unite = c.souple(.unite, UniteTemperature.repli)
    }
    enum CodingKeys: String, CodingKey { case afficheMinMax = "affiche_min_max", unite }
}

/// Recadrage choisi par l'utilisateur, indépendant de la taille d'écran.
/// - zoom : 1 = l'image remplit juste le carré ; jusqu'à `RecadrageCarre.zoomMax`.
/// - decalageX / decalageY : déplacement du centre, en fraction du côté du carré visible.
public struct EtatRecadrage: Codable, Hashable, Sendable {
    public var zoom: Double
    public var decalageX: Double
    public var decalageY: Double

    public init(zoom: Double = 1, decalageX: Double = 0, decalageY: Double = 0) {
        self.zoom = zoom; self.decalageX = decalageX; self.decalageY = decalageY
    }
    public static let initial = EtatRecadrage()
    enum CodingKeys: String, CodingKey { case zoom, decalageX = "decalage_x", decalageY = "decalage_y" }
}

/// Photo importée depuis la photothèque.
public struct PhotoCreation: Codable, Hashable, Sendable {
    /// Original (réduit à 2048 px max) conservé pour pouvoir recadrer à nouveau.
    public var fichierOriginal: String
    /// Image recadrée prête pour le widget (carré de `RecadrageCarre.coteRendu` px).
    public var fichierRendu: String
    public var largeurOriginal: Int
    public var hauteurOriginal: Int
    public var recadrage: EtatRecadrage
    /// Incrémenté à chaque nouveau rendu (invalide les caches).
    public var revision: Int

    public init(fichierOriginal: String, fichierRendu: String, largeurOriginal: Int, hauteurOriginal: Int,
                recadrage: EtatRecadrage = .initial, revision: Int = 1) {
        self.fichierOriginal = fichierOriginal; self.fichierRendu = fichierRendu
        self.largeurOriginal = largeurOriginal; self.hauteurOriginal = hauteurOriginal
        self.recadrage = recadrage; self.revision = revision
    }
    enum CodingKeys: String, CodingKey {
        case fichierOriginal = "fichier_original", fichierRendu = "fichier_rendu"
        case largeurOriginal = "largeur_original", hauteurOriginal = "hauteur_original", recadrage, revision
    }
}

/// Une création = un style complet. Chaque widget (photo, horloge, calendrier, météo) l'affiche à sa façon.
public struct Creation: Codable, Hashable, Identifiable, Sendable {
    public var id: UUID
    public var nom: String
    /// Modèle de départ (catalogue partagé).
    public var modeleID: String
    public var univers: String
    public var palette: Palette
    public var decor: Decor
    public var typographie: Typographie
    public var titre: String
    public var sousTitre: String
    public var photo: PhotoCreation?
    public var stylePhoto: StylePhoto
    /// Voile sombre sur la photo pour la lisibilité du texte (0 à 0,7).
    public var voile: Double
    public var textePhoto: TextePhoto
    public var horloge: ReglagesHorloge
    public var calendrier: ReglagesCalendrier
    public var meteo: ReglagesMeteo
    public var creeLe: Date
    public var modifieLe: Date

    public static let longueurMaxNom = 40
    public static let longueurMaxTitre = 28
    public static let longueurMaxSousTitre = 40
    public static let voileMax = 0.7

    public init(id: UUID = UUID(), nom: String, modeleID: String, univers: String, palette: Palette,
                decor: Decor = .aucun, typographie: Typographie = .arrondie, titre: String = "", sousTitre: String = "",
                photo: PhotoCreation? = nil, stylePhoto: StylePhoto = .pleine, voile: Double = 0.25,
                textePhoto: TextePhoto = .heure, horloge: ReglagesHorloge = ReglagesHorloge(),
                calendrier: ReglagesCalendrier = ReglagesCalendrier(), meteo: ReglagesMeteo = ReglagesMeteo(),
                creeLe: Date = Date(), modifieLe: Date = Date()) {
        self.id = id; self.nom = nom; self.modeleID = modeleID; self.univers = univers; self.palette = palette
        self.decor = decor; self.typographie = typographie; self.titre = titre; self.sousTitre = sousTitre
        self.photo = photo; self.stylePhoto = stylePhoto; self.voile = voile; self.textePhoto = textePhoto
        self.horloge = horloge; self.calendrier = calendrier; self.meteo = meteo
        self.creeLe = creeLe; self.modifieLe = modifieLe
        normaliser()
    }

    /// Création à partir d'un modèle du catalogue.
    public init(modele: ModeleWidget, id: UUID = UUID(), maintenant: Date = Date()) {
        self.init(id: id, nom: modele.nom, modeleID: modele.id, univers: modele.univers, palette: modele.palette,
                  decor: modele.decor, typographie: modele.typographie, titre: modele.titre, sousTitre: modele.sousTitre,
                  photo: nil, stylePhoto: modele.stylePhoto, voile: 0.25, textePhoto: .heure,
                  horloge: ReglagesHorloge(style: modele.horloge), creeLe: maintenant, modifieLe: maintenant)
    }

    /// Applique les limites (longueurs, bornes) : appelé à la création et avant chaque enregistrement.
    public mutating func normaliser() {
        nom = Creation.couper(nom.trimmingCharacters(in: .whitespacesAndNewlines), Creation.longueurMaxNom)
        if nom.isEmpty { nom = "Ma création" }
        titre = Creation.couper(titre, Creation.longueurMaxTitre)
        sousTitre = Creation.couper(sousTitre, Creation.longueurMaxSousTitre)
        voile = voile.isFinite ? min(Creation.voileMax, max(0, voile)) : 0.25
        calendrier.nombre = min(2, max(1, calendrier.nombre))
    }

    /// Le widget Photo a-t-il une image à montrer ?
    public var aUnePhoto: Bool { photo != nil }

    private static func couper(_ s: String, _ n: Int) -> String { s.count <= n ? s : String(s.prefix(n)) }

    enum CodingKeys: String, CodingKey {
        case id, nom, modeleID = "modele_id", univers, palette, decor, typographie, titre, sousTitre = "sous_titre"
        case photo, stylePhoto = "style_photo", voile, textePhoto = "texte_photo", horloge, calendrier, meteo
        case creeLe = "cree_le", modifieLe = "modifie_le"
    }

    /// Lecture tolérante : un champ manquant ou d'une version future prend sa valeur par défaut.
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(UUID.self, forKey: .id)
        nom = c.souple(.nom, "Ma création")
        modeleID = c.souple(.modeleID, "")
        univers = c.souple(.univers, "")
        palette = c.souple(.palette, Palette.parDefaut)
        decor = c.souple(.decor, Decor.aucun)
        typographie = c.souple(.typographie, Typographie.repli)
        titre = c.souple(.titre, "")
        sousTitre = c.souple(.sousTitre, "")
        photo = try? c.decodeIfPresent(PhotoCreation.self, forKey: .photo)
        stylePhoto = c.souple(.stylePhoto, StylePhoto.repli)
        voile = c.souple(.voile, 0.25)
        textePhoto = c.souple(.textePhoto, TextePhoto.repli)
        horloge = c.souple(.horloge, ReglagesHorloge())
        calendrier = c.souple(.calendrier, ReglagesCalendrier())
        meteo = c.souple(.meteo, ReglagesMeteo())
        creeLe = c.souple(.creeLe, Date(timeIntervalSince1970: 0))
        modifieLe = c.souple(.modifieLe, creeLe)
        normaliser()
    }
}

extension KeyedDecodingContainer {
    /// Valeur lue si présente et valide, sinon la valeur par défaut.
    func souple<T: Decodable>(_ cle: Key, _ defaut: T) -> T {
        (try? decodeIfPresent(T.self, forKey: cle)) ?? defaut
    }
}
