import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Connexion FUTURE au catalogue Supabase de la boutique.
///
/// ⚠️ Inactive tant que `DashmadeSupabaseURL` et `DashmadeSupabaseAnonKey` sont vides dans l'Info.plist
/// (c'est le cas dans cette version). Elle lira la table `modeles_widgets` décrite dans
/// `docs/SUPABASE-APP.md` (migration NON exécutée). Seule la clé publique « anon/publishable » est
/// prévue : jamais de clé `service_role` dans l'app.
public struct ConfigurationSupabase: Equatable, Sendable {
    public var url: URL
    public var cleAnon: String

    public init?(url: String?, cleAnon: String?) {
        guard let u = url?.trimmingCharacters(in: .whitespaces), !u.isEmpty, let parsed = URL(string: u),
              parsed.scheme == "https", parsed.host != nil,
              let k = cleAnon?.trimmingCharacters(in: .whitespaces), !k.isEmpty else { return nil }
        // Garde-fou : une clé secrète ne doit jamais être embarquée dans l'app.
        if k.hasPrefix("sb_secret_") || ConfigurationSupabase.estCleServiceRole(k) { return nil }
        self.url = parsed; self.cleAnon = k
    }

    /// Lit la configuration dans l'Info.plist ; nil si absente (mode hors ligne : catalogue intégré).
    public static func depuis(bundle: Bundle) -> ConfigurationSupabase? {
        ConfigurationSupabase(url: bundle.object(forInfoDictionaryKey: "DashmadeSupabaseURL") as? String,
                              cleAnon: bundle.object(forInfoDictionaryKey: "DashmadeSupabaseAnonKey") as? String)
    }

    /// Détecte une ancienne clé JWT de rôle service_role (charge utile contenant "role":"service_role").
    static func estCleServiceRole(_ cle: String) -> Bool {
        let parties = cle.split(separator: ".")
        guard parties.count == 3 else { return false }
        var b64 = String(parties[1]).replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        while b64.count % 4 != 0 { b64 += "=" }
        guard let data = Data(base64Encoded: b64), let s = String(data: data, encoding: .utf8) else { return false }
        return s.replacingOccurrences(of: " ", with: "").contains("\"role\":\"service_role\"")
    }

    /// Requête PostgREST des modèles visibles (lecture publique prévue par RLS).
    public func requeteModeles() -> URLRequest {
        var c = URLComponents(url: url.appendingPathComponent("rest/v1/modeles_widgets"), resolvingAgainstBaseURL: false)!
        c.queryItems = [URLQueryItem(name: "select", value: "*"), URLQueryItem(name: "visible", value: "eq.true"),
                        URLQueryItem(name: "order", value: "position.asc")]
        var r = URLRequest(url: c.url!)
        r.setValue(cleAnon, forHTTPHeaderField: "apikey")
        r.setValue("Bearer \(cleAnon)", forHTTPHeaderField: "Authorization")
        r.setValue("application/json", forHTTPHeaderField: "Accept")
        r.timeoutInterval = 15
        return r
    }

    /// Fusionne les modèles distants avec le catalogue intégré (les univers restent ceux du catalogue intégré ;
    /// un modèle distant d'un univers inconnu est ignoré).
    public static func fusionner(integre: Catalogue, lignesDistantes data: Data) throws -> Catalogue {
        let distants = try JSONDecoder().decode([ModeleWidget].self, from: data)
        let univers = Set(integre.univers.map(\.id))
        var parID = Dictionary(uniqueKeysWithValues: integre.modeles.map { ($0.id, $0) })
        for m in distants where univers.contains(m.univers) { parID[m.id] = m }
        var c = integre
        c.modeles = parID.values.sorted { ($0.position, $0.id) < ($1.position, $1.id) }
        try c.verifier()
        return c
    }
}
