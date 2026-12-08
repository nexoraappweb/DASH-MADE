// CONTENUS — modifier ici (prix, textes, coordonnées, créations). Prix null = « Sur devis » / « À définir ».
const SEED_SITE={brand:"Dashmade",contact:{email:null,phone:null,adresse:null,horaires:null},social:[/* {nom:"Instagram",url:"https://..."} */],
 legal:"Dashmade est une marque indépendante, non affiliée à Apple Inc. Apple et CarPlay sont des marques d'Apple Inc."};
const SEED_CATS=[
{id:"minimaliste",name:"Minimaliste",d:"Lignes calmes, peu d'éléments.",g:"linear-gradient(135deg,#e1e8f5,#fafbfe)",t:"rgba(14,26,51,.09)",a:"#2F5BFF",lt:1},
{id:"dark",name:"Dark",d:"Fonds profonds, contrastes doux.",g:"linear-gradient(135deg,#0b1020,#1f2a4d)",t:"rgba(255,255,255,.1)",a:"#7CF0C8"},
{id:"elegant",name:"Élégant",d:"Teintes chaudes et matières sobres.",g:"linear-gradient(135deg,#2b2622,#6a5844)",t:"rgba(255,240,220,.13)",a:"#E8C89A"},
{id:"sport",name:"Sport",d:"Énergie, rouge et graphite.",g:"linear-gradient(135deg,#141b24,#d7263d)",t:"rgba(255,255,255,.15)",a:"#fff"},
{id:"colore",name:"Coloré",d:"Dégradés vifs et joyeux.",g:"linear-gradient(135deg,#ff7e5f,#6a5cff)",t:"rgba(255,255,255,.22)",a:"#FFE66D"},
{id:"premium",name:"Premium",d:"Bleus profonds, finitions soignées.",g:"linear-gradient(135deg,#0e1a33,#2f5bff)",t:"rgba(255,255,255,.15)",a:"#BFD0FF"}];
const DELIVERS=["Fond d'écran iPhone assorti","Visuels prêts pour les widgets compatibles (selon l'app choisie)","Guide d'installation pas à pas"];
const SEED_OFFERS=[ // price: nombre (€) ou null
{id:"epure",name:"Épure",cat:"minimaliste",price:null,desc:"Un ensemble clair et aéré, pensé pour la lisibilité.",custom:["Couleur d'accent","Choix de la typographie des visuels"]},
{id:"nuit-profonde",name:"Nuit Profonde",cat:"dark",price:null,desc:"Bleu nuit et touches menthe, agréable de nuit.",custom:["Couleur d'accent","Intensité du contraste"]},
{id:"cuivre-ardoise",name:"Cuivre & Ardoise",cat:"elegant",price:null,desc:"Une palette chaude, sobre et raffinée.",custom:["Teinte principale","Initiales ou monogramme"]},
{id:"circuit",name:"Circuit",cat:"sport",price:null,desc:"Rouge vif sur graphite, dynamique et net.",custom:["Couleur d'accent","Motif graphique"]},
{id:"prisme",name:"Prisme",cat:"colore",price:null,desc:"Dégradés lumineux pour une ambiance joyeuse.",custom:["Duo de couleurs","Style du dégradé"]},
{id:"signature",name:"Signature",cat:"premium",price:null,desc:"Notre ensemble le plus soigné, finitions détaillées.",custom:["Palette complète","Visuels additionnels"]},
{id:"brume",name:"Brume",cat:"minimaliste",price:null,desc:"Gris-bleu doux, très discret.",custom:["Couleur d'accent"]},
{id:"neon-doux",name:"Néon Doux",cat:"dark",price:null,desc:"Contrastes nets et accents lumineux modérés.",custom:["Couleur néon","Intensité de l'accent"]}];
const COMPAT=[
["Fond d'écran CarPlay","Choix parmi les fonds proposés par Apple dans les réglages CarPlay du véhicule.","no","Nous ne pouvons pas le remplacer par une image personnelle"],
["Widgets CarPlay","Disponibles avec iOS 26 ou ultérieur : widgets des apps de l'iPhone, en piles réglables.","ok","Compatible"],
["Disposition des apps","Se règle dans Réglages > Général > CarPlay > votre véhicule.","li","Réglage fait par le client, nous vous guidons"],
["Apparence des icônes","Modes proposés par Apple (par ex. Défaut, Sombre, Transparent).","li","Réglage Apple, non personnalisable librement"],
["Couleurs de l'interface","Aucune recoloration complète n'est possible.","no","Non"],
["Fond d'écran et visuels iPhone assortis","Créations visuelles livrées pour l'iPhone.","ok","Création visuelle"]];
const PLANS=[
{name:"Essentielle",price:null,inc:["1 création du catalogue","Fond d'écran iPhone assorti","Guide d'installation"],poss:"Choix de la couleur d'accent",liv:"Fichiers numériques + guide",acc:"Aide par e-mail pour l'installation",compat:"Vérification de votre iPhone et de votre version d'iOS"},
{name:"Premium",price:null,hl:1,inc:["1 création + déclinaisons","Visuels pour widgets compatibles","Guide d'installation","Une série de retouches"],poss:"Palette, accents et visuels additionnels",liv:"Fichiers numériques + guide illustré",acc:"Accompagnement pour configurer les widgets",compat:"Vérification iPhone, iOS et véhicule"},
{name:"Sur mesure",price:null,inc:["Création conçue avec vous","Visuels et widgets compatibles","Validation avant livraison"],poss:"Style, couleurs et éléments définis ensemble",liv:"Fichiers numériques + guide personnalisé",acc:"Accompagnement complet",compat:"Étude de faisabilité avant tout devis"}];
const STEPS=[["Découvrir les créations","Parcourez le catalogue et les collections."],["Choisir","Sélectionnez une formule ou une création."],["Passer commande","Envoyez votre demande avec les informations de votre véhicule."],["Nous préparons","Nous créons la personnalisation compatible."],["Vous validez","Vous vérifiez le résultat avant livraison."],["Livraison et accompagnement","Vous recevez les éléments et un guide pour les utiliser."]];
const SEED_FAQ=[
["Que peut-on personnaliser dans Apple CarPlay ?","Selon votre iPhone et votre véhicule : la disposition des apps, les widgets (iOS 26 ou ultérieur), le fond d'écran parmi les choix d'Apple, la taille du texte et certains modes d'apparence. Nos créations complètent ces réglages sans les contourner."],
["Peut-on modifier le fond d'écran système ?","Pas librement. Apple propose une sélection de fonds ; nous ne pouvons pas y installer une image personnelle. Nous livrons des visuels assortis pour l'iPhone."],
["Peut-on changer les couleurs de toute l'interface ?","Non. Seuls les réglages proposés par Apple sont disponibles, et nous ne promettons aucune recoloration complète."],
["Comment fonctionnent les widgets ?","Avec iOS 26 ou ultérieur, les widgets des apps installées sur l'iPhone peuvent s'afficher dans CarPlay. Ils se règlent dans Réglages > Général > CarPlay > votre véhicule > Widgets."],
["Quels iPhone sont compatibles ?","Les widgets CarPlay demandent iOS 26 ou ultérieur : votre iPhone doit donc être compatible avec cette version. Vérifiez sur le site d'Apple."],
["Tous les véhicules sont-ils compatibles ?","Non, pas forcément. Certaines options dépendent du système CarPlay du véhicule. Nous vérifions votre configuration avant de confirmer."],
["Comment se passe une commande ?","Vous choisissez une création ou une formule, vous envoyez votre demande, nous préparons la personnalisation, puis vous la validez avant livraison."],
["Comment recevoir sa création ?","Les éléments sont livrés sous forme numérique, avec un guide. Les modalités précises vous sont confirmées à la validation de la commande."],
["Comment utiliser les éléments compatibles ?","Notre guide explique chaque étape : réglage du fond d'écran de l'iPhone, ajout des widgets, configuration dans les réglages CarPlay."]];
