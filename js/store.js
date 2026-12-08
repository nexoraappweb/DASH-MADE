// COUCHE DE DONNÉES — TEMPORAIRE : localStorage, propre à ce navigateur, non synchronisé entre appareils.
// Pour passer à Supabase : réimplémenter Store.* et Auth.* (mêmes signatures) ; le reste de l'application ne change pas.
const RC=[["fonds-ecran","Fonds d'écran"],["widgets","Widgets"],["personnalisations","Personnalisations"],["tableaux-de-bord","Tableaux de bord"],["packs","Packs complets"],["autres","Autres créations"]];
const Store={
 seed:{categories:[...SEED_CATS.map(c=>({...c,type:"creation"})),...RC.map(([id,name])=>({id,name,type:"realisation"}))],
  offers:SEED_OFFERS.map(o=>({...o,active:true,images:[]})),realisations:[],requests:[],
  settings:{...SEED_SITE,faq:SEED_FAQ,home:{title:"Votre CarPlay, avec un style bien à vous.",sub:"Créations visuelles, widgets compatibles et accompagnement, dans les limites réelles d'Apple."},accent:"#2F5BFF",logo:[],favicon:[]}},
 list(c){try{const v=localStorage.getItem("dm:"+c);if(v)return JSON.parse(v)}catch(e){}return structuredClone(this.seed[c])},
 save(c,v){try{localStorage.setItem("dm:"+c,JSON.stringify(v));return true}catch(e){return false}},
 upsert(c,o){const a=this.list(c);o.id=o.id||Math.random().toString(36).slice(2,9);const i=a.findIndex(x=>x.id===o.id);i<0?a.push(o):a[i]=o;return this.save(c,a)},
 remove(c,id){return this.save(c,this.list(c).filter(x=>x.id!==id))},
 move(c,id,d){const a=this.list(c),i=a.findIndex(x=>x.id===id),j=i+d;if(i<0||j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];this.save(c,a)},
 reset(){Object.keys(this.seed).forEach(c=>localStorage.removeItem("dm:"+c))}};
// DÉMO UNIQUEMENT : aucune sécurité réelle. À remplacer par Supabase Auth.
const Auth={ok:()=>sessionStorage.getItem("dm:demo")==="1",in(){sessionStorage.setItem("dm:demo","1")},out(){sessionStorage.removeItem("dm:demo")}};
const SITE=Store.list("settings"),ALLC=Store.list("categories"),CATS=ALLC.filter(c=>c.type==="creation"),RCATS=ALLC.filter(c=>c.type==="realisation"),
 CREATIONS=Store.list("offers").filter(o=>o.active!==false),REAL=Store.list("realisations").filter(r=>r.status==="published"),FAQ=SITE.faq;
