import SwiftUI
import DashmadeUI

@main
struct DashmadeApp: App {
    @State private var magasin = Magasin()

    var body: some Scene {
        WindowGroup {
            RacineVue()
                .environment(magasin)
                .onOpenURL { url in magasin.ouvrir(url) }
        }
    }
}
