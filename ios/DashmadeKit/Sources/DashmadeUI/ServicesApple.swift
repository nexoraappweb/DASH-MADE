#if canImport(UIKit)
import UIKit
import DashmadeKit

public extension EspacePartage {
    /// Image recadrée (720 × 720 px) d'une création, lue dans l'App Group. Le widget ne charge jamais l'original.
    func imageRendue(pour creation: Creation) -> UIImage? {
        guard let nom = creation.photo?.fichierRendu else { return nil }
        return UIImage(contentsOfFile: urlImage(nom).path)
    }
}
#endif

#if canImport(EventKit)
import EventKit

/// Lecture du calendrier de l'iPhone (EventKit). Lecture seule, uniquement avec l'accès complet accordé par l'utilisateur.
public enum ServiceCalendrier {
    public static var statut: EKAuthorizationStatus { EKEventStore.authorizationStatus(for: .event) }
    public static var accesComplet: Bool { statut == .fullAccess }

    /// Demande l'accès complet (affiche l'alerte système avec le texte `NSCalendarsFullAccessUsageDescription`).
    public static func demanderAcces() async throws -> Bool {
        try await EKEventStore().requestFullAccessToEvents()
    }

    /// Événements du jour et des 36 prochaines heures. `nil` si l'accès n'est pas accordé.
    public static func evenements(a date: Date = Date()) -> [EvenementResume]? {
        guard accesComplet else { return nil }
        let store = EKEventStore()
        let debut = Calendar.current.startOfDay(for: date)
        let fin = date.addingTimeInterval(SelectionEvenements.horizon)
        let predicat = store.predicateForEvents(withStart: debut, end: fin, calendars: nil)
        return store.events(matching: predicat).map { (e: EKEvent) -> EvenementResume in
            let calendrier: EKCalendar? = e.calendar
            var couleur: Couleur?
            if let cg = calendrier?.cgColor { couleur = Couleur(cgColor: cg) }
            let debutEvenement: Date = e.startDate ?? date
            let finEvenement: Date = e.endDate ?? debutEvenement
            let titre: String = e.title ?? ""
            let identifiant: String = e.eventIdentifier ?? "\(debutEvenement.timeIntervalSince1970)-\(titre)"
            return EvenementResume(id: identifiant, titre: titre, debut: debutEvenement, fin: finEvenement,
                                   journeeEntiere: e.isAllDay, couleur: couleur, lieu: e.location)
        }
    }

    /// Enregistre un résumé des prochains événements dans l'App Group, pour le cas où l'extension
    /// ne pourrait pas lire EventKit elle-même. Efface le résumé si l'accès a été retiré.
    @discardableResult
    public static func enregistrerCopie(dans espace: EspacePartage, a date: Date = Date()) -> Bool {
        guard let liste = evenements(a: date) else {
            espace.effacerCalendrier()
            return false
        }
        let utiles = SelectionEvenements.prochains(liste, a: date, nombre: 20)
        return (try? espace.enregistrerCalendrier(InstantaneCalendrier(evenements: utiles, enregistreLe: date))) != nil
    }
}
#endif

#if canImport(WeatherKit) && canImport(CoreLocation)
import WeatherKit
import CoreLocation

/// Météo réelle fournie par Apple WeatherKit. Exige l'Apple Developer Program et la capacité WeatherKit
/// sur l'app **et** sur l'extension. En cas d'échec, aucune valeur n'est inventée : la raison est renvoyée.
public enum ServiceMeteo {
    /// Interroge WeatherKit pour le lieu choisi et met le résultat en cache dans l'App Group.
    /// - Returns: `nil` si la météo a été actualisée, sinon la raison de l'échec.
    public static func actualiser(lieu: LieuMeteo?, espace: EspacePartage, maintenant: Date = Date()) async -> RaisonMeteo? {
        guard let lieu, lieu.estValide else { return .lieuNonChoisi }
        do {
            let service = WeatherService.shared
            let position = CLLocation(latitude: lieu.latitude, longitude: lieu.longitude)
            let (actuelle, jours) = try await service.weather(for: position, including: .current, .daily)
            let aujourdhui = jours.forecast.first
            let attribution = try? await service.attribution
            let mesure = InstantaneMeteo(
                lieu: lieu.nom, latitude: lieu.latitude, longitude: lieu.longitude,
                temperature: actuelle.temperature.converted(to: .celsius).value,
                minimum: aujourdhui?.lowTemperature.converted(to: .celsius).value,
                maximum: aujourdhui?.highTemperature.converted(to: .celsius).value,
                symbole: actuelle.symbolName, condition: actuelle.condition.description,
                recueLe: maintenant, observeeLe: actuelle.date,
                lienLegal: attribution?.legalPageURL.absoluteString)
            try espace.enregistrerMeteo(mesure)
            return nil
        } catch {
            return raison(error)
        }
    }

    /// Classe l'erreur pour afficher un message utile, sans jamais montrer de valeur de remplacement.
    public static func raison(_ erreur: Error) -> RaisonMeteo {
        if let w = erreur as? WeatherError, case .permissionDenied = w { return .serviceNonAutorise }
        if erreur is URLError { return .reseau }
        let ns = erreur as NSError
        if ns.domain == NSURLErrorDomain { return .reseau }
        // Capacité WeatherKit absente ou compte non éligible : le service d'authentification échoue.
        if ns.domain.contains("WeatherDaemon") || ns.domain.contains("WDSJWTAuthenticator") { return .serviceNonAutorise }
        return .inconnue
    }

    /// Âge maximal du cache avant une nouvelle requête (économise le quota WeatherKit et le budget du widget).
    public static let ageAvantActualisation: TimeInterval = 30 * 60

    public static func doitActualiser(cache: InstantaneMeteo?, lieu: LieuMeteo?, maintenant: Date = Date()) -> Bool {
        guard let lieu, lieu.estValide else { return false }
        guard let cache, cache.concerne(lieu) else { return true }
        return maintenant.timeIntervalSince(cache.recueLe) > ageAvantActualisation
    }
}
#endif
