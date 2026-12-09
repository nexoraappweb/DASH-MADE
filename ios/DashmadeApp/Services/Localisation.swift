import Foundation
import CoreLocation
import MapKit
import DashmadeUI

/// Choix du lieu météo : recherche d'une ville, ou position actuelle lue **une fois** par l'app.
/// Les coordonnées sont arrondies à environ 1 km avant d'être enregistrées.
enum Localisation {
    struct Resultat: Identifiable, Hashable {
        let id = UUID()
        let nom: String
        let detail: String
        let latitude: Double
        let longitude: Double
    }

    static func arrondir(_ v: Double) -> Double { (v * 100).rounded() / 100 }

    static func lieu(_ r: Resultat) -> LieuMeteo {
        LieuMeteo(nom: r.nom, latitude: arrondir(r.latitude), longitude: arrondir(r.longitude), source: .ville)
    }

    /// Recherche de villes avec MapKit.
    static func rechercher(_ texte: String) async throws -> [Resultat] {
        let requete = MKLocalSearch.Request()
        requete.naturalLanguageQuery = texte
        requete.resultTypes = .address
        let reponse = try await MKLocalSearch(request: requete).start()
        return reponse.mapItems.prefix(12).map { (item: MKMapItem) -> Resultat in
            let p = item.placemark
            let nom = p.locality ?? item.name ?? texte
            let detail = [p.administrativeArea, p.country].compactMap { $0 }.joined(separator: ", ")
            return Resultat(nom: nom, detail: detail, latitude: p.coordinate.latitude, longitude: p.coordinate.longitude)
        }
    }
}

/// Lecture ponctuelle de la position (autorisation « Pendant l'utilisation de l'app »).
@MainActor
final class PositionPonctuelle: NSObject, CLLocationManagerDelegate {
    enum Erreur: LocalizedError {
        case refusee
        case indisponible
        var errorDescription: String? {
            switch self {
            case .refusee: return "L'accès à la position est refusé. Vous pouvez l'autoriser dans Réglages > DASHMADE, ou chercher une ville."
            case .indisponible: return "La position n'a pas pu être déterminée."
            }
        }
    }

    private let gestionnaire = CLLocationManager()
    private var suite: CheckedContinuation<CLLocation, Error>?

    func obtenir() async throws -> LieuMeteo {
        let position = try await withCheckedThrowingContinuation { (c: CheckedContinuation<CLLocation, Error>) in
            suite = c
            gestionnaire.delegate = self
            gestionnaire.desiredAccuracy = kCLLocationAccuracyKilometer
            demarrer()
        }
        var nom = "Ma position"
        if let marque = try? await CLGeocoder().reverseGeocodeLocation(position).first, let ville = marque.locality {
            nom = ville
        }
        return LieuMeteo(nom: nom, latitude: Localisation.arrondir(position.coordinate.latitude),
                         longitude: Localisation.arrondir(position.coordinate.longitude), source: .position)
    }

    private func demarrer() {
        switch gestionnaire.authorizationStatus {
        case .notDetermined: gestionnaire.requestWhenInUseAuthorization()
        case .denied, .restricted: terminer(.failure(Erreur.refusee))
        default: gestionnaire.requestLocation()
        }
    }

    private func terminer(_ resultat: Result<CLLocation, Error>) {
        guard let s = suite else { return }
        suite = nil
        s.resume(with: resultat)
    }

    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        Task { @MainActor in
            guard self.suite != nil else { return }
            switch self.gestionnaire.authorizationStatus {
            case .notDetermined: break
            case .denied, .restricted: self.terminer(.failure(Erreur.refusee))
            default: self.gestionnaire.requestLocation()
            }
        }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        let derniere = locations.last
        Task { @MainActor in
            if let derniere { self.terminer(.success(derniere)) } else { self.terminer(.failure(Erreur.indisponible)) }
        }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        Task { @MainActor in self.terminer(.failure(Erreur.indisponible)) }
    }
}
