import SwiftUI
import UIKit
import PhotosUI
import DashmadeUI

/// Éditeur d'une création : aperçu en direct (iPhone / CarPlay), photo, couleurs, textes, styles et informations.
struct EditeurVue: View {
    @Environment(Magasin.self) private var magasin
    @Environment(\.dismiss) private var dismiss

    @State private var creation: Creation
    private let originale: Creation
    let estNouvelle: Bool

    @State private var typeApercu: TypeWidget
    @State private var modeApercu: ModeApercu = .accueil

    @State private var elementPhoto: PhotosPickerItem?
    @State private var chargementPhoto = false
    /// Photo importée (ou original relu) en attente de recadrage.
    @State private var aRecadrer: PhotoSource?
    @State private var recadrageInitial = EtatRecadrage.initial
    /// Dernière source utilisée : permet de recadrer à nouveau une photo pas encore enregistrée.
    @State private var sourceCourante: PhotoSource?
    @State private var photoEnAttente: PhotoPreparee?
    @State private var apercuPhoto: UIImage?
    @State private var photoRetiree = false

    @State private var confirmationAbandon = false
    @State private var confirmationSuppression = false

    init(creation: Creation, estNouvelle: Bool, typeInitial: TypeWidget) {
        _creation = State(initialValue: creation)
        originale = creation
        self.estNouvelle = estNouvelle
        _typeApercu = State(initialValue: typeInitial)
    }

    private var aChange: Bool { estNouvelle || creation != originale || photoEnAttente != nil }

    private var imageApercu: UIImage? {
        if let apercuPhoto { return apercuPhoto }
        if photoRetiree { return nil }
        return magasin.image(pour: creation)
    }

    var body: some View {
        NavigationStack {
            Form {
                sectionNom
                sectionPhoto
                sectionTextes
                sectionCouleurs
                sectionStyle
                sectionHorloge
                sectionCalendrier
                sectionMeteo
                if !estNouvelle {
                    Section {
                        Button("Supprimer cette création", role: .destructive) { confirmationSuppression = true }
                    }
                }
            }
            .safeAreaInset(edge: .top, spacing: 0) { bandeauApercu }
            .navigationTitle(estNouvelle ? "Nouvelle création" : "Modifier")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Annuler") {
                        if aChange && !estNouvelle { confirmationAbandon = true } else { dismiss() }
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Enregistrer") { enregistrer() }
                        .fontWeight(.semibold)
                }
            }
            .interactiveDismissDisabled(aChange && !estNouvelle)
            .confirmationDialog("Abandonner les modifications ?", isPresented: $confirmationAbandon, titleVisibility: .visible) {
                Button("Abandonner", role: .destructive) { dismiss() }
                Button("Continuer l'édition", role: .cancel) {}
            }
            .confirmationDialog("Supprimer « \(creation.nom) » ?", isPresented: $confirmationSuppression, titleVisibility: .visible) {
                Button("Supprimer", role: .destructive) {
                    magasin.supprimer(originale)
                    dismiss()
                }
            } message: {
                Text("La création, sa photo recadrée et son original seront effacés de cet iPhone. Les widgets qui l'affichaient passeront automatiquement à une autre création.")
            }
            .onChange(of: elementPhoto) { _, element in
                Task { await importer(element) }
            }
            .onChange(of: creation.nom) { _, v in
                if v.count > Creation.longueurMaxNom { creation.nom = String(v.prefix(Creation.longueurMaxNom)) }
            }
            .onChange(of: creation.titre) { _, v in
                if v.count > Creation.longueurMaxTitre { creation.titre = String(v.prefix(Creation.longueurMaxTitre)) }
            }
            .onChange(of: creation.sousTitre) { _, v in
                if v.count > Creation.longueurMaxSousTitre { creation.sousTitre = String(v.prefix(Creation.longueurMaxSousTitre)) }
            }
            .sheet(item: $aRecadrer) { source in
                RecadrageVue(source: source, etatInitial: recadrageInitial) { etat in
                    valider(source, etat)
                }
            }
        }
    }

    // MARK: Aperçu

    private var bandeauApercu: some View {
        VStack(spacing: 10) {
            ApercuCreation(creation: creation, type: typeApercu, mode: modeApercu, cote: 150, imageForcee: imageApercu)
                .animation(.snappy, value: creation)
            Picker("Widget", selection: $typeApercu) {
                ForEach(TypeWidget.allCases) { t in
                    Text(t.libelle).tag(t)
                }
            }
            .pickerStyle(.segmented)
            Picker("Affichage", selection: $modeApercu) {
                ForEach(ModeApercu.allCases) { m in Text(m.libelle).tag(m) }
            }
            .pickerStyle(.segmented)
            .frame(maxWidth: 220)
            if modeApercu == .carPlay {
                Text("Aperçu indicatif : dans CarPlay le système retire le fond du widget et l'agrandit.")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
            }
        }
        .padding(.horizontal)
        .padding(.vertical, 10)
        .frame(maxWidth: .infinity)
        .background(.bar)
    }

    // MARK: Sections

    private var sectionNom: some View {
        Section {
            TextField("Nom de la création", text: $creation.nom)
            LabeledContent("Univers", value: magasin.nomUnivers(creation.univers))
            if let m = magasin.modele(de: creation) {
                LabeledContent("Modèle", value: m.nom)
            }
        } header: {
            Text("Création")
        }
    }

    private var sectionPhoto: some View {
        Section {
            if let image = imageApercu {
                HStack(spacing: 14) {
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFill()
                        .frame(width: 64, height: 64)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    VStack(alignment: .leading, spacing: 2) {
                        Text(photoEnAttente == nil ? "Photo enregistrée" : "Nouvelle photo (non enregistrée)")
                            .font(.subheadline.weight(.semibold))
                        Text("Image carrée de 720 × 720 px préparée pour le widget.")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                }
                Button {
                    Task { await recadrerDeNouveau() }
                } label: {
                    Label("Recadrer", systemImage: "crop")
                }
                Button(role: .destructive) {
                    creation.photo = nil
                    photoEnAttente = nil
                    apercuPhoto = nil
                    sourceCourante = nil
                    photoRetiree = true
                } label: {
                    Label("Retirer la photo", systemImage: "trash")
                }
            }
            PhotosPicker(selection: $elementPhoto, matching: .images) {
                Label(imageApercu == nil ? "Choisir une photo" : "Changer de photo", systemImage: "photo.on.rectangle.angled")
            }
            .disabled(chargementPhoto)
            if chargementPhoto {
                HStack { ProgressView(); Text("Préparation de la photo…").foregroundStyle(.secondary) }
            }
            if imageApercu != nil {
                Picker("Présentation", selection: $creation.stylePhoto) {
                    ForEach(StylePhoto.allCases, id: \.self) { Text($0.libelle).tag($0) }
                }
                Picker("Texte sur la photo", selection: $creation.textePhoto) {
                    ForEach(TextePhoto.allCases, id: \.self) { Text($0.libelle).tag($0) }
                }
                if creation.stylePhoto == .pleine {
                    LabeledContent("Voile de lisibilité") {
                        Slider(value: $creation.voile, in: 0...Creation.voileMax)
                            .frame(maxWidth: 180)
                    }
                }
            }
        } header: {
            Text("Photo")
        } footer: {
            Text("Seule la photo que vous choisissez est transmise à DASHMADE (aucun accès à toute la photothèque). Elle reste sur votre iPhone.")
        }
    }

    private var sectionTextes: some View {
        Section {
            TextField("Titre", text: $creation.titre)
            TextField("Sous-titre", text: $creation.sousTitre)
            Picker("Police", selection: $creation.typographie) {
                ForEach(Typographie.allCases, id: \.self) { Text($0.libelle).tag($0) }
            }
        } header: {
            Text("Textes")
        } footer: {
            Text("Titre : \(Creation.longueurMaxTitre) caractères au plus. Dans la voiture, privilégiez des textes courts.")
        }
    }

    private var sectionCouleurs: some View {
        Section {
            ColorPicker("Haut du fond", selection: couleur(\.fondHaut), supportsOpacity: false)
            ColorPicker("Bas du fond", selection: couleur(\.fondBas), supportsOpacity: false)
            ColorPicker("Texte", selection: couleur(\.texte), supportsOpacity: false)
            ColorPicker("Accent", selection: couleur(\.accent), supportsOpacity: false)
            ColorPicker("Surfaces", selection: couleur(\.surface), supportsOpacity: true)
            if !creation.palette.texteLisible {
                Label("Texte peu lisible sur ce fond : le widget utilisera automatiquement du blanc ou du noir.",
                      systemImage: "exclamationmark.triangle.fill")
                    .font(.footnote)
                    .foregroundStyle(.orange)
            }
            if let m = magasin.modele(de: creation), m.palette != creation.palette {
                Button("Revenir aux couleurs du modèle") { creation.palette = m.palette }
            }
        } header: {
            Text("Couleurs")
        }
    }

    private var sectionStyle: some View {
        Section {
            Picker("Décor", selection: $creation.decor) {
                ForEach(Decor.allCases, id: \.self) { Text($0.libelle).tag($0) }
            }
        } header: {
            Text("Décor")
        }
    }

    private var sectionHorloge: some View {
        Section {
            Picker("Style", selection: $creation.horloge.style) {
                ForEach(StyleHorloge.allCases, id: \.self) { Text($0.libelle).tag($0) }
            }
            if creation.horloge.style == .numerique {
                Toggle("Secondes", isOn: $creation.horloge.secondes)
            }
            if creation.horloge.style != .cadran {
                Toggle("Afficher la date", isOn: $creation.horloge.afficheDate)
            }
        } header: {
            Text("Horloge")
        } footer: {
            Text(creation.horloge.style == .cadran
                 ? "Cadran : aiguille des heures, anneau des minutes animé par iOS et heure exacte en chiffres."
                 : "L'heure est toujours l'heure réelle de l'iPhone, mise à jour par iOS.")
        }
    }

    private var sectionCalendrier: some View {
        Section {
            Stepper("Événements affichés : \(creation.calendrier.nombre)", value: $creation.calendrier.nombre, in: 1...2)
            Toggle("Afficher le lieu", isOn: $creation.calendrier.afficheLieu)
        } header: {
            Text("Calendrier")
        } footer: {
            Text(ServiceCalendrier.accesComplet
                 ? "Les événements viennent du calendrier de cet iPhone."
                 : "Autorisez l'accès au calendrier dans l'onglet Réglages pour voir vos événements.")
        }
    }

    private var sectionMeteo: some View {
        Section {
            Toggle("Températures min / max", isOn: $creation.meteo.afficheMinMax)
            Picker("Unité", selection: $creation.meteo.unite) {
                ForEach(UniteTemperature.allCases, id: \.self) { Text($0.libelle).tag($0) }
            }
            LabeledContent("Lieu", value: magasin.reglages.lieuMeteo?.nom ?? "Aucun lieu choisi")
        } header: {
            Text("Météo")
        } footer: {
            Text("Le lieu se choisit dans l'onglet Réglages et vaut pour toutes les créations. Données Apple Weather uniquement : sans données réelles, le widget indique « Météo indisponible ».")
        }
    }

    // MARK: Actions

    private func couleur(_ chemin: WritableKeyPath<Palette, Couleur>) -> Binding<Color> {
        Binding(
            get: { creation.palette[keyPath: chemin].color },
            set: { creation.palette[keyPath: chemin] = Couleur(color: $0) }
        )
    }

    private func importer(_ element: PhotosPickerItem?) async {
        guard let element else { return }
        chargementPhoto = true
        defer {
            chargementPhoto = false
            elementPhoto = nil
        }
        do {
            guard let donnees = try await element.loadTransferable(type: Data.self) else {
                throw TraitementPhoto.Erreur.illisible
            }
            let source = try await Task.detached(priority: .userInitiated) {
                try TraitementPhoto.importer(donnees)
            }.value
            recadrageInitial = .initial
            aRecadrer = source
        } catch {
            magasin.erreur = error.localizedDescription
        }
    }

    private func recadrerDeNouveau() async {
        if let sourceCourante, let enAttente = photoEnAttente {
            recadrageInitial = enAttente.recadrage
            aRecadrer = sourceCourante
            return
        }
        guard let photo = creation.photo, let espace = magasin.espace,
              let donnees = try? Data(contentsOf: espace.urlOriginal(photo.fichierOriginal)),
              let source = TraitementPhoto.relire(donnees) else {
            magasin.erreur = "L'original de cette photo est introuvable. Choisissez de nouveau la photo."
            return
        }
        recadrageInitial = photo.recadrage
        aRecadrer = source
    }

    private func valider(_ source: PhotoSource, _ etat: EtatRecadrage) {
        do {
            let resultat = try TraitementPhoto.preparer(source, recadrage: etat)
            photoEnAttente = resultat.photo
            apercuPhoto = resultat.apercu
            sourceCourante = source
            photoRetiree = false
            typeApercu = .photo
        } catch {
            magasin.erreur = error.localizedDescription
        }
    }

    private func enregistrer() {
        if magasin.enregistrer(creation, nouvellePhoto: photoEnAttente) != nil {
            dismiss()
        }
    }
}
