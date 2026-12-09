#if canImport(SwiftUI) && canImport(UIKit)
import SwiftUI
import DashmadeKit

/// Données « externes » d'un widget. `nil` = non applicable (ex. : météo pour un widget Horloge).
/// Aucune valeur n'est jamais inventée : en l'absence de données réelles, les vues affichent un état clair.
public struct DonneesWidget: Hashable, Sendable {
    public var meteo: EtatMeteo?
    public var calendrier: EtatCalendrier?
    public var systemeMetrique: Bool

    public init(meteo: EtatMeteo? = nil, calendrier: EtatCalendrier? = nil,
                systemeMetrique: Bool = Locale.current.measurementSystem == .metric) {
        self.meteo = meteo
        self.calendrier = calendrier
        self.systemeMetrique = systemeMetrique
    }
}

// MARK: - Fond

/// Fond d'une création : dégradé, photo plein cadre (widget Photo), voile de lisibilité et décor.
/// Sur l'écran d'accueil, il est placé dans `containerBackground` ; quand le système retire le fond
/// (CarPlay, StandBy), il est redessiné dans une carte arrondie par `CarteCreation`.
public struct FondCreation: View {
    let type: TypeWidget
    let creation: Creation
    let image: Image?

    public init(type: TypeWidget, creation: Creation, image: Image?) {
        self.type = type
        self.creation = creation
        self.image = image
    }

    private var photoPleine: Image? {
        type == .photo && creation.stylePhoto == .pleine ? image : nil
    }

    public var body: some View {
        ZStack {
            creation.palette.degrade
            if let photo = photoPleine {
                Color.clear
                    .overlay { photo.resizable().scaledToFill() }
                    .clipped()
                LinearGradient(colors: [.black.opacity(creation.voile * 0.25), .black.opacity(creation.voile)],
                               startPoint: .center, endPoint: .bottom)
            }
            DecorVue(decor: creation.decor, palette: creation.palette, graine: GenerateurDecor.graine(creation.modeleID))
        }
    }
}

// MARK: - Contenu

/// Premier plan d'un widget (texte, horloge, événements, météo).
public struct ContenuWidget: View {
    let type: TypeWidget
    let creation: Creation
    let image: Image?
    let donnees: DonneesWidget
    let date: Date

    public init(type: TypeWidget, creation: Creation, image: Image?, donnees: DonneesWidget, date: Date) {
        self.type = type
        self.creation = creation
        self.image = image
        self.donnees = donnees
        self.date = date
    }

    public var body: some View {
        Group {
            switch type {
            case .photo: ContenuPhoto(creation: creation, image: image)
            case .horloge: ContenuHorloge(creation: creation, date: date)
            case .calendrier: ContenuCalendrier(creation: creation, etat: donnees.calendrier, date: date)
            case .meteo: ContenuMeteo(creation: creation, etat: donnees.meteo, systemeMetrique: donnees.systemeMetrique)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

/// Création complète (fond + contenu) dessinée dans une carte arrondie, au premier plan.
/// Utilisée quand le système retire le fond du widget (CarPlay, StandBy) : la création reste visible.
public struct CarteCreation: View {
    let type: TypeWidget
    let creation: Creation
    let image: Image?
    let donnees: DonneesWidget
    let date: Date

    public init(type: TypeWidget, creation: Creation, image: Image?, donnees: DonneesWidget, date: Date) {
        self.type = type
        self.creation = creation
        self.image = image
        self.donnees = donnees
        self.date = date
    }

    public var body: some View {
        ContenuWidget(type: type, creation: creation, image: image, donnees: donnees, date: date)
            .padding(11)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { FondCreation(type: type, creation: creation, image: image) }
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}

// MARK: - Photo

struct ContenuPhoto: View {
    let creation: Creation
    let image: Image?

    private var palette: Palette { creation.palette }
    private var typo: Typographie { creation.typographie }

    var body: some View {
        switch creation.stylePhoto {
        case .pleine:
            VStack(alignment: .leading, spacing: 0) {
                if image == nil {
                    Spacer(minLength: 0)
                    photoManquante.frame(maxWidth: .infinity)
                }
                Spacer(minLength: 0)
                legende(couleur: image == nil ? palette.texteColor : .white, ombre: image != nil)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
        case .cadre:
            VStack(alignment: .leading, spacing: 6) {
                cadrePhoto
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .strokeBorder(palette.accentColor.opacity(0.9), lineWidth: 2))
                legende(couleur: palette.texteColor, ombre: false)
            }
        case .rond:
            VStack(spacing: 6) {
                cadrePhoto
                    .aspectRatio(1, contentMode: .fit)
                    .clipShape(Circle())
                    .overlay(Circle().strokeBorder(palette.accentColor, lineWidth: 3))
                legende(couleur: palette.texteColor, ombre: false)
            }
            .frame(maxWidth: .infinity)
        }
    }

    private var cadrePhoto: some View {
        Color.clear.overlay {
            if let image {
                image.resizable().scaledToFill()
            } else {
                ZStack {
                    palette.surfaceColor
                    photoManquante
                }
            }
        }
        .clipped()
    }

    private var photoManquante: some View {
        VStack(spacing: 4) {
            Image(systemName: "photo.badge.plus")
                .font(.system(size: 24, weight: .semibold))
            Text("Photo à choisir dans DASHMADE")
                .font(.system(size: 11, weight: .semibold))
                .multilineTextAlignment(.center)
                .lineLimit(2)
        }
        .foregroundStyle(palette.texteColor.opacity(0.9))
    }

    @ViewBuilder
    private func legende(couleur: Color, ombre: Bool) -> some View {
        Group {
            switch creation.textePhoto {
            case .heure:
                TexteVivant(FormatsDashmade.heure).font(typo.police(30, .bold)).monospacedDigit()
            case .date:
                TexteVivant(FormatsDashmade.dateCourte).font(typo.police(17, .bold))
            case .titre:
                VStack(alignment: .leading, spacing: 0) {
                    Text(creation.titre.isEmpty ? creation.nom : creation.titre).font(typo.police(19, .bold))
                    if !creation.sousTitre.isEmpty {
                        Text(creation.sousTitre).font(typo.police(12, .medium)).opacity(0.9)
                    }
                }
            case .aucun:
                EmptyView()
            }
        }
        .foregroundStyle(couleur)
        .lineLimit(1)
        .minimumScaleFactor(0.5)
        .shadow(color: ombre ? .black.opacity(0.5) : .clear, radius: 3, y: 1)
    }
}

// MARK: - Horloge

struct ContenuHorloge: View {
    let creation: Creation
    let date: Date

    private var palette: Palette { creation.palette }
    private var typo: Typographie { creation.typographie }

    var body: some View {
        if creation.horloge.style == .cadran {
            VStack(spacing: 4) {
                horloge
                TexteVivant(FormatsDashmade.heure)
                    .font(typo.police(15, .bold))
                    .monospacedDigit()
                    .foregroundStyle(palette.texteColor)
                    .lineLimit(1)
            }
        } else {
            VStack(alignment: .leading, spacing: 4) {
                if !creation.titre.isEmpty {
                    Text(creation.titre)
                        .textCase(.uppercase)
                        .font(typo.police(11, .bold))
                        .foregroundStyle(palette.accentLisible)
                        .lineLimit(1)
                }
                Spacer(minLength: 0)
                horloge
                if creation.horloge.afficheDate {
                    TexteVivant(FormatsDashmade.dateCourte)
                        .font(typo.police(13, .semibold))
                        .foregroundStyle(palette.texteColor.opacity(0.88))
                        .lineLimit(1)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        }
    }

    private var horloge: some View {
        HorlogeVue(creation: creation, date: date, couleurTexte: palette.texteColor,
                   accent: palette.accentLisible, surface: palette.surfaceColor)
    }
}

// MARK: - Calendrier

struct ContenuCalendrier: View {
    let creation: Creation
    let etat: EtatCalendrier?
    let date: Date

    private var palette: Palette { creation.palette }
    private var typo: Typographie { creation.typographie }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .firstTextBaseline) {
                TexteVivant(FormatsDashmade.jourSemaine)
                    .textCase(.uppercase)
                    .font(typo.police(11, .bold))
                    .foregroundStyle(palette.accentLisible)
                    .lineLimit(1)
                Spacer(minLength: 4)
                TexteVivant(FormatsDashmade.jour)
                    .font(typo.police(24, .bold))
                    .foregroundStyle(palette.texteColor)
            }
            contenu
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    @ViewBuilder
    private var contenu: some View {
        switch etat {
        case .evenements(let liste, _):
            evenements(SelectionEvenements.prochains(liste, a: date, nombre: creation.calendrier.nombre))
        case .nonAutorise, .none:
            message("calendar.badge.exclamationmark", "Autorisez le calendrier dans DASHMADE")
        }
    }

    @ViewBuilder
    private func evenements(_ liste: [EvenementResume]) -> some View {
        if liste.isEmpty {
            message("calendar", "Aucun événement à venir")
        } else {
            ForEach(liste) { e in
                HStack(spacing: 6) {
                    Capsule()
                        .fill(e.couleur?.color ?? palette.accentColor)
                        .frame(width: 3)
                    VStack(alignment: .leading, spacing: 1) {
                        Text(e.titre)
                            .font(typo.police(13, .semibold))
                            .foregroundStyle(palette.texteColor)
                        Text(horaire(e))
                            .font(.system(size: 11, weight: .medium))
                            .foregroundStyle(palette.texteColor.opacity(0.78))
                    }
                    .lineLimit(1)
                }
                .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    private func message(_ symbole: String, _ texte: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Image(systemName: symbole).font(.system(size: 18, weight: .semibold))
            Text(texte).font(.system(size: 12, weight: .semibold)).lineLimit(3)
        }
        .foregroundStyle(palette.texteColor.opacity(0.9))
        .padding(.top, 4)
    }

    private func horaire(_ e: EvenementResume) -> String {
        var texte: String
        if e.journeeEntiere {
            texte = "Toute la journée"
        } else if e.enCours(a: date) {
            texte = "En cours · fin \(e.fin.formatted(date: .omitted, time: .shortened))"
        } else {
            let heure = e.debut.formatted(date: .omitted, time: .shortened)
            if Calendar.current.isDate(e.debut, inSameDayAs: date) {
                texte = heure
            } else if let demain = Calendar.current.date(byAdding: .day, value: 1, to: date),
                      Calendar.current.isDate(e.debut, inSameDayAs: demain) {
                texte = "Demain \(heure)"
            } else {
                texte = e.debut.formatted(.dateTime.weekday(.abbreviated).hour().minute())
            }
        }
        if creation.calendrier.afficheLieu, let lieu = e.lieu, !lieu.isEmpty {
            texte += " · \(lieu)"
        }
        return texte
    }
}

// MARK: - Météo

struct ContenuMeteo: View {
    let creation: Creation
    let etat: EtatMeteo?
    let systemeMetrique: Bool

    private var palette: Palette { creation.palette }
    private var typo: Typographie { creation.typographie }

    var body: some View {
        switch etat {
        case .disponible(let m, let ancienne):
            disponible(m, ancienne: ancienne)
        case .indisponible(let raison):
            indisponible(raison)
        case .none:
            indisponible(.pasEncoreDeDonnees)
        }
    }

    private func disponible(_ m: InstantaneMeteo, ancienne: Bool) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(m.lieu)
                .font(typo.police(12, .bold))
                .foregroundStyle(palette.accentLisible)
                .lineLimit(1)
            HStack(alignment: .center, spacing: 6) {
                Image(systemName: m.symbole)
                    .symbolRenderingMode(.multicolor)
                    .font(.system(size: 26))
                Text(FormatTemperature.texte(celsius: m.temperature, unite: creation.meteo.unite, systemeMetrique: systemeMetrique))
                    .font(typo.police(38, .bold))
                    .foregroundStyle(palette.texteColor)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
            }
            Text(m.condition)
                .font(typo.police(12, .semibold))
                .foregroundStyle(palette.texteColor.opacity(0.9))
                .lineLimit(1)
            if creation.meteo.afficheMinMax,
               let minMax = FormatTemperature.minMax(m, unite: creation.meteo.unite, systemeMetrique: systemeMetrique) {
                Text(minMax)
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(palette.texteColor.opacity(0.8))
            }
            Spacer(minLength: 0)
            HStack(spacing: 4) {
                Text("\u{F8FF} Weather")
                if ancienne {
                    Text("· relevé à \(m.recueLe.formatted(date: .omitted, time: .shortened))")
                }
            }
            .font(.system(size: 11, weight: .medium))
            .foregroundStyle(palette.texteColor.opacity(0.7))
            .lineLimit(1)
            .minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private func indisponible(_ raison: RaisonMeteo) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Image(systemName: "cloud.slash")
                .font(.system(size: 24, weight: .semibold))
            Spacer(minLength: 0)
            Text("Météo indisponible")
                .font(typo.police(15, .bold))
            Text(raison.message)
                .font(.system(size: 11, weight: .medium))
                .opacity(0.85)
                .lineLimit(2)
        }
        .foregroundStyle(palette.texteColor)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}
#endif
