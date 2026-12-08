// Formulaires publics. TEMPORAIRE : la demande est stockée dans ce navigateur uniquement (Store), aucun serveur.
// TODO Supabase : insert dans requests + upload des images d'inspiration.
const API={async submit(type,data,names){
 if(!Store.upsert("requests",{...data,type,files:names,status:"new",at:new Date().toISOString()}))throw new Error("save");
 return "Demande enregistrée dans ce navigateur uniquement (mode démonstration) : elle n'a pas été transmise à un serveur."}};
