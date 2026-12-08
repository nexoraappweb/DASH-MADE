// ADMINISTRATION — session de DÉMO (aucune sécurité réelle) ; données dans Store (localStorage, temporaire).
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const E=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const A=$("#adm"),ST={new:"Nouvelle",progress:"En cours",waiting:"En attente du client",done:"Terminée",refused:"Refusée"};
const SECS=[["dashboard","Tableau de bord"],["realisations","Réalisations"],["offers","Catalogue"],["categories","Catégories"],["requests","Demandes"],["contenu","Contenu"],["parametres","Paramètres"]];
const g=(o,p)=>p.split(".").reduce((a,k)=>a?.[k],o),st=(o,p,v)=>{const k=p.split("."),l=k.pop();k.reduce((a,x)=>(a[x]??={}),o)[l]=v};
const CO=t=>()=>Store.list("categories").filter(c=>c.type===t).map(c=>[c.id,c.name]);
const SC={
 realisations:{t:"Réalisation",f:[["title","Titre","text"],["cat","Catégorie","sel",CO("realisation")],["desc","Description","area"],["tags","Étiquettes (séparées par des virgules)","csv"],["date","Date de réalisation","date"],["images","Photos (la première est l'image principale)","imgs"],["status","Statut","sel",()=>[["draft","Brouillon"],["published","Publiée"]]],["featured","Mettre en avant sur l'accueil","chk"]],
  row:r=>r.title,sub:r=>(r.status==="published"?"Publiée":"Brouillon")+(r.featured?" · À l'accueil":""),tog:["status","published","draft","Dépublier","Publier"]},
 offers:{t:"Offre",f:[["name","Nom","text"],["cat","Catégorie","sel",CO("creation")],["desc","Description","area"],["custom","Éléments personnalisables (virgules)","csv"],["price","Prix en € (vide = Sur devis)","number"],["promo","Mention promotionnelle","text"],["images","Images (la première est l'image principale)","imgs"],["active","Offre active (visible au public)","chk"],["featured","Mettre en avant","chk"]],
  row:r=>r.name,sub:r=>(r.price==null?"Sur devis":r.price+" €")+(r.active===false?" · Désactivée":""),tog:["active",true,false,"Désactiver","Activer"]},
 categories:{t:"Catégorie",f:[["name","Nom","text"],["type","Type","sel",()=>[["creation","Création (catalogue)"],["realisation","Réalisation (portfolio)"],["service","Service"]]]],row:r=>r.name,sub:r=>({creation:"Création",realisation:"Réalisation",service:"Service"}[r.type]||r.type)},
 contenu:{f:[["home.title","Titre principal de l'accueil","text"],["home.sub","Texte de présentation de l'accueil","area"],["faq","Questions/réponses FAQ (une par ligne : Question | Réponse)","qa"]]},
 parametres:{f:[["brand","Nom de la boutique","text"],["accent","Couleur principale","color"],["logo","Logo","imgs"],["favicon","Favicon","imgs"],["contact.email","E-mail","text"],["contact.phone","Téléphone","text"],["contact.adresse","Adresse","text"],["contact.horaires","Horaires","text"],["social","Réseaux sociaux (une ligne : Nom | https://…)","soc"],["legal","Mentions et texte de présentation","area"]]}};
let IM={},RQ={q:"",s:""};
const rz=f=>new Promise(r=>{const im=new Image,u=URL.createObjectURL(f);im.onload=()=>{const k=Math.min(1,900/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=im.width*k;c.height=im.height*k;c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);r(c.toDataURL("image/jpeg",.72))};im.src=u});
const imgsHtml=k=>(IM[k]||[]).map((u,i)=>`<div class="th"><img src="${u}" alt=""><span>${i?"":"Principale"}</span><button type="button" data-im="${k}" data-i="${i}" data-d="-1" aria-label="Avancer">←</button><button type="button" data-im="${k}" data-i="${i}" data-d="1" aria-label="Reculer">→</button><button type="button" data-im="${k}" data-i="${i}" data-d="0" aria-label="Retirer">✕</button></div>`).join("");
function fld([k,l,t,o],v){
 if(t==="qa"){v=(v||[]).map(x=>x[0]+" | "+x[1]).join("\n");t="area"}
 if(t==="soc"){v=(v||[]).map(x=>x.nom+" | "+x.url).join("\n");t="area"}
 if(t==="imgs"){IM[k]=[...(v||[])];return `<div class="f full"><span>${l}</span><div class="imgs" id="im-${k}">${imgsHtml(k)}</div><input type="file" accept="image/*" ${k==="images"?"multiple":""} data-up="${k}"></div>`}
 if(t==="chk")return `<label class="f chk full"><input type="checkbox" name="${k}" ${v?"checked":""}> ${l}</label>`;
 let h;
 if(t==="area")h=`<textarea name="${k}" rows="4">${E(v)}</textarea>`;
 else if(t==="sel")h=`<select name="${k}">${o().map(([a,b])=>`<option value="${a}" ${a===v?"selected":""}>${E(b)}</option>`).join("")}</select>`;
 else h=`<input name="${k}" type="${t==="csv"?"text":t}" value="${E(t==="csv"?(v||[]).join(", "):v)}">`;
 return `<label class="f ${t==="area"?"full":""}">${l}${h}</label>`}
const pairs=v=>v.split("\n").map(l=>l.split("|").map(x=>x.trim())).filter(x=>x[0]&&x[1]);
const val=(sc,fm)=>{const o={};for(const[k,,t]of sc.f){let v;if(t==="imgs")v=IM[k];else if(t==="chk")v=fm.elements[k].checked;else{v=fm.elements[k].value;if(t==="csv")v=v.split(",").map(x=>x.trim()).filter(Boolean);else if(t==="number")v=v===""?null:+v;else if(t==="qa")v=pairs(v);else if(t==="soc")v=pairs(v).map(([nom,url])=>({nom,url}))}o[k]=v}return o};
const route=()=>location.hash.replace(/^#\//,"").split("/");
function login(){A.innerHTML=`<div class="lg"><h2>Espace administrateur</h2><p class="demo"><b>Mode démonstration.</b> Il n'y a aucune véritable authentification : cette page n'est pas sécurisée et n'importe quel visiteur peut l'ouvrir. Une connexion sécurisée (Supabase Auth) devra la remplacer avant toute mise en ligne.</p><button class="btn" id="li">Entrer en mode démonstration</button><a href="index.html">← Retour à la boutique</a></div>`;$("#li").onclick=()=>{Auth.in();render()}}
function render(){if(!Auth.ok())return login();const[c="dashboard",id]=route();
 A.innerHTML=`<div class="ad"><aside><strong style="margin-bottom:.6rem">Administration</strong>${SECS.map(([k,n])=>`<a href="#/${k}" class="${k===c?"on":""}">${n}</a>`).join("")}<div class="sp"><a href="index.html">Voir la boutique</a><a href="#" data-out>Quitter</a></div></aside><div class="ma"><p class="demo">Mode démonstration · données enregistrées uniquement dans ce navigateur (temporaire, non synchronisées entre appareils) · <a href="#" data-reset>Réinitialiser les données de démo</a></p><div id="view"></div></div></div>`;
 const v=$("#view");IM={};
 if(c==="requests")reqs(v,id);else if(c==="contenu"||c==="parametres")setf(v,c);else if(SC[c])id?form(v,c,id):list(v,c);else dash(v)}
function dash(v){const R=Store.list("realisations"),O=Store.list("offers"),Q=Store.list("requests"),n=s=>Q.filter(q=>q.status===s).length,pub=R.filter(r=>r.status==="published").length;
 const L=(a,h,f)=>a.length?a.slice(-3).reverse().map(f).join(""):`<p class="lead">Aucun élément.</p>`;
 v.innerHTML=`<h2>Tableau de bord</h2><div class="kp">${[["Réalisations publiées",pub],["Brouillons",R.length-pub],["Produits et offres",O.length],["Demandes reçues",Q.length],["Demandes à traiter",n("new")+n("progress")]].map(([l,x])=>`<div class="k"><b>${x}</b>${l}</div>`).join("")}</div>
 <h3>Demandes par statut</h3><div class="bars">${Object.entries(ST).map(([k,l])=>`<div><span style="width:170px">${l}</span><i style="width:${n(k)*30}px"></i>${n(k)}</div>`).join("")}</div>
 <h3 style="margin-top:1.2rem">Dernières réalisations</h3>${L(R,0,r=>`<div class="ar"><div><strong>${E(r.title)}</strong></div><a class="btn s o" href="#/realisations/${r.id}">Modifier</a></div>`)}
 <h3 style="margin-top:1.2rem">Dernières demandes</h3>${L(Q,0,r=>`<div class="ar"><div><strong>${E(r.prenom||"?")}</strong><small>${E(r.email||"")} · ${ST[r.status]}</small></div><a class="btn s o" href="#/requests/${r.id}">Ouvrir</a></div>`)}
 <h3 style="margin-top:1.2rem">Accès rapide</h3><div class="ab">${SECS.slice(1).map(([k,l])=>`<a href="#/${k}">${l}</a>`).join("")}</div>`}
function list(v,c){const sc=SC[c],a=Store.list(c);
 v.innerHTML=`<div class="ah"><h2>${sc.t}s</h2><button class="btn s" data-new>Ajouter</button></div>`+(a.length?a.map(r=>`<div class="ar" data-id="${r.id}">${r.images&&r.images[0]?`<img src="${r.images[0]}" alt="">`:`<span class="ph0"></span>`}<div><strong>${E(sc.row(r))}</strong><small>${E(sc.sub(r))}</small></div><div class="ab"><button data-act="up" aria-label="Monter">↑</button><button data-act="dn" aria-label="Descendre">↓</button>${sc.tog?`<button data-act="tog">${r[sc.tog[0]]===sc.tog[1]?sc.tog[3]:sc.tog[4]}</button>`:""}<button data-act="ed">Modifier</button><button class="dg" data-act="del">Supprimer</button></div></div>`).join(""):`<p class="lead">Rien pour l'instant. Utilisez « Ajouter ».</p>`)}
function form(v,c,id){const sc=SC[c],o=id==="new"?{status:"draft",active:true,type:"creation",date:new Date().toISOString().slice(0,10)}:Store.list(c).find(x=>x.id===id)||{};
 v.innerHTML=`<div class="ah"><h2>${id==="new"?"Ajouter":"Modifier"} : ${sc.t}</h2></div><form class="af" id="fm">${sc.f.map(f=>fld(f,o[f[0]])).join("")}<div class="full ab"><button class="btn" type="submit">Enregistrer</button><a class="btn o" href="#/${c}">Annuler</a></div></form>`;
 $("#fm").onsubmit=e=>{e.preventDefault();const x=val(sc,e.target);if(!String(x[sc.f[0][0]]||"").trim())return alert("Le premier champ est obligatoire.");
  if(id==="new")delete o.id;if(Store.upsert(c,{...o,...x}))location.hash="#/"+c;else alert("Stockage du navigateur plein : retirez des images ou utilisez des images plus petites.")}}
function setf(v,c){const sc=SC[c],cur=Store.list("settings");
 v.innerHTML=`<div class="ah"><h2>${c==="contenu"?"Contenu des pages":"Paramètres"}</h2></div><form class="af" id="fm">${sc.f.map(f=>fld(f,g(cur,f[0]))).join("")}<div class="full ab"><button class="btn" type="submit">Enregistrer</button><span id="msg" role="status"></span></div></form>`;
 $("#fm").onsubmit=e=>{e.preventDefault();const x=val(sc,e.target);for(const k in x)st(cur,k,x[k]);$("#msg").textContent=Store.save("settings",cur)?"Enregistré. Le site public est à jour.":"Stockage plein : images trop lourdes."}}
function reqs(v,id){const Q=Store.list("requests");
 if(id){const r=Q.find(x=>x.id===id);if(!r){location.hash="#/requests";return}
  v.innerHTML=`<div class="ah"><h2>Demande de ${E(r.prenom||"?")}</h2><a class="btn s o" href="#/requests">Retour</a></div><div class="af"><div class="full">${Object.entries(r).filter(([k])=>!["id","status","at"].includes(k)).map(([k,x])=>`<p><b>${E(k)}</b> : ${E(Array.isArray(x)?x.join(", "):x)}</p>`).join("")}<p>Reçue le ${new Date(r.at).toLocaleString("fr-FR")}</p></div><label class="f">Statut<select id="rs">${Object.entries(ST).map(([a,b])=>`<option value="${a}" ${a===r.status?"selected":""}>${b}</option>`).join("")}</select></label><div class="full ab"><button class="dg" data-act="del" data-id="${r.id}">Supprimer</button></div></div>`;
  $("#rs").onchange=ev=>{r.status=ev.target.value;Store.upsert("requests",r)};return}
 v.innerHTML=`<div class="ah"><h2>Demandes clients</h2></div><div class="bar" style="display:flex;gap:.6rem;flex-wrap:wrap;margin-bottom:1rem"><input id="rq" type="search" placeholder="Rechercher" value="${E(RQ.q)}" aria-label="Rechercher"><select id="rf"><option value="">Tous les statuts</option>${Object.entries(ST).map(([a,b])=>`<option value="${a}" ${a===RQ.s?"selected":""}>${b}</option>`).join("")}</select></div><div id="rl"></div>`;
 const paint=()=>{const L=Q.filter(r=>(!RQ.s||r.status===RQ.s)&&JSON.stringify(r).toLowerCase().includes(RQ.q)).reverse();$("#rl").innerHTML=L.length?L.map(r=>`<div class="ar" data-id="${r.id}"><div><strong>${E(r.prenom||"?")} · ${E(r.email||"")}</strong><small>${new Date(r.at).toLocaleDateString("fr-FR")} · ${r.type==="contact"?"Contact":"Sur mesure"} · ${ST[r.status]}</small></div><div class="ab"><button data-act="open">Ouvrir</button></div></div>`).join(""):`<p class="lead">Aucune demande.</p>`};
 $("#rq").oninput=e=>{RQ.q=e.target.value.toLowerCase();paint()};$("#rf").onchange=e=>{RQ.s=e.target.value;paint()};paint()}
document.addEventListener("click",e=>{
 if(e.target.closest("[data-out]")){e.preventDefault();Auth.out();return render()}
 if(e.target.closest("[data-reset]")){e.preventDefault();if(confirm("Réinitialiser toutes les données de démonstration de ce navigateur ?")){Store.reset();render()}return}
 const b=e.target.closest("button");if(!b)return;const[c]=route(),row=b.closest(".ar"),id=(row||b).dataset.id,a=b.dataset.act;
 if(b.dataset.new!==undefined)location.hash=`#/${c}/new`;
 if(a==="ed"||a==="open")location.hash=`#/${c}/${id}`;
 if(a==="up"||a==="dn"){Store.move(c,id,a==="up"?-1:1);render()}
 if(a==="tog"){const o=Store.list(c).find(x=>x.id===id),[k,on,off]=SC[c].tog;o[k]=o[k]===on?off:on;Store.upsert(c,o);render()}
 if(a==="del"&&confirm("Supprimer définitivement cet élément ?")){Store.remove(c,id);c==="requests"?location.hash="#/requests":render()}
 if(b.dataset.im){const k=b.dataset.im,i=+b.dataset.i,d=+b.dataset.d,x=IM[k];if(d===0)x.splice(i,1);else{const j=i+d;if(j>=0&&j<x.length)[x[i],x[j]]=[x[j],x[i]]}$("#im-"+k).innerHTML=imgsHtml(k)}});
document.addEventListener("change",async e=>{const k=e.target.dataset.up;if(!k)return;const n=await Promise.all([...e.target.files].map(rz));IM[k]=e.target.multiple?[...IM[k],...n]:n.slice(0,1);$("#im-"+k).innerHTML=imgsHtml(k);e.target.value=""});
addEventListener("hashchange",render);render();
