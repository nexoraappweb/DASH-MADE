/*
 * CONTENU D'ORIGINE DE DASHMADE
 * -----------------------------
 * Ces valeurs servent :
 *   - de contenu de départ en mode démonstration local ;
 *   - de contenu de secours lorsqu'une rubrique n'a encore jamais été enregistrée depuis l'administration ;
 *   - de source pour le fichier supabase/02_contenu_initial.sql.
 * Inutile de modifier ce fichier pour gérer le site : tout se fait depuis admin.html.
 * Les noms de champs sont ceux des colonnes de la base Supabase.
 */
(function () {
  "use strict";

  // Styles visuels des catégories (utilisés par les aperçus CarPlay illustratifs en 2D).
  // c1/c2 : dégradé du fond, tuile : couleur des widgets, acc : couleur d'accent, clair : texte foncé.
  const categories = [
    { id: "minimaliste", type: "creation", nom: "Minimaliste", description: "Lignes calmes, peu d'éléments, lisibilité maximale.", style: { c1: "#e3e9f4", c2: "#fbfcfe", tuile: "rgba(14,26,51,.07)", acc: "#2F5BFF", clair: true } },
    { id: "dark", type: "creation", nom: "Dark", description: "Fonds profonds et contrastes doux, parfaits de nuit.", style: { c1: "#0b1020", c2: "#1f2a4d", tuile: "rgba(255,255,255,.08)", acc: "#7CF0C8", clair: false } },
    { id: "elegant", type: "creation", nom: "Élégant", description: "Teintes chaudes et matières sobres.", style: { c1: "#2b2622", c2: "#6a5844", tuile: "rgba(255,240,220,.11)", acc: "#E8C89A", clair: false } },
    { id: "sport", type: "creation", nom: "Sport", description: "Énergie, rouge vif et graphite.", style: { c1: "#141b24", c2: "#5a1220", tuile: "rgba(255,255,255,.09)", acc: "#FF3B4E", clair: false } },
    { id: "colore", type: "creation", nom: "Coloré", description: "Dégradés vifs et joyeux.", style: { c1: "#ff7e5f", c2: "#6a5cff", tuile: "rgba(255,255,255,.2)", acc: "#FFE66D", clair: false } },
    { id: "premium", type: "creation", nom: "Premium", description: "Bleus profonds et finitions soignées.", style: { c1: "#0e1a33", c2: "#2f5bff", tuile: "rgba(255,255,255,.12)", acc: "#BFD0FF", clair: false } },
    { id: "fonds-ecran", type: "realisation", nom: "Fonds d'écran", description: "", style: null },
    { id: "widgets", type: "realisation", nom: "Widgets", description: "", style: null },
    { id: "personnalisations", type: "realisation", nom: "Personnalisations", description: "", style: null },
    { id: "tableaux-de-bord", type: "realisation", nom: "Tableaux de bord", description: "", style: null },
    { id: "packs", type: "realisation", nom: "Packs complets", description: "", style: null },
    { id: "autres", type: "realisation", nom: "Autres créations", description: "", style: null }
  ].map((c, i) => ({ image: null, visible: true, position: i, ...c }));

  // Catalogue. prix null = « Sur devis ».
  const creations = [
    { id: "epure", nom: "Épure", categorie_id: "minimaliste", resume: "Un ensemble clair et aéré, pensé pour la lisibilité.", personnalisable: ["Couleur d'accent", "Choix de la typographie des visuels"] },
    { id: "nuit-profonde", nom: "Nuit Profonde", categorie_id: "dark", resume: "Bleu nuit et touches menthe, agréable de nuit.", personnalisable: ["Couleur d'accent", "Intensité du contraste"], en_avant: true },
    { id: "cuivre-ardoise", nom: "Cuivre & Ardoise", categorie_id: "elegant", resume: "Une palette chaude, sobre et raffinée.", personnalisable: ["Teinte principale", "Initiales ou monogramme"], en_avant: true },
    { id: "circuit", nom: "Circuit", categorie_id: "sport", resume: "Rouge vif sur graphite, dynamique et net.", personnalisable: ["Couleur d'accent", "Motif graphique"] },
    { id: "prisme", nom: "Prisme", categorie_id: "colore", resume: "Dégradés lumineux pour une ambiance joyeuse.", personnalisable: ["Duo de couleurs", "Style du dégradé"], en_avant: true },
    { id: "signature", nom: "Signature", categorie_id: "premium", resume: "Notre ensemble le plus soigné, finitions détaillées.", personnalisable: ["Palette complète", "Visuels additionnels"], en_avant: true },
    { id: "brume", nom: "Brume", categorie_id: "minimaliste", resume: "Gris-bleu doux, très discret.", personnalisable: ["Couleur d'accent"] },
    { id: "neon-doux", nom: "Néon Doux", categorie_id: "dark", resume: "Contrastes nets et accents lumineux modérés.", personnalisable: ["Couleur néon", "Intensité de l'accent"] }
  ].map((c, i) => ({ description: "", inclus: [], prix: null, prix_barre: null, promo: "", images: [], actif: true, en_avant: false, position: i, ...c }));

  const prestations = [
    { id: "essentielle", nom: "Essentielle", description: "Une création du catalogue, prête à installer.", inclus: ["1 création du catalogue", "Fond d'écran iPhone assorti", "Guide d'installation"], avantages: ["Choix de la couleur d'accent"], possibilites: "Choix de la couleur d'accent", livrables: "Fichiers numériques + guide", accompagnement: "Aide par e-mail pour l'installation", compatibilite: "Vérification de votre iPhone et de votre version d'iOS" },
    { id: "premium", nom: "Premium", en_avant: true, badge: "La plus choisie", description: "La création et ses déclinaisons, avec accompagnement.", inclus: ["1 création + déclinaisons", "Visuels pour widgets compatibles", "Guide d'installation", "Une série de retouches"], avantages: ["Palette, accents et visuels additionnels", "Accompagnement pour configurer les widgets"], possibilites: "Palette, accents et visuels additionnels", livrables: "Fichiers numériques + guide illustré", accompagnement: "Accompagnement pour configurer les widgets", compatibilite: "Vérification iPhone, iOS et véhicule" },
    { id: "sur-mesure", nom: "Sur mesure", description: "Une création conçue avec vous, de A à Z.", inclus: ["Création conçue avec vous", "Visuels et widgets compatibles", "Validation avant livraison"], avantages: ["Style, couleurs et éléments définis ensemble", "Accompagnement complet"], possibilites: "Style, couleurs et éléments définis ensemble", livrables: "Fichiers numériques + guide personnalisé", accompagnement: "Accompagnement complet", compatibilite: "Étude de faisabilité avant tout devis" }
  ].map((p, i) => ({ prix: null, prix_prefixe: "", prix_barre: null, promo: "", image: null, en_avant: false, badge: "", bouton_texte: "Choisir cette formule", bouton_lien: "sur-mesure.html?formule=" + p.id, visible: true, position: i, ...p }));

  const etapes = [
    ["Découvrir les créations", "Parcourez le catalogue et les styles."],
    ["Choisir", "Sélectionnez une création ou une formule."],
    ["Envoyer votre demande", "Indiquez votre véhicule, votre iPhone et vos envies."],
    ["Nous préparons", "Nous créons une personnalisation compatible avec votre configuration."],
    ["Vous validez", "Vous vérifiez le résultat avant la livraison."],
    ["Livraison et accompagnement", "Vous recevez les fichiers et un guide pour les installer."]
  ].map(([titre, texte], i) => ({ id: "etape-" + (i + 1), titre, texte, visible: true, position: i }));

  const faq = [
    ["Que peut-on personnaliser dans Apple CarPlay ?", "Selon votre iPhone et votre véhicule : la disposition des apps, les widgets (iOS 26 ou ultérieur), le fond d'écran parmi les choix d'Apple, la taille du texte et certains modes d'apparence. Nos créations complètent ces réglages sans les contourner.", true],
    ["Peut-on modifier le fond d'écran système ?", "Pas librement. Apple propose une sélection de fonds ; nous ne pouvons pas y installer une image personnelle. Nous livrons des visuels assortis pour l'iPhone.", true],
    ["Peut-on changer les couleurs de toute l'interface ?", "Non. Seuls les réglages proposés par Apple sont disponibles, et nous ne promettons aucune recoloration complète.", true],
    ["Comment fonctionnent les widgets ?", "Avec iOS 26 ou ultérieur, les widgets des apps installées sur l'iPhone peuvent s'afficher dans CarPlay. Ils se règlent dans Réglages > Général > CarPlay > votre véhicule > Widgets.", false],
    ["Quels iPhone sont compatibles ?", "Les widgets CarPlay demandent iOS 26 ou ultérieur : votre iPhone doit donc être compatible avec cette version. Vérifiez sur le site d'Apple.", false],
    ["Tous les véhicules sont-ils compatibles ?", "Non, pas forcément. Certaines options dépendent du système CarPlay du véhicule. Nous vérifions votre configuration avant de confirmer.", false],
    ["Comment se passe une commande ?", "Vous choisissez une création ou une formule, vous envoyez votre demande, nous préparons la personnalisation, puis vous la validez avant livraison.", false],
    ["Comment recevoir sa création ?", "Les éléments sont livrés sous forme numérique, avec un guide. Les modalités précises vous sont confirmées à la validation de la commande.", false],
    ["Comment utiliser les éléments compatibles ?", "Notre guide explique chaque étape : réglage du fond d'écran de l'iPhone, ajout des widgets, configuration dans les réglages CarPlay.", false]
  ].map(([question, reponse, accueil], i) => ({ id: "faq-" + (i + 1), question, reponse, accueil, visible: true, position: i }));

  // niveau : ok = possible, limite = réglage Apple / guidé, non = impossible
  const compatibilites = [
    ["Fond d'écran CarPlay", "Choix parmi les fonds proposés par Apple dans les réglages CarPlay du véhicule.", "non", "Nous ne pouvons pas le remplacer par une image personnelle"],
    ["Widgets CarPlay", "Disponibles avec iOS 26 ou ultérieur : widgets des apps de l'iPhone, en piles réglables.", "ok", "Compatible"],
    ["Disposition des apps", "Se règle dans Réglages > Général > CarPlay > votre véhicule.", "limite", "Réglage fait par vous, nous vous guidons"],
    ["Apparence des icônes", "Modes proposés par Apple (par ex. Défaut, Sombre, Transparent).", "limite", "Réglage Apple, non personnalisable librement"],
    ["Couleurs de l'interface", "Aucune recoloration complète n'est possible.", "non", "Non"],
    ["Fond d'écran et visuels iPhone assortis", "Créations visuelles livrées pour l'iPhone.", "ok", "Création visuelle"]
  ].map(([element, apple, niveau, offre], i) => ({ id: "compat-" + (i + 1), element, apple, niveau, offre, visible: true, position: i }));

  const lien = (texte, url) => ({ texte, lien: url });

  const parametres = {
    nom: "Dashmade",
    slogan: "Créations et widgets pour CarPlay",
    logo: null,
    favicon: null,
    accent: "#2F5BFF",
    annonce: { visible: false, texte: "Nouvelles créations disponibles", lien: "creations.html" },
    contact: { email: "", telephone: "", adresse: "", horaires: "", whatsapp: "" },
    reseaux: [],
    menu: [
      { texte: "Accueil", lien: "index.html", visible: true },
      { texte: "Nos créations", lien: "creations.html", visible: true },
      { texte: "Réalisations", lien: "realisations.html", visible: true },
      { texte: "Personnalisations", lien: "personnalisations.html", visible: true },
      { texte: "Prestations", lien: "prestations.html", visible: true },
      { texte: "Comment ça marche", lien: "comment-ca-marche.html", visible: true },
      { texte: "FAQ", lien: "faq.html", visible: true },
      { texte: "Contact", lien: "contact.html", visible: true }
    ],
    bouton_entete: lien("Demander un devis", "sur-mesure.html"),
    livrables: ["Fond d'écran iPhone assorti", "Visuels prêts pour les widgets compatibles (selon l'app choisie)", "Guide d'installation pas à pas"],
    avertissement: "Dashmade est une marque indépendante, non affiliée à Apple Inc. Apple et CarPlay sont des marques d'Apple Inc.",
    mention_visuels: "Les aperçus CarPlay sans photo sont des illustrations : le rendu final dépend de votre véhicule, de votre iPhone et des réglages d'Apple.",
    pied_texte: "Créations visuelles, widgets compatibles et accompagnement, dans les limites réelles d'Apple.",
    mentions: "Éditeur du site : [nom ou raison sociale, adresse, e-mail, numéro SIREN le cas échéant].\n\nDirecteur de la publication : [nom].\n\nHébergement : [nom, adresse et téléphone de l'hébergeur].\n\nDonnées personnelles : les informations envoyées via les formulaires servent uniquement à répondre à votre demande. Vous pouvez demander leur consultation ou leur suppression en nous écrivant.\n\nMarques : Apple, iPhone et CarPlay sont des marques d'Apple Inc. Dashmade n'est pas affilié à Apple Inc."
  };

  // ----- Pages et sections -----
  const sec = (type, champs, visible = true) => ({ id: type + "-" + Math.random().toString(36).slice(2, 7), type, visible, ...champs });
  const fixe = (id, type, champs) => ({ id, type, visible: true, ...champs });
  const entete = (surtitre, titre, texte) => fixe("entete", "entete", { surtitre, titre, texte, image: null });
  const ctaFinal = () => fixe("cta", "cta", { titre: "Une idée précise en tête ?", texte: "Décrivez votre projet : nous vérifions ce qui est réellement possible sur votre configuration.", bouton1: lien("Demander du sur mesure", "sur-mesure.html"), bouton2: lien("Voir les créations", "creations.html") });

  const pages = {
    index: {
      seo: { titre: "Dashmade · Créations et widgets pour CarPlay", description: "Boutique de créations visuelles, widgets compatibles et personnalisations pour Apple CarPlay." },
      sections: [
        fixe("hero", "hero", { surtitre: "Boutique CarPlay", titre: "Votre CarPlay, avec un style bien à vous.", texte: "Créations visuelles, widgets compatibles et accompagnement, dans les limites réelles d'Apple.", image: null, creation_visuel: "signature", bouton1: lien("Découvrir les créations", "creations.html"), bouton2: lien("Personnaliser mon CarPlay", "sur-mesure.html"), atouts: ["Styles prêts à installer", "Compatibilité vérifiée", "Guide pas à pas"] }),
        fixe("categories", "categories", { titre: "Choisissez votre style", texte: "", selection: [], bouton: lien("Tout le catalogue", "creations.html") }),
        fixe("creations", "creations", { titre: "Créations à la une", texte: "Une sélection de nos ensembles les plus demandés.", mode: "en_avant", selection: [], nombre: 4, bouton: lien("Voir toutes les créations", "creations.html") }),
        fixe("prestations", "prestations", { titre: "Nos formules", texte: "De la création prête à installer au projet entièrement sur mesure.", bouton: lien("Comparer les formules", "prestations.html") }),
        fixe("realisations", "realisations", { titre: "Réalisations récentes", texte: "", mode: "en_avant", selection: [], nombre: 6, bouton: lien("Voir toutes les réalisations", "realisations.html") }),
        fixe("etapes", "etapes", { titre: "Comment ça marche", texte: "Du choix à l'installation, en quelques étapes simples.", bouton: lien("En savoir plus", "comment-ca-marche.html") }),
        fixe("faq", "faq", { titre: "Questions fréquentes", texte: "", mode: "accueil", bouton: lien("Toute la FAQ", "faq.html") }),
        ctaFinal()
      ]
    },
    creations: {
      seo: { titre: "Nos créations · Dashmade", description: "Catalogue de créations visuelles et de widgets compatibles CarPlay." },
      sections: [entete("Catalogue", "Nos créations", "Parcourez le catalogue, filtrez par style et trouvez l'ensemble qui vous ressemble."), fixe("catalogue", "catalogue", { texte_vide: "Aucune création ne correspond à votre recherche." }), ctaFinal()]
    },
    creation: {
      seo: { titre: "Création · Dashmade", description: "" },
      sections: [fixe("fiche", "fiche_creation", { titre_livrables: "Ce que vous recevez", note: "Le fond d'écran CarPlay lui-même reste l'un de ceux proposés par Apple. Les widgets demandent iOS 26 ou ultérieur.", bouton_principal: "Demander cette création", bouton_secondaire: lien("Poser une question", "contact.html"), titre_similaires: "Dans le même style" }), ctaFinal()]
    },
    realisations: {
      seo: { titre: "Réalisations · Dashmade", description: "Portfolio des personnalisations CarPlay réalisées." },
      sections: [entete("Portfolio", "Nos réalisations", "Des projets réels, par catégorie."), fixe("portfolio", "portfolio", { texte_vide: "Aucune réalisation publiée pour l'instant." }), ctaFinal()]
    },
    realisation: {
      seo: { titre: "Réalisation · Dashmade", description: "" },
      sections: [fixe("fiche", "fiche_realisation", { bouton_principal: "Demander une création similaire", titre_autres: "Autres réalisations" }), ctaFinal()]
    },
    personnalisations: {
      seo: { titre: "Widgets et personnalisations · Dashmade", description: "Ce qui est possible dans CarPlay, ce qui ne l'est pas, et ce que nous faisons pour vous." },
      sections: [
        entete("Personnalisations", "Ce qui est vraiment possible", "Ce que permet Apple, ce qui ne l'est pas, et ce que nous faisons pour vous."),
        fixe("atouts", "atouts", { titre: "Ce que nous créons pour vous", items: [{ icone: "widget", titre: "Visuels pour widgets", texte: "Des visuels prêts pour les apps de widgets compatibles." }, { icone: "iphone", titre: "Fond d'écran iPhone assorti", texte: "Un ensemble cohérent entre l'iPhone et CarPlay." }, { icone: "guide", titre: "Guide d'installation", texte: "Chaque réglage expliqué pas à pas." }] }),
        fixe("compat", "compat", { titre: "Possibilités et limites", texte: "", note: "Les possibilités d'Apple évoluent avec iOS : nous les vérifions avant chaque vente." }),
        fixe("categories", "categories", { titre: "Exemples de styles", texte: "", selection: [], bouton: lien("Voir le catalogue", "creations.html") }),
        ctaFinal()
      ]
    },
    prestations: {
      seo: { titre: "Nos prestations · Dashmade", description: "Les formules Dashmade : Essentielle, Premium et Sur mesure." },
      sections: [entete("Prestations", "Nos formules", "Trois formules claires. Les tarifs sont confirmés après vérification de votre configuration."), fixe("prestations", "prestations", { titre: "", texte: "", bouton: lien("", "") }), fixe("faq", "faq", { titre: "Questions fréquentes", texte: "", mode: "accueil", bouton: lien("Toute la FAQ", "faq.html") }), ctaFinal()]
    },
    "sur-mesure": {
      seo: { titre: "Personnalisation sur mesure · Dashmade", description: "Décrivez votre projet de personnalisation CarPlay." },
      sections: [entete("Sur mesure", "Votre projet sur mesure", "Décrivez votre projet : nous revenons vers vous avec une étude de faisabilité."), fixe("formulaire", "formulaire", { titre_aside: "Comment ça se passe", items_aside: ["Réponse sous 48 h ouvrées", "Étude de faisabilité gratuite", "Aucun paiement avant validation"], bouton: "Envoyer ma demande", message_succes: "Merci ! Votre demande a bien été enregistrée. Nous revenons vers vous rapidement." })]
    },
    "comment-ca-marche": {
      seo: { titre: "Comment ça marche · Dashmade", description: "Les étapes d'une commande Dashmade." },
      sections: [entete("Fonctionnement", "Comment ça marche", "Du catalogue à la livraison, chaque étape est simple et validée avec vous."), fixe("etapes", "etapes", { titre: "", texte: "", bouton: lien("", "") }), fixe("faq", "faq", { titre: "Vos questions", texte: "", mode: "accueil", bouton: lien("Toute la FAQ", "faq.html") }), ctaFinal()]
    },
    faq: {
      seo: { titre: "FAQ · Dashmade", description: "Réponses précises sur CarPlay, les widgets et nos créations." },
      sections: [entete("Aide", "Questions fréquentes", "Des réponses précises, y compris sur ce qui n'est pas possible."), fixe("faq", "faq", { titre: "", texte: "", mode: "toutes", bouton: lien("", "") }), ctaFinal()]
    },
    contact: {
      seo: { titre: "Contact · Dashmade", description: "Contacter Dashmade." },
      sections: [entete("Contact", "Parlons de votre projet", "Une question, une demande commerciale ou besoin d'aide pour l'installation ?"), fixe("contact", "contact", { titre_formulaire: "Écrivez-nous", bouton: "Envoyer", message_succes: "Merci ! Votre message a bien été enregistré." })]
    },
    "mentions-legales": {
      seo: { titre: "Mentions légales · Dashmade", description: "" },
      sections: [entete("", "Mentions légales", ""), fixe("legal", "legal", {})]
    }
  };

  window.DM_SEED = { categories, creations, realisations: [], prestations, etapes, faq, compatibilites, parametres, pages, demandes: [], medias: [] };
  window.DM_SECTION_FACTORY = sec;
})();
