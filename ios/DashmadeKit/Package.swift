// swift-tools-version:5.10
//
// DashmadeKit — code partagé entre l'application iPhone et l'extension WidgetKit.
//
// - DashmadeKit : modèles, catalogue, stockage App Group, recadrage, planification des
//   mises à jour, météo/calendrier (données). Aucune dépendance à l'interface : se compile
//   et se teste aussi sur Linux (`swift test`).
// - DashmadeUI  : vues SwiftUI communes (rendu des widgets, décors, horloges). Compilé
//   uniquement sur les plateformes Apple (fichiers entourés de `#if canImport(SwiftUI)`).
import PackageDescription

let package = Package(
    name: "DashmadeKit",
    defaultLocalization: "fr",
    platforms: [.iOS("26.0"), .macOS("15.0")],
    products: [
        .library(name: "DashmadeKit", targets: ["DashmadeKit"]),
        .library(name: "DashmadeUI", targets: ["DashmadeUI"])
    ],
    targets: [
        .target(name: "DashmadeKit", resources: [.copy("Resources/modeles-widgets.json")]),
        .target(name: "DashmadeUI", dependencies: ["DashmadeKit"]),
        .testTarget(name: "DashmadeKitTests", dependencies: ["DashmadeKit"])
    ]
)
