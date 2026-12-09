import AppIntents
import WidgetKit
import DashmadeUI

/// Paramètre de configuration de chaque widget : la création à afficher.
/// Laissé vide, le widget utilise la création par défaut définie dans l'app (onglet CarPlay).
struct ChoixCreationIntent: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Création DASHMADE"

    @Parameter(title: "Création")
    var creation: CreationEntity?
}

struct CreationEntity: AppEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Création DASHMADE"
    static let defaultQuery = CreationQuery()

    let id: UUID
    let nom: String
    let univers: String

    init(_ creation: Creation) {
        id = creation.id
        nom = creation.nom
        univers = AccesPartage.catalogue?.univers.first { $0.id == creation.univers }?.nom ?? creation.univers
    }

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: "\(nom)", subtitle: "\(univers)")
    }
}

/// Lit les créations enregistrées par l'app dans l'App Group.
struct CreationQuery: EntityQuery {
    func entities(for identifiers: [CreationEntity.ID]) async throws -> [CreationEntity] {
        let creations = AccesPartage.espace()?.creations() ?? []
        return identifiers.compactMap { id in
            creations.first { $0.id == id }.map(CreationEntity.init)
        }
    }

    /// Sélection CarPlay d'abord, puis les autres créations (plus récentes en premier).
    func suggestedEntities() async throws -> [CreationEntity] {
        guard let espace = AccesPartage.espace() else { return [] }
        return ResolutionCreation.suggestions(creations: espace.creations(), reglages: espace.reglages())
            .map(CreationEntity.init)
    }
}
