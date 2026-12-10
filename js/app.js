
/* ================= RÉGLAGES À MODIFIER ================= */
const CONFIG = {
  brand: "Dashmade",
  price: "6,99 €",                       // prix affiché
  priceNote: "Tous les univers, change quand tu veux", // ligne sous le prix (mettre "" pour la masquer)
  supportEmail: "",                      // e-mail d'assistance affiché dans le menu
  xmasMonth: 11, xmasDay: 25,            // (ancien réglage, remplacé par categories[].date)
  data: window.DM_REMOTE || window.DM_DATA || null,   // en ligne (Supabase) ou js/site-data.js
  rating: null,                          // ex. { score: "4,8", count: "120", label: "sur l'App Store" } : vraies données uniquement
  reviews: [],                           // vrais avis : { text: "…", name: "Prénom N.", src: "Trustpilot" }. Vide = slide masquée
  categories: [                          // catégories de réalisations (modifiables aussi depuis ?admin). date = [mois 0-11, jour]
    { id: 'tech', name: 'Moderne et technologique', short: 'Tech', icon: '⚡', acc: '#b8f02a', pal: 'nuit', date: null, desc: 'Interfaces nettes, couleurs électriques' },
    { id: 'luxe', name: 'Luxe et élégance', short: 'Luxe', icon: '💎', acc: '#ffc94d', pal: 'mono', date: null, desc: 'Noir profond, or et finitions raffinées' },
    { id: 'sport', name: 'Sport automobile', short: 'Sport auto', icon: '🏁', acc: '#ff4d5e', pal: 'mono', date: null, desc: 'Rouge vif, vitesse et compétition' },
    { id: 'minimal', name: 'Minimaliste', short: 'Minimal', icon: '◻️', acc: '#8cc8ff', pal: 'glace', date: null, desc: 'Épuré, clair, l’essentiel' },
    { id: 'festif', name: 'Saisonnier et festif', short: 'Festif', icon: '🎄', acc: '#b8f02a', pal: 'nuit', date: [11, 25], xmas: true, desc: 'Noël, Halloween et toutes les fêtes' },
    { id: 'creatif', name: 'Créatif et original', short: 'Créatif', icon: '🎨', acc: '#ff7ad9', pal: 'pop', date: null, desc: 'Couleurs audacieuses, idées inattendues' }
  ]
};
/* ======================================================== */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const stage = $('#stage');
const okImg = u => /^(data:image\/(jpeg|png|webp|gif);base64,|https:\/\/|assets\/)/i.test(String(u || '')) ? String(u).replace(/["\\\n\r]/g, '') : '';
const esc = x => String(x).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const ADMIN = (() => { try { if (/[?&]noadmin/.test(location.search)) localStorage.removeItem('dm_admin'); if (/[?&]admin/.test(location.search)) localStorage.setItem('dm_admin', '1'); return localStorage.getItem('dm_admin') === '1'; } catch (e) { return /[?&]admin/.test(location.search); } })();
const store = { g() { try { return JSON.parse(localStorage.getItem('dm_data')); } catch (e) { return null; } }, s(v) { try { localStorage.setItem('dm_data', JSON.stringify(v)); return true; } catch (e) { return false; } }, c() { try { localStorage.removeItem('dm_data'); } catch (e) {} } };
const DEF = () => ({ cats: CONFIG.categories.map(c => ({ ...c, items: [] })), reviews: (CONFIG.reviews || []).slice(), rating: CONFIG.rating || null, bg: {}, wph: {}, v: 2, set: {} });
const BASE = (CONFIG.data && CONFIG.data.ver) || 0;
/* migration : anciennes catégories (Noël, Halloween, Premium…) → nouveaux univers, images conservées */
const MIG = d => { if (!d || !Array.isArray(d.cats) || d.v === 2) return d; const m = { noel: 'festif', halloween: 'festif', premium: 'luxe' }, out = DEF().cats; d.cats.forEach(c => { const t = out.find(o => o.id === (m[c.id] || c.id)); if (t) t.items = (t.items || []).concat(c.items || []); else out.push(c); }); return { ...d, cats: out, v: 2 }; };
const DATA = (() => { const l = DMCloud.on ? null : store.g(), v = MIG(l && (l.base || 0) === BASE ? l : CONFIG.data); return v && Array.isArray(v.cats) && v.cats.length ? { ...DEF(), ...v } : DEF(); })();
DATA.bg = DATA.bg || {};
DATA.wph = DATA.wph || {};
Object.assign(CONFIG, DATA.set || {}); CONFIG.rating = DATA.rating;
const REV = DATA.reviews.filter(r => !r.off);
if (!REV.length) $('.s3b').remove();
if (!window.DMShop) { $('.s5').remove(); $$('[data-shop]').forEach(b => b.remove()); }
const steps = $$('.step');
let cur = 0, bgCur = null;
const IDX = k => steps.findIndex(s => s.dataset.k === k);
const grad = (a, b) => `linear-gradient(135deg,${a},${b})`;
const PAL = {
  nuit: { n: 'Nuit givrée', w: [grad('#0f2a5a', '#1d4b8f'), grad('#123a63', '#2a6aa8'), grad('#ffe9e4', '#f6c9c9'), 'linear-gradient(135deg,#9fe7ec,#bfe3ff 55%,#7fb6f0)'], t: ['ice', 'night', 'cream'], d: ['#2f8a2b', '#115226'], deep: '#0f4a22', hue: '0deg', sat: 1 },
  braise: { n: 'Braise', w: [grad('#2a0f3d', '#6a1f5c'), grad('#3b1208', '#a8421a'), grad('#ffe7c4', '#ffb36b'), grad('#3b1208', '#a8421a')], t: ['ember', 'night', 'cream'], d: ['#7a3a12', '#2a1208'], deep: '#6a1f0f', hue: '65deg', sat: 1.1 },
  mono: { n: 'Mono', w: [grad('#14161d', '#3a3f4c'), grad('#1c2030', '#4a5068'), grad('#eceff5', '#c4cad8'), grad('#14161d', '#3a3f4c')], t: ['mono', 'night', 'ivory'], d: ['#3a3f4c', '#0d0f14'], deep: '#14161d', hue: '0deg', sat: .2 },
  pop: { n: 'Pop', w: [grad('#3a0f5c', '#c2349a'), grad('#ff9a3c', '#ff4d8d'), grad('#fff1fb', '#ffd0f0'), grad('#3a0f5c', '#c2349a')], t: ['night', 'ember', 'cream'], d: ['#7a1f7a', '#2a0a3a'], deep: '#5a1466', hue: '-60deg', sat: 1.15 },
  glace: { n: 'Glace', w: [grad('#9fe7ec', '#7fb6f0'), grad('#bfe3ff', '#5f95e6'), grad('#e8f6ff', '#b9d9f5'), grad('#9fe7ec', '#7fb6f0')], t: ['ice', 'night', 'cream'], d: ['#2a5fd0', '#0e2f78'], deep: '#0e2f78', hue: '-15deg', sat: .95 }
};
let CATS = DATA.cats;
const ACT = () => CATS.filter(c => !c.off);
let CAT = ACT()[0] || CATS[0];
window.DMUniverses = () => ACT().map(c => ({ id: String(c.id), name: String(c.name || c.id), icon: String(c.icon || '') }));   // lu par js/order.js (choix de personnalisation)

/* ---------- icônes ---------- */
const ICONS = {
  tree:'<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="59" rx="17" ry="3" fill="#000" opacity=".22"/><rect x="28" y="49" width="8" height="9" rx="2" fill="#8b5a2b"/><g fill="url(#eG)" stroke="#146a28" stroke-width="2" stroke-linejoin="round"><path d="M32 22 53 50H11z"/><path d="M32 12 49 36H15z"/><path d="M32 3 45 22H19z"/></g><path d="M31 7 24 19M30 17 21 31M30 30 18 45" stroke="#fff" stroke-opacity=".38" stroke-width="2.6" stroke-linecap="round"/></svg>',
  car:'<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="55" rx="26" ry="3" fill="#000" opacity=".22"/><path d="M6 42c0-5 2-8 7-9l7-12c1.5-2.4 3.5-3 6-3h12c3 0 5 .8 6.6 3.200L52 33c5 .8 7 3.6 7 9v4a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" fill="url(#eR)" stroke="#8f0d22" stroke-width="1.6"/><path d="M22 23h9v10H17zM34 23h8c1.2 0 2 .4 2.7 1.400L49 33H34z" fill="#bfe6ff" stroke="#8f0d22" stroke-width="1.4"/><path d="M12 38c8-3 28-3 40 0" stroke="#fff" stroke-opacity=".35" stroke-width="2.6" stroke-linecap="round" fill="none"/><circle cx="18" cy="47" r="6.5" fill="#1d2130"/><circle cx="46" cy="47" r="6.5" fill="#1d2130"/><circle cx="18" cy="47" r="2.8" fill="url(#eS)"/><circle cx="46" cy="47" r="2.8" fill="url(#eS)"/><rect x="54" y="38" width="4" height="3.5" rx="1.5" fill="url(#eY)"/></svg>',
  clock:'<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="59" rx="18" ry="3" fill="#000" opacity=".22"/><rect x="27" y="3" width="10" height="7" rx="2.5" fill="url(#eS)" stroke="#6f7a90" stroke-width="1.4"/><rect x="29.5" y="9" width="5" height="6" fill="#8e9ab0"/><circle cx="32" cy="36" r="22" fill="url(#eY)" stroke="#c9780c" stroke-width="1.8"/><circle cx="32" cy="36" r="17" fill="#fff8e6" stroke="#e0a02a" stroke-width="1.4"/><path d="M32 36V24M32 36l8 5" stroke="#2a2f45" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="36" r="2.4" fill="#e8283a"/><path d="M32 21v2M32 49v2M17 36h2M45 36h2" stroke="#8e6a1c" stroke-width="2" stroke-linecap="round"/><path d="M16 26c3-7 10-10 17-9" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round" fill="none"/></svg>',
  gift:'<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="58" rx="22" ry="3" fill="#000" opacity=".22"/><rect x="9" y="28" width="46" height="29" rx="4" fill="url(#eR)" stroke="#8f0d22" stroke-width="1.6"/><rect x="6" y="19" width="52" height="12" rx="4" fill="url(#eR)" stroke="#8f0d22" stroke-width="1.6"/><rect x="27" y="19" width="10" height="38" fill="url(#eY)"/><path d="M32 19C22 3 8 9 17 18c3 3 10 2 15 1zM32 19C42 3 56 9 47 18c-3 3-10 2-15 1z" fill="url(#eY)" stroke="#c9780c" stroke-width="1.6" stroke-linejoin="round"/><path d="M13 34v18M13 24h14" stroke="#fff" stroke-opacity=".4" stroke-width="2.6" stroke-linecap="round"/></svg>',
  swap:'<svg viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="32" cy="60" rx="20" ry="3" fill="#000" opacity=".22"/><g stroke="#1647b8" stroke-width="10"><path d="M12 30a20 20 0 0 1 34-12M52 34a20 20 0 0 1-34 12M49 6v16H33M15 58V42h16"/></g><g stroke="url(#eB)" stroke-width="7"><path d="M12 30a20 20 0 0 1 34-12M52 34a20 20 0 0 1-34 12M49 6v16H33M15 58V42h16"/></g></svg>',
  phone:'<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="59" rx="16" ry="3" fill="#000" opacity=".22"/><g transform="rotate(10 32 32)"><rect x="18" y="4" width="28" height="52" rx="7" fill="url(#eL)" stroke="#4f8a07" stroke-width="1.6"/><rect x="21.5" y="9" width="21" height="40" rx="3.5" fill="#12206b"/><path d="M23 11h13L24 30z" fill="#fff" opacity=".18"/><rect x="27" y="6" width="10" height="2" rx="1" fill="#4f8a07" opacity=".6"/></g></svg>'
};
$$('[data-icon]').forEach(el => { el.innerHTML = ICONS[el.dataset.icon] || ''; el.style.display = 'contents'; });

/* ---------- dates ---------- */
function daysToXmas() {
  const n = new Date(), y = n.getFullYear();
  const t0 = new Date(y, n.getMonth(), n.getDate());
  let d = Math.round((new Date(y, CONFIG.xmasMonth, CONFIG.xmasDay) - t0) / 864e5);
  if (d < 0) d = Math.round((new Date(y + 1, CONFIG.xmasMonth, CONFIG.xmasDay) - t0) / 864e5);
  return d;
}

/* ---------- widgets ---------- */
/* Photos dans les widgets (réglées depuis Admin › Widgets) : DATA.wph = { 'all:clock': { u: url, m: 'bg' | 'full' }, 'festif:weather': … }
   « all » = tous les univers ; la photo d'un univers a priorité sur celle de « all ».
   m = 'bg' : photo en fond (l'heure, la météo… restent affichées) ; 'full' : photo seule. */
const WPH_TYPES = [
  { k: 'clock', n: 'Horloge' }, { k: 'weather', n: 'Météo' }, { k: 'cal', n: 'Calendrier' },
  { k: 'count', n: 'Compte à rebours' }, { k: 'scene', n: 'Photo / scène (bonhomme de neige)' }
];
let PH_SCOPE = null;   // aperçu de l'admin : 'all' ou l'id d'un univers
const wphGet = type => { const w = DATA.wph || {}, c = PH_SCOPE || CAT.id; return (c !== 'all' && w[c + ':' + type]) || w['all:' + type] || null; };
function ph(type, html) {
  const e = wphGet(type), u = e ? okImg(e.u) : '';
  return html.replace(/^<div class="wd ([^"]*)">/, (m, c) => `<div class="wd ${c}${u ? ' has-ph' + (e.m === 'full' || type === 'scene' ? ' ph-full' : '') : ''}" data-w="${type}">${u ? `<img class="wph" src="${esc(u)}" alt="" decoding="async" draggable="false">` : ''}`);
}
function wreath(r, w) {
  let s = `<circle cx="50" cy="50" r="${r}" fill="none" stroke="#14602f" stroke-width="${w}"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="#2fa05a" stroke-width="${w * .66}" stroke-dasharray="4.6 2" stroke-linecap="round"/>`;
  for (let i = 0; i < 12; i++) { const a = (i * 30 + 15) * Math.PI / 180; s += `<circle cx="${50 + r * Math.sin(a)}" cy="${50 - r * Math.cos(a)}" r="${w * .26}" fill="#e0242f"/>`; }
  for (let i = 0; i < 28; i++) { const a = (i * 360 / 28) * Math.PI / 180; s += `<circle cx="${50 + r * Math.sin(a)}" cy="${50 - r * Math.cos(a)}" r=".9" fill="#ffe08a"/>`; }
  return s;
}
function wClock(t) {
  let ticks = '';
  for (let i = 0; i < 60; i++) { const big = i % 5 === 0; ticks += `<line x1="50" y1="${big ? 15 : 16.5}" x2="50" y2="${big ? 22 : 19}" stroke="#fff" stroke-width="${big ? 2 : .9}" stroke-linecap="round" opacity="${big ? 1 : .7}" transform="rotate(${i * 6} 50 50)"/>`; }
  return ph('clock', `<div class="wd wd-clock t-${t}"><svg class="dial" viewBox="0 0 100 100" aria-hidden="true">${ring(45, 8)}<circle cx="50" cy="50" r="37" fill="rgba(0,0,0,.22)"/>${ticks}
    <line class="hh" x1="50" y1="50" x2="50" y2="31" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><line class="mh" x1="50" y1="50" x2="50" y2="21" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><line class="sh" x1="50" y1="58" x2="50" y2="18" stroke="#ffc94d" stroke-width="1.2" stroke-linecap="round"/><circle cx="50" cy="50" r="3.2" fill="#ffc94d"/></svg><div class="digi" data-digi>10:09</div></div>`);
}
function wCalendar(t) {
  const d = new Date(), y = d.getFullYear(), m = d.getMonth();
  const off = (new Date(y, m, 1).getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate();
  let g = ['L','M','M','J','V','S','D'].map(x => `<b>${x}</b>`).join('') + '<span></span>'.repeat(off);
  for (let i = 1; i <= nd; i++) {
    const cls = i === d.getDate() ? ' class="today"' : (CAT.date && m === CAT.date[0] && i === CAT.date[1] ? ' class="noel"' : '');
    g += `<span${cls}>${i}</span>`;
  }
  const title = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return ph('cal', `<div class="wd wd-cal t-${t}"><div class="cal"><h4>${title}</h4><div class="g">${g}</div></div></div>`);
}
function daysTo(m, d) { const n = new Date(), y = n.getFullYear(), t0 = new Date(y, n.getMonth(), n.getDate()); let k = Math.round((new Date(y, m, d) - t0) / 864e5); if (k < 0) k = Math.round((new Date(y + 1, m, d) - t0) / 864e5); return k; }
const ring = (r, w) => CAT.xmas ? wreath(r, w) : `<circle cx="50" cy="50" r="${r}" fill="none" stroke-width="${w * .35}" style="stroke:var(--lime)"/>`;
function wCount(t) {
  const nm = CAT.xmas ? 'Noël' : CAT.name, n = daysTo(CAT.date[0], CAT.date[1]), p = Math.min(1, Math.max(.04, (24 - n) / 24)), C = 2 * Math.PI * 41;
  const lab = n === 0 ? `C'est ${nm} !` : `${n === 1 ? 'jour' : 'jours'} avant ${nm}`;
  return ph('count', `<div class="wd wd-cnt t-${t}"><div class="cnt"><svg viewBox="0 0 100 100" aria-hidden="true">${ring(44, 7)}<circle cx="50" cy="50" r="41" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="2"/><circle cx="50" cy="50" r="41" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="${(C * p).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)" style="stroke:var(--lime)"/></svg>
    <div class="in"><div class="n">${n === 0 ? '' : n}</div><div class="l">${esc(lab)}</div></div></div></div>`);
}
function wWeather(t, withBat) {
  const bars = Array.from({ length: 10 }, (_, i) => `<i class="${i < 8 ? 'f' : ''}"></i>`).join('');
  return ph('weather', `<div class="wd wd-wx t-${t}"><div class="wx"><svg viewBox="0 0 100 80" aria-hidden="true"><circle cx="38" cy="34" r="28" style="fill:var(--lime)" mask="url(#mMoon)"/><g class="cloud"><circle cx="48" cy="58" r="13"/><circle cx="64" cy="52" r="17"/><circle cx="80" cy="60" r="12"/><rect x="36" y="58" width="56" height="14" rx="7"/></g><g stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M14 16v8M10 20h8M88 14v6M85 17h6"/></g></svg>
    <div class="tp">−2°</div><div class="ds">Dégagé</div>${withBat ? `<div class="bat"><span>Batterie</span><div class="bars">${bars}</div><span>78%</span></div>` : ''}</div></div>`);
}
function wScene(t) {
  const fir = '<svg viewBox="0 0 40 60" aria-hidden="true"><path d="M20 2L34 24H6z" fill="#1f7a40"/><path d="M20 14L38 40H2z" fill="#1b6a38"/><path d="M20 26L40 56H0z" fill="#165a30"/><path d="M12 22Q20 14 28 22L34 24H6zM8 38Q20 28 32 38L38 40H2zM6 54Q20 42 34 54L40 56H0z" fill="#fff"/></svg>';
  return ph('scene', `<div class="wd wd-sc t-${t}"><div class="sc"><div class="moon"></div><div class="fir a">${fir}</div><div class="fir b">${fir}</div><div class="hill"></div><div class="man"><svg viewBox="0 0 200 260" aria-hidden="true"><use href="#snowman"/></svg></div></div></div>`);
}

const WBUILD = { clock: wClock, weather: wWeather, cal: wCalendar, count: wCount, scene: wScene };

/* ---------- écran de voiture ---------- */
const SIDE = `<div class="side"><div><div class="tm" data-time>10:09</div><div class="sig">▂▄▆ 5G</div></div>
  <div class="apps">
   <svg class="app" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" fill="#e8f1e4"/><path d="M0 27l40-9v8L0 37z" fill="#9ad08c"/><path d="M20 7a7 7 0 0 1 7 7c0 5-7 12-7 12s-7-7-7-12a7 7 0 0 1 7-7z" fill="#e0452f"/><circle cx="20" cy="14" r="2.6" fill="#fff"/></svg>
   <svg class="app" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" fill="#f0426a"/><path d="M16 27V12l12-3v15" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="13.5" cy="27.5" r="3.5" fill="#fff"/><circle cx="25.5" cy="24.5" r="3.5" fill="#fff"/></svg>
   <svg class="app" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" fill="#34c759"/><path d="M12 11c1-1 3-1 4 1l1.5 3c.4 1 .1 2-.7 2.6l-1 .8c1 2.3 2.8 4.1 5.1 5.1l.8-1c.6-.8 1.6-1.1 2.6-.7l3 1.5c2 1 2 3 1 4-3 3.500-9 .6-13.500-3.800S9 14 12 11z" fill="#fff"/></svg>
  </div>
  <div class="grid"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div>`;
const screen = (items, wall) => `<div class="screen"${wall ? ` style="--wall:${wall}"` : ''}>${SIDE}<div class="wrap">${items.join('')}</div></div>`;
const CAR_SVG = `<svg class="car-svg" viewBox="0 0 400 300" aria-hidden="true">
  <rect x="12" y="4" width="376" height="190" rx="18" fill="url(#gBezel)"/><rect x="12.5" y="4.5" width="375" height="189" rx="17.5" fill="none" stroke="#9aa3b8" stroke-opacity=".55"/>
  <path d="M0 208Q200 196 400 208" fill="none" stroke="rgba(255,255,255,.38)" stroke-width="1.6" stroke-dasharray="5 4"/>
  <g transform="translate(0 20)">
    <rect x="34" y="198" width="332" height="62" rx="31" fill="#0d0f14" stroke="url(#gChrome)" stroke-width="3.2"/>
    <g stroke="#2b303b" stroke-width="3.2" stroke-linecap="round"><path d="M70 210H156M64 220H158M64 230H158M64 240H156M70 250H150"/><path d="M244 210H330M242 220H336M242 230H336M244 240H330M250 250H330"/></g>
    <rect x="172" y="202" width="56" height="52" rx="9" fill="#15171e" stroke="#2f3340"/><path d="M200 211L217 242H183Z" fill="none" stroke="#e0302c" stroke-width="4.2" stroke-linejoin="round"/><path d="M200 222v8" stroke="#e0302c" stroke-width="3" stroke-linecap="round"/>
  </g>
</svg>`;
function car(el, items, wall) { el.innerHTML = CAR_SVG + `<div class="screen" style="position:absolute;left:6%;top:4.667%;width:88%;height:56.667%;--wall:${wall}">${SIDE}<div class="wrap">${items.join('')}</div></div>`; }

let fanCur = 0, fanT = null;
const cap = n => /^(IMG|DSC|PXL|Screenshot|Capture)[\s_-]*\d*$/i.test(String(n).trim()) ? '' : `<span class="cap">${esc(n)}</span>`;
function shot(it) { return `<div class="screen shot"><img src="${esc(okImg(it.img))}" alt="${esc(it.name)}" decoding="async" onload="this.classList.add('ok')">${cap(it.name)}</div>`; }
function carShot(el, it) { el.innerHTML = CAR_SVG + `<div class="screen shot" style="position:absolute;left:6%;top:4.667%;width:88%;height:56.667%"><img src="${esc(okImg(it.img))}" alt="" decoding="async" onload="this.classList.add('ok')"></div>`; }
function fanPos() { const els = $$('#fan .bz'), N = els.length; $$('#fdots i').forEach((d, i) => d.classList.toggle('on', i === ((fanCur % N) + N) % N));
  els.forEach((e, i) => { const p = (((i - fanCur) % N) + N) % N; e.dataset.p = p === 0 ? 0 : p === 1 ? 1 : (p === N - 1 && N > 2) ? 2 : 'x'; }); }
function fanPlay() { clearInterval(fanT); }  // pas de défilement automatique : on change de style au geste vertical
function render() {
  const P = PAL[CAT.pal] || PAL.nuit, x = !!CAT.xmas, [a, b, c] = P.t, cnt = CAT.date ? wCount : wClock, S = stage.style, s1 = $('.s1');
  S.setProperty('--lime', CAT.acc); S.setProperty('--deep', P.deep); S.setProperty('--hue', P.hue); S.setProperty('--sat', P.sat);
  s1.style.setProperty('--la', P.d[0]); s1.style.setProperty('--lb', P.d[1]);
  stage.dataset.xmas = x ? 1 : 0;
  $('#t2').textContent = CAT.dash || 'Univers ' + (CAT.short || CAT.name);
  $('#s2sub').textContent = 'Découvre la collection ' + CAT.name;
  const its = CAT.items || [];
  its.length ? carShot($('#car1'), its[0]) : car($('#car1'), [x ? wScene(b) : wClock(b), wCalendar(c)], P.w[2]);
  its.length ? carShot($('#car4'), its[1] || its[0]) : car($('#car4'), [cnt(b), wWeather(a, true)], P.w[3]);
  const gen = [
    () => screen([wClock(a), wWeather(a)], P.w[0]),
    () => screen([x ? wScene(b) : wWeather(b), wCalendar(x ? 'ivory' : c)], P.w[1]),
    () => screen([wClock(x ? 'red' : b), cnt(b)], P.w[2]),
    () => screen([cnt(b), wWeather(a)], P.w[3]),
    () => screen([wCalendar(c), wClock(b)], P.w[0])
  ];
  $('#fan').innerHTML = (its.length ? its.map(it => () => shot(it)) : gen).map(f => `<div class="bz" data-p="x">${f()}</div>`).join('');
  fanCur = 0; $('#fdots').innerHTML = $$('#fan .bz').map(() => '<i></i>').join(''); fanPos();
  if (its.length) { const im = new Image(); im.onload = () => $$('#fan,#car1,#car4').forEach(e => e.style.setProperty('--ar', (im.naturalWidth / im.naturalHeight).toFixed(3))); im.src = its[0].img; } else $$('#fan,#car1,#car4').forEach(e => e.style.removeProperty('--ar'));
  $('#trio').innerHTML = `<div class="stk k1">${wWeather('ivory')}</div><div class="stk k2">${CAT.date ? wCount('ivory') : wClock('night')}</div><div class="stk k3">${wCalendar('ivory')}</div>`;
  $$('.stk .cnt .n').forEach(n => { n.style.color = '#d6212f'; n.style.textShadow = 'none'; });
  const f = $('#fan'); f.classList.remove('sw'); void f.offsetWidth; f.classList.add('sw');
  tick(); fitTitles(); applyBg();
}
function chips() {
  unis();
  const _c = $('#cats'), _l = _c.scrollLeft;
  _c.innerHTML = ACT().map(c => `<button class="chip" type="button" data-cat="${esc(c.id)}" aria-pressed="${c === CAT}"><span aria-hidden="true">${esc(c.icon || '✨')}</span>${esc(c.name)}</button>`).join('') + (ADMIN ? '<button class="chip add" type="button" data-add>＋ Univers</button>' : '');
  _c.scrollLeft = _l; const _a = $('.chip[aria-pressed=true]', _c); if (_a) _c.scrollTo({ left: _a.offsetLeft - (_c.clientWidth - _a.offsetWidth) / 2, behavior: 'smooth' });
}
$('#cats').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  if (b.dataset.add !== undefined) { openAdmin('cat'); return; }
  CAT = CATS.find(c => c.id === b.dataset.cat) || CATS[0]; chips(); render();
});
/* ---------- page « Notre vision » : cartes des univers ---------- */
function unis() {
  const g = $('#uni'); if (!g) return;
  $('#nUni').textContent = ACT().length + ' univers';
  g.innerHTML = ACT().map(c => { const im = DATA.bg['v:' + c.id]; return `<button class="uni" type="button" data-u="${esc(c.id)}" style="--a:${esc(c.acc)}">${im ? `<img class="ui" src="${esc(okImg(im))}" alt="">` : ''}<b aria-hidden="true">${esc(c.icon || '✨')}</b><span>${esc(c.name)}</span>${c.desc ? `<small>${esc(c.desc)}</small>` : ''}</button>`; }).join('');
}
$('#uni').addEventListener('click', e => { const b = e.target.closest('.uni'); if (!b) return; CAT = CATS.find(c => c.id === b.dataset.u) || CATS[0]; chips(); render(); go(IDX('styles')); });

/* ---------- arrière-plans : page › univers › site entier › décor d'origine ---------- */
function applyBg() {
  const k = steps[cur] && steps[cur].dataset.k, u = k === 'acces' ? '' : (k && DATA.bg['s:' + k]) || DATA.bg['c:' + CAT.id] || DATA.bg.all || '', el = $('.bgi');
  if (u === bgCur) return; bgCur = u; el.style.opacity = 0;
  setTimeout(() => { if (u !== bgCur) return; el.style.backgroundImage = u ? `url("${okImg(u)}")` : 'none'; el.style.opacity = u ? 1 : 0; }, 230);
}
render(); chips();

$('#price').textContent = CONFIG.price;
if (CONFIG.priceNote) $('#priceNote').textContent = CONFIG.priceNote; else $('#priceNote').hidden = true;

/* ---------- titres : ajustement à la largeur (la police varie selon l'appareil) ---------- */
function fitTitles() {
  $$('.t span').forEach(s => {
    s.style.fontSize = '';
    const avail = s.closest('.head').clientWidth - 4;
    const fs = parseFloat(getComputedStyle(s).fontSize);
    const need = s.offsetWidth + fs * .22;
    if (need > avail) s.style.fontSize = (fs * avail / need) + 'px';
  });
}
fitTitles();
window.addEventListener('resize', fitTitles);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTitles);

/* ---------- horloge en direct ---------- */
function tick() {
  if (document.hidden) return;
  const n = new Date(), s = n.getSeconds() + n.getMilliseconds() / 1000, m = n.getMinutes() + s / 60, h = (n.getHours() % 12) + m / 60;
  const hh = String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0');
  $$('.wd-clock').forEach(c => {
    $('.hh', c).setAttribute('transform', `rotate(${h * 30} 50 50)`);
    $('.mh', c).setAttribute('transform', `rotate(${m * 6} 50 50)`);
    $('.sh', c).setAttribute('transform', `rotate(${Math.floor(s) * 6} 50 50)`);
    $('[data-digi]', c).textContent = hh;
  });
  $$('[data-time]').forEach(e => e.textContent = hh);
}
tick(); setInterval(tick, 1000);

/* ---------- espace admin ---------- */
const adm = $('#adm'), admBody = $('#admBody');
let admTab = 'rea', admCat = 0, admSlot = 0, admEdit = null, admRev = null, needReload = false, admWs = 0, admWt = 0;
const gc = u => { if (DMCloud.on && u && !JSON.stringify(DATA).includes(u)) DMCloud.remove(u).catch(() => {}); };
const setSt = (t, bad) => { const e = $('#admSt'); if (e) { e.textContent = t; e.dataset.bad = bad ? 1 : 0; } };
let saveT = null, saveBusy = false, saveAgain = false;
async function cloudRun() {
  if (saveBusy) { saveAgain = true; return; }
  saveBusy = true;
  try { await DMCloud.save(DATA); setSt('Enregistré en ligne ✓'); } catch (e) { setSt('Erreur : ' + e.message + ' (modification NON enregistrée)', true); alert('Enregistrement impossible : ' + e.message); }
  saveBusy = false; if (saveAgain) { saveAgain = false; cloudRun(); }
}
const persist = () => {
  if (DMCloud.on) { if (!DMCloud.canWrite()) { alert('Enregistrement en ligne impossible : connecte-toi, ou recharge la page si le chargement des données a échoué.'); return false; } setSt('Enregistrement…'); clearTimeout(saveT); saveT = setTimeout(cloudRun, 300); return true; }
  DATA.base = BASE; const ok = store.s(DATA); if (!ok) alert("Stockage de l'appareil plein : supprime quelques images, puis réessaie."); return ok;
};
const refresh = () => { chips(); render(); };
function shrink(file, max = 800, sq = false) {
  return new Promise((ok, ko) => {
    if (!/^image\/(jpeg|png|webp|gif|heic|heif)$/i.test(file.type || '') || file.size > 20e6) return ko(new Error('Fichier refusé : choisis une image (20 Mo maximum).'));
    const im = new Image(), u = URL.createObjectURL(file);
    im.onload = () => {
      const s = sq ? Math.min(im.width, im.height) : 0, k = Math.min(1, max / (sq ? s : im.width)), c = document.createElement('canvas');
      const cw = sq ? Math.round(s * k) : Math.round(im.width * k), ch = sq ? cw : Math.round(im.height * k), g = c.getContext('2d');
      c.width = cw; c.height = ch;   // aucun fond ajouté : la transparence (PNG/WebP) est conservée
      if (sq) g.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, cw, ch); else g.drawImage(im, 0, 0, cw, ch);
      URL.revokeObjectURL(u);
      DMCloud.encode(c, !/jpe?g/i.test(file.type), DMCloud.on ? .8 : .74).then(b => DMCloud.on ? DMCloud.upload(b) : DMCloud.dataUrl(b)).then(ok, ko);
    };
    im.onerror = () => ko(new Error('Image illisible.')); im.src = u;
  });
}
const txt = s => String(s || '').trim().split(/\n{2,}/).filter(Boolean).map(p => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('');
const DEF_TXT = {
  intro: "Luxe, sport auto, minimaliste, tech, festif ou créatif : choisis l'univers de ton CarPlay et de ton iPhone.",
  vision: "Ton CarPlay et ton iPhone passent des heures avec toi : Dashmade leur donne une personnalité.\n\nChaque univers est pensé comme un ensemble cohérent : fond, widgets, couleurs et détails. Tu choisis l'ambiance qui te ressemble, et tu en changes dès que l'envie te prend.\n\nInstallation depuis l'iPhone, en quelques minutes.",
  widgets: "À quoi ils servent : les widgets affichent d'un coup d'œil l'heure, la date, la météo ou un compte à rebours sur la page Widgets de CarPlay.\n\nApparence : chaque univers propose des widgets assortis (couleurs, fond, détails). Les rendus du site sont illustratifs.\n\nUtilisation : dans CarPlay, les widgets sont en lecture seule. Ils ne sont pas interactifs : on ne touche pas pour agir.\n\nCompatibilité : iPhone sous iOS 26 ou plus récent et voiture compatible CarPlay dont l'écran affiche les widgets. Le nombre de widgets visibles dépend de la taille de l'écran.\n\nInstallation : depuis l'iPhone, en quelques minutes, sans toucher à la voiture (voir « Comment ça marche »).",
  how: "1. Choisis ton style dans la collection.\n\n2. Ouvre l'application sur ton iPhone et applique le style choisi.\n\n3. Ajoute les widgets à CarPlay : Réglages › Général › CarPlay › ta voiture › Widgets.\n\nIl faut un iPhone sous iOS 26 ou plus récent et une voiture compatible CarPlay.",
  faq: "Avec quelles voitures ça marche ?\nAvec les voitures compatibles CarPlay dont l'écran affiche les widgets (iOS 26 ou plus récent sur l'iPhone). Le nombre de widgets visibles dépend de la taille de l'écran.\n\nLes widgets sont-ils interactifs ?\nNon. Dans CarPlay ils s'affichent en lecture seule : heure, date, compte à rebours.\n\nÇa change le fond d'écran de CarPlay ?\nNon, Apple ne le permet pas. Les widgets s'ajoutent sur la page Widgets de CarPlay, avec leur illustration.\n\nCombien de temps pour l'installer ?\nQuelques minutes, depuis l'iPhone, sans toucher à la voiture.\n\nLe paiement est-il disponible ?\nPas encore : l'accès complet sera proposé dans une prochaine étape."
};
let admCon = 0;
const TABS = { rea: 'Réalisations', vis: 'Visuels', wid: 'Widgets', cat: 'Univers', avi: 'Avis', con: 'Contenus', reg: 'Réglages', shop: 'Gestion de la boutique' };
const TAB = {
  shop() { if (window.DMShop) DMShop.admin(admBody, { close: closeAdm }); else admBody.innerHTML = '<p class="todo">La boutique n’est pas chargée (js/shop.js introuvable).</p>'; },
  rea() {
    admCat = Math.min(admCat, CATS.length - 1);
    const c = CATS[admCat]; c.items = c.items || []; const L = c.items;
    admBody.innerHTML = `<label>Catégorie<select id="aC">${CATS.map((k, i) => `<option value="${i}"${i === admCat ? ' selected' : ''}>${esc(k.icon || '')} ${esc(k.name)}</option>`).join('')}</select></label>
      <ul class="cl">${L.map((it, i) => `<li><span class="th"><img src="${esc(it.img)}" alt=""><b>${esc(it.name)}</b></span><span class="ab"><button type="button" data-r="${i}" aria-label="Remplacer ${esc(it.name)}">⟳</button><button type="button" data-d="${i}" aria-label="Supprimer ${esc(it.name)}">✕</button></span></li>`).join('') || '<li>Aucune réalisation : le carrousel montre des styles générés.</li>'}</ul>
      <label>Nom<input id="aN" maxlength="40" placeholder="Ex. Dashboard aurore"></label>
      ${CATS.length > 1 ? `<p class="mini">Afficher aussi dans :</p><div class="chk" id="aX">${CATS.map((k, i) => i === admCat ? '' : `<label><input type="checkbox" value="${i}">${esc(k.icon || '')} ${esc(k.short || k.name)}</label>`).join('')}</div>` : ''}
      <label>Images de tes dashboards<input id="aF" type="file" accept="image/*" multiple></label>
      <div class="row"><button type="button" id="aAdd">Ajouter</button></div><input id="aR" type="file" accept="image/*" hidden>`;
    $('#aC').onchange = e => { admCat = +e.target.value; TAB.rea(); };
    $$('[data-d]', admBody).forEach(b => b.onclick = () => { if (!confirm('Supprimer cette réalisation ?')) return; const g = L.splice(+b.dataset.d, 1)[0]; persist(); gc(g && g.img); CAT = c; refresh(); TAB.rea(); });
    $$('[data-r]', admBody).forEach(b => b.onclick = () => { const f = $('#aR'); f.value = ''; f.onchange = async () => { if (!f.files[0]) return; try { const old = L[+b.dataset.r].img; L[+b.dataset.r].img = await shrink(f.files[0]); persist(); gc(old); CAT = c; refresh(); TAB.rea(); } catch (e) { alert(e && e.message || 'Image illisible.'); } }; f.click(); });
    $('#aAdd').onclick = async () => {
      const fs = [...$('#aF').files]; if (!fs.length) { $('#aF').focus(); return; }
      const nm = $('#aN').value.trim();
      for (const f of fs) { try { const id = 'r' + Date.now() + L.length, name = (fs.length === 1 && nm) || f.name.replace(/\.[^.]+$/, ''), img = await shrink(f); L.push({ id, name, img }); $$('#aX input:checked', admBody).forEach(x => { const T = CATS[+x.value]; T.items = T.items || []; T.items.push({ id: id + 'x' + x.value, name, img }); }); } catch (e) { alert(e && e.message || 'Image illisible.'); } }
      persist(); CAT = c; refresh(); TAB.rea();
    };
  },
  vis() {
    const S = [{ k: 'hero', n: 'Décor de l’accueil (écran CarPlay en grand)' }, { k: 'all', n: 'Fond du site (toutes les pages)' }, ...steps.map(x => ({ k: 's:' + x.dataset.k, n: 'Fond de la page « ' + x.getAttribute('aria-label') + ' »' })), ...CATS.map(c => ({ k: 'c:' + c.id, n: 'Fond de l’univers ' + c.name })), ...CATS.map(c => ({ k: 'v:' + c.id, n: 'Vignette de l’univers ' + c.name }))];
    admSlot = Math.min(admSlot, S.length - 1); const sl = S[admSlot], img = DATA.bg[sl.k];
    admBody.innerHTML = `<label>Emplacement<select id="bS">${S.map((x, i) => `<option value="${i}"${i === admSlot ? ' selected' : ''}>${esc(x.n)}${DATA.bg[x.k] ? ' ✓' : ''}</option>`).join('')}</select></label>
      <div class="pv">${img ? `<img src="${esc(img)}" alt="Aperçu">` : '<span>Visuel d’origine du site</span>'}</div>
      <label>Image depuis ton iPhone ou ton ordinateur<input id="bF" type="file" accept="image/*"></label>
      <div class="row"><button type="button" id="bAdd">${img ? 'Remplacer' : 'Ajouter'}</button><button type="button" class="g" id="bDel"${img ? '' : ' disabled'}>Supprimer</button><button type="button" class="g" id="bSee">Voir sur le site</button></div>
      <p class="mini">Priorité : fond de la page, puis fond de l’univers, puis fond du site. Sans image, le décor d’origine reste affiché. Le décor de l’accueil remplace l’image d’origine avec l’écran CarPlay (format carré conseillé). Les vignettes illustrent les cartes de la page « Notre vision ». Stockage utilisé : ${Math.round(JSON.stringify(DATA).length / 1024)} Ko sur environ 5 000 Ko.</p>`;
    $('#bS').onchange = e => { admSlot = +e.target.value; TAB.vis(); };
    const put = v => { const prev = DATA.bg[sl.k]; if (v) DATA.bg[sl.k] = v; else delete DATA.bg[sl.k]; if (!persist()) { if (prev) DATA.bg[sl.k] = prev; else delete DATA.bg[sl.k]; } gc(prev); bgCur = null; refresh(); TAB.vis(); };
    $('#bAdd').onclick = async () => { const f = $('#bF').files[0]; if (!f) { $('#bF').focus(); return; } try { put(await shrink(f, 1100)); } catch (e) { alert(e && e.message || 'Image illisible.'); } };
    $('#bDel').onclick = () => { if (confirm('Supprimer cette image ?')) put(null); };
    $('#bSee').onclick = () => { const [t, id] = sl.k.split(':'); if (t === 'c' || t === 'v') { CAT = CATS.find(c => c.id === id) || CAT; chips(); render(); } closeAdm(); go(t === 's' ? Math.max(0, IDX(id)) : t === 'v' ? IDX('vision') : t === 'c' ? IDX('styles') : 0); };
  },
  wid() {
    const W = DATA.wph, sc = [{ k: 'all', n: 'Tous les univers' }, ...CATS.map(c => ({ k: c.id, n: ((c.icon || '') + ' ' + c.name).trim() }))];
    admWs = Math.min(admWs, sc.length - 1); admWt = Math.min(admWt, WPH_TYPES.length - 1);
    const S = sc[admWs], T = WPH_TYPES[admWt], key = S.k + ':' + T.k, cur = W[key] && okImg(W[key].u) ? W[key] : null;
    const all = Object.keys(W).filter(k => W[k] && okImg(W[k].u));
    const where = cur ? 'Photo définie pour « ' + S.n + ' ».' : (S.k !== 'all' && W['all:' + T.k] ? 'Cet univers reprend la photo commune à tous les univers. Ajoute une photo ici pour la remplacer.' : 'Aucune photo : le widget d’origine est affiché.');
    const only = T.k === 'scene' ? 'Ce widget ne s’affiche que dans les univers festifs. ' : T.k === 'count' ? 'Ce widget ne s’affiche que dans les univers qui ont une date clé (compte à rebours). ' : '';
    const prev = () => {   // aperçu : le vrai widget, avec la photo de cet emplacement
      const kc = CAT, ks = PH_SCOPE; PH_SCOPE = S.k;
      if (S.k !== 'all') CAT = CATS.find(c => c.id === S.k) || CAT;
      if (T.k === 'count' && !CAT.date) CAT = { ...CAT, date: [11, 25] };
      try { return WBUILD[T.k]((PAL[CAT.pal] || PAL.nuit).t[0]); } finally { CAT = kc; PH_SCOPE = ks; }
    };
    admBody.innerHTML = `<label>Univers<select id="wS">${sc.map((x, i) => `<option value="${i}"${i === admWs ? ' selected' : ''}>${esc(x.n)}${all.some(k => k.startsWith(x.k + ':')) ? ' ✓' : ''}</option>`).join('')}</select></label>
      <label>Widget<select id="wT">${WPH_TYPES.map((x, i) => `<option value="${i}"${i === admWt ? ' selected' : ''}>${esc(x.n)}${W[S.k + ':' + x.k] ? ' ✓' : ''}</option>`).join('')}</select></label>
      <div class="pv wpv">${prev()}</div>
      <p class="mini">${esc(only + where)}</p>
      ${T.k === 'scene' ? '' : `<label>Affichage<select id="wM"><option value="bg"${cur && cur.m === 'full' ? '' : ' selected'}>Photo en fond (l’heure, la météo… restent visibles)</option><option value="full"${cur && cur.m === 'full' ? ' selected' : ''}>Photo seule (le widget devient une photo)</option></select></label>`}
      <div class="row"><button type="button" id="wAdd">${cur ? 'Remplacer la photo' : 'Choisir une photo'}</button><button type="button" class="g" id="wDel"${cur ? '' : ' disabled'}>Supprimer</button><button type="button" class="g" id="wSee">Voir sur le site</button></div>
      <input id="wF" type="file" accept="image/*" hidden>
      <p class="mini">La photo est recadrée au carré (centre de l’image) et réduite automatiquement. Les widgets de la page « Un seul écran » et des aperçus de style l’affichent. ${DMCloud.on ? '' : 'Stockage utilisé : ' + Math.round(JSON.stringify(DATA).length / 1024) + ' Ko sur environ 5 000 Ko.'}</p>
      <p class="mini"><b>Photos déjà placées</b></p>
      <ul class="cl">${all.map(k => { const [sk, tk] = k.split(':'), sn = (sc.find(x => x.k === sk) || { n: sk }).n, tn = (WPH_TYPES.find(x => x.k === tk) || { n: tk }).n; return `<li><span class="th"><img class="sq" src="${esc(okImg(W[k].u))}" alt=""><b>${esc(sn)} › ${esc(tn)}</b></span><span class="ab"><button type="button" data-j="${esc(k)}" aria-label="Modifier ${esc(tn)}">✎</button><button type="button" data-x="${esc(k)}" aria-label="Supprimer la photo ${esc(tn)}">✕</button></span></li>`; }).join('') || '<li>Aucune photo pour l’instant.</li>'}</ul>`;
    $('#wS').onchange = e => { admWs = +e.target.value; TAB.wid(); };
    $('#wT').onchange = e => { admWt = +e.target.value; TAB.wid(); };
    const put = v => {
      const before = W[key], mm = $('#wM');
      if (v) W[key] = { u: v, m: T.k === 'scene' ? 'full' : (mm ? mm.value : 'bg') }; else delete W[key];
      if (!persist()) { if (before) W[key] = before; else delete W[key]; return; }
      gc(before && before.u); refresh(); TAB.wid();
    };
    const f = $('#wF');
    $('#wAdd').onclick = () => { f.value = ''; f.click(); };
    f.onchange = async () => { if (!f.files[0]) return; try { put(await shrink(f.files[0], 640, true)); } catch (e) { alert(e && e.message || 'Image illisible.'); } };
    $('#wDel').onclick = () => { if (cur && confirm('Supprimer cette photo ?')) put(null); };
    const mm = $('#wM'); if (mm) mm.onchange = () => { if (!cur) return; const old = cur.m; cur.m = mm.value; if (!persist()) cur.m = old; refresh(); TAB.wid(); };
    $('#wSee').onclick = () => { if (S.k !== 'all') { CAT = CATS.find(c => c.id === S.k) || CAT; chips(); render(); } closeAdm(); go(IDX('widgets')); };
    $$('[data-j]', admBody).forEach(b => b.onclick = () => { const [sk, tk] = b.dataset.j.split(':'); admWs = Math.max(0, sc.findIndex(x => x.k === sk)); admWt = Math.max(0, WPH_TYPES.findIndex(x => x.k === tk)); TAB.wid(); });
    $$('[data-x]', admBody).forEach(b => b.onclick = () => { if (!confirm('Supprimer cette photo ?')) return; const k = b.dataset.x, old = W[k]; delete W[k]; if (!persist()) { W[k] = old; return; } gc(old && old.u); refresh(); TAB.wid(); });
  },
  cat() {
    const E = admEdit != null ? CATS[admEdit] : null, dv = E && E.date ? new Date().getFullYear() + '-' + String(E.date[0] + 1).padStart(2, '0') + '-' + String(E.date[1]).padStart(2, '0') : '';
    admBody.innerHTML = `<ul class="cl">${CATS.map((c, i) => `<li><span>${esc(c.icon || '✨')} ${esc(c.name)}</span><span class="ab"><button type="button" data-up="${i}" aria-label="Monter ${esc(c.name)}">↑</button><button type="button" data-dn="${i}" aria-label="Descendre ${esc(c.name)}">↓</button><button type="button" data-tg="${i}" aria-label="${c.off ? 'Activer' : 'Désactiver'} ${esc(c.name)}">${c.off ? '○' : '●'}</button><button type="button" data-e="${i}" aria-label="Modifier ${esc(c.name)}">✎</button>${CATS.length > 1 ? `<button type="button" data-d="${i}" aria-label="Supprimer ${esc(c.name)}">✕</button>` : ''}</span></li>`).join('')}</ul>
      <p class="mini">${E ? 'Modification de « ' + esc(E.name) + ' »' : 'Nouvel univers'}</p>
      <label>Nom<input id="cN" maxlength="30" placeholder="Ex. Printemps" value="${esc(E ? E.name : '')}"></label>
      <label>Nom court (boutons)<input id="cH" maxlength="14" value="${esc(E ? E.short || '' : '')}"></label>
      <label>Description (page « Notre vision »)<input id="cT" maxlength="60" value="${esc(E ? E.desc || '' : '')}"></label>
      <label>Emoji<input id="cI" maxlength="2" placeholder="🌸" value="${esc(E ? E.icon || '' : '')}"></label>
      <label>Couleur d’accent<input id="cA" type="color" value="${esc(E ? E.acc : '#b8f02a')}"></label>
      <label>Palette<select id="cP">${Object.entries(PAL).map(([k, v]) => `<option value="${k}"${E && E.pal === k ? ' selected' : ''}>${v.n}</option>`).join('')}</select></label>
      <label>Date clé pour le compte à rebours (facultatif)<input id="cD" type="date" value="${dv}"></label>
      <div class="row"><button type="button" id="cAdd">${E ? 'Enregistrer' : 'Ajouter l’univers'}</button>${E ? '<button type="button" class="g" id="cNew">Annuler</button>' : ''}</div>`;
    $$('[data-e]', admBody).forEach(b => b.onclick = () => { admEdit = +b.dataset.e; TAB.cat(); });
    const cn = $('#cNew'); if (cn) cn.onclick = () => { admEdit = null; TAB.cat(); };
    $$('[data-up],[data-dn]', admBody).forEach(b => b.onclick = () => { const up = b.dataset.up !== undefined, i = +(up ? b.dataset.up : b.dataset.dn), j = up ? i - 1 : i + 1; if (j < 0 || j >= CATS.length) return; [CATS[i], CATS[j]] = [CATS[j], CATS[i]]; persist(); refresh(); TAB.cat(); });
    $$('[data-tg]', admBody).forEach(b => b.onclick = () => { const c = CATS[+b.dataset.tg]; if (!c.off && ACT().length < 2) { alert('Garde au moins un univers actif.'); return; } c.off = !c.off; if (CAT.off) CAT = ACT()[0]; persist(); refresh(); TAB.cat(); });
    $$('[data-d]', admBody).forEach(b => b.onclick = () => { if (!confirm('Supprimer cet univers et ses réalisations ?')) return; const g = CATS.splice(+b.dataset.d, 1)[0]; delete DATA.bg['c:' + g.id]; delete DATA.bg['v:' + g.id]; Object.keys(DATA.wph).filter(k => k.startsWith(g.id + ':')).forEach(k => { const u = DATA.wph[k] && DATA.wph[k].u; delete DATA.wph[k]; gc(u); }); (g.items || []).forEach(x => gc(x.img)); if (!CATS.includes(CAT) || CAT.off) CAT = ACT()[0] || CATS[0]; admCat = 0; admEdit = null; persist(); refresh(); TAB.cat(); });
    $('#cAdd').onclick = () => {
      const n = $('#cN').value.trim(); if (!n) { $('#cN').focus(); return; }
      if (!/^#[0-9a-f]{6}$/i.test($('#cA').value)) { alert('Couleur invalide.'); return; }
      const d = $('#cD').value, o = { name: n, short: $('#cH').value.trim(), desc: $('#cT').value.trim(), icon: $('#cI').value.trim() || '✨', acc: $('#cA').value, pal: $('#cP').value, date: d ? [+d.slice(5, 7) - 1, +d.slice(8, 10)] : null };
      if (E) { Object.assign(E, o); CAT = E; } else { CATS.push({ id: 'c' + Date.now(), ...o, items: [] }); CAT = CATS[CATS.length - 1]; admCat = CATS.length - 1; }
      admEdit = null; persist(); refresh(); TAB.cat();
    };
  },
  avi() {
    const R = DATA.rating || {}, E = admRev != null ? DATA.reviews[admRev] : null;
    admBody.innerHTML = `<ul class="cl">${DATA.reviews.map((r, i) => `<li><span>${r.off ? '(masqué) ' : ''}${esc(r.text.slice(0, 60))}${r.text.length > 60 ? '…' : ''} <small>· ${esc(r.name)}</small></span><span class="ab"><button type="button" data-up="${i}" aria-label="Monter">↑</button><button type="button" data-dn="${i}" aria-label="Descendre">↓</button><button type="button" data-tg="${i}" aria-label="${r.off ? 'Activer' : 'Désactiver'} l’avis">${r.off ? '○' : '●'}</button><button type="button" data-e="${i}" aria-label="Modifier">✎</button><button type="button" data-d="${i}" aria-label="Supprimer">✕</button></span></li>`).join('') || '<li>Aucun avis : le slide reste masqué pour les visiteurs.</li>'}</ul>
      <p class="mini">${E ? 'Modification d’un avis' : 'Nouvel avis : uniquement de vrais retours clients.'}</p>
      <label>Avis du client<textarea id="vT" rows="3" maxlength="220">${esc(E ? E.text : '')}</textarea></label>
      <label>Nom affiché<input id="vN" maxlength="30" placeholder="Prénom N." value="${esc(E ? E.name : '')}"></label>
      <label>Source (facultatif)<input id="vS" maxlength="30" placeholder="Trustpilot" value="${esc(E ? E.src || '' : '')}"></label>
      <div class="row"><button type="button" id="vAdd">${E ? 'Enregistrer' : 'Ajouter l’avis'}</button>${E ? '<button type="button" class="g" id="vNo">Annuler</button>' : ''}</div>
      <p class="mini">Note globale (facultatif) : uniquement de vraies données. Laisse vide pour ne rien afficher.</p>
      <label>Note (0 à 5)<input id="rS" value="${esc(R.score || '')}" placeholder="4,8"></label>
      <label>Nombre d’avis<input id="rC" value="${esc(R.count || '')}" placeholder="120"></label>
      <label>Plateforme<input id="rL" maxlength="40" value="${esc(R.label || '')}" placeholder="sur l’App Store"></label>
      <div class="row"><button type="button" class="g" id="rSave">Enregistrer la note</button></div>`;
    const done = () => { persist(); needReload = true; TAB.avi(); }, V = DATA.reviews;
    $$('[data-up],[data-dn]', admBody).forEach(b => b.onclick = () => { const up = b.dataset.up !== undefined, i = +(up ? b.dataset.up : b.dataset.dn), j = up ? i - 1 : i + 1; if (j < 0 || j >= V.length) return; [V[i], V[j]] = [V[j], V[i]]; admRev = null; done(); });
    $$('[data-tg]', admBody).forEach(b => b.onclick = () => { const r = V[+b.dataset.tg]; r.off = !r.off; done(); });
    $$('[data-e]', admBody).forEach(b => b.onclick = () => { admRev = +b.dataset.e; TAB.avi(); });
    $$('[data-d]', admBody).forEach(b => b.onclick = () => { if (!confirm('Supprimer cet avis ?')) return; V.splice(+b.dataset.d, 1); admRev = null; done(); });
    const vn = $('#vNo'); if (vn) vn.onclick = () => { admRev = null; TAB.avi(); };
    $('#vAdd').onclick = () => { const t = $('#vT').value.trim(), n = $('#vN').value.trim(); if (!t || !n) { (t ? $('#vN') : $('#vT')).focus(); return; } const o = { text: t, name: n, src: $('#vS').value.trim() }; if (E) Object.assign(E, o); else V.push(o); admRev = null; done(); };
    $('#rSave').onclick = () => { const v = $('#rS').value.trim(), c = $('#rC').value.trim(); if (v && (!/^[0-5]([.,]\d)?$/.test(v) || !/^\d+$/.test(c))) { alert('Note de 0 à 5 (ex. 4,8) et nombre d’avis entier requis.'); return; } DATA.rating = v ? { score: v, count: c, label: $('#rL').value.trim() } : null; persist(); needReload = true; $('#rSave').textContent = 'Enregistré ✓'; };
  },
  con() {
    const F = CONTENT_FIELDS; admCon = Math.min(admCon, F.length - 1); const f = F[admCon], cur = (DATA.content || {})[f.k];
    admBody.innerHTML = `<label>Texte à modifier<select id="kS">${F.map((x, i) => `<option value="${i}"${i === admCon ? ' selected' : ''}>${esc(x.n)}${(DATA.content || {})[x.k] ? ' ✓' : ''}</option>`).join('')}</select></label>
      <label>Contenu<textarea id="kT" rows="10" maxlength="6000">${esc(cur != null ? cur : (f.d || ''))}</textarea></label>
      <p class="mini">${esc(f.h)} Sépare les paragraphes par une ligne vide.</p>
      <div class="row"><button type="button" id="kSave">Enregistrer</button><button type="button" class="g" id="kRst">Revenir au texte d’origine</button><button type="button" class="g" id="kSee">Aperçu</button></div>`;
    $('#kS').onchange = e => { admCon = +e.target.value; TAB.con(); };
    $('#kSave').onclick = () => { DATA.content = DATA.content || {}; const v = $('#kT').value.trim(); if (v) DATA.content[f.k] = v; else delete DATA.content[f.k]; persist(); applyContent(); $('#kSave').textContent = 'Enregistré ✓'; };
    $('#kRst').onclick = () => { if (!confirm('Revenir au texte d’origine ?')) return; if (DATA.content) delete DATA.content[f.k]; persist(); applyContent(); TAB.con(); };
    $('#kSee').onclick = () => { const v = $('#kT').value.trim(); if (f.sheet) { closeAdm(); openSheet(...SHEETS[f.sheet](v || null)); } else alert('Cet aperçu est visible directement sur la page concernée après enregistrement.'); };
  },
  reg() {
    admBody.innerHTML = `<label>Prix indicatif affiché<input id="sP" maxlength="12" value="${esc(CONFIG.price)}"></label>
      <label>Ligne sous le prix<input id="sN" maxlength="80" value="${esc(CONFIG.priceNote || '')}"></label>
      <label>E-mail de contact<input id="sE" type="email" maxlength="80" value="${esc(CONFIG.supportEmail || '')}"></label>
      <div class="row"><button type="button" id="sSave">Enregistrer</button>${DMCloud.on ? '' : '<button type="button" class="g" id="sRst">Effacer mes modifications</button>'}</div>
      <p class="mini">Le paiement n’est pas encore disponible : le prix reste purement indicatif.${DMCloud.on ? '' : ' « Effacer » remet le site tel qu’il est dans les fichiers publiés, sur cet appareil.'}</p>`;
    $('#sSave').onclick = () => {
      const e = $('#sE').value.trim(); if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { alert('E-mail invalide.'); return; }
      DATA.set = { price: $('#sP').value.trim() || CONFIG.price, priceNote: $('#sN').value.trim(), supportEmail: e };
      Object.assign(CONFIG, DATA.set); persist();
      $('#price').textContent = CONFIG.price; $('#priceNote').textContent = CONFIG.priceNote; $('#priceNote').hidden = !CONFIG.priceNote;
      $('#sSave').textContent = 'Enregistré ✓';
    };
    const r = $('#sRst'); if (r) r.onclick = () => { if (confirm('Effacer toutes tes modifications sur cet appareil ?')) { store.c(); location.reload(); } };
  }
};
const CONTENT_FIELDS = [
  { k: 'intro', n: 'Présentation (accueil)', h: 'Phrase sous le titre de la page d’accueil.', d: DEF_TXT.intro },
  { k: 'vision', n: 'Notre vision', h: 'Texte du panneau « Notre vision ». La liste des univers s’ajoute automatiquement.', d: DEF_TXT.vision, sheet: 'vision' },
  { k: 'widgets', n: 'Présentation des widgets', h: 'Panneau « Tout savoir sur les widgets » (usage, apparence, compatibilité, installation).', d: DEF_TXT.widgets, sheet: 'widgets' },
  { k: 'how', n: 'Comment ça marche', h: 'Une étape par paragraphe.', d: DEF_TXT.how, sheet: 'how' },
  { k: 'faq', n: 'Questions fréquentes', h: 'Format : la question sur la première ligne du paragraphe, la réponse sur les lignes suivantes.', d: DEF_TXT.faq, sheet: 'faq' },
  { k: 'cgv', n: 'Conditions d’utilisation', h: 'À rédiger par le propriétaire (identité du vendeur, droits du consommateur, remboursement…).', d: '', sheet: 'cgv' },
  { k: 'privacy', n: 'Confidentialité', h: 'À rédiger par le propriétaire (données collectées, responsable, durée, droits RGPD…).', d: '', sheet: 'privacy' },
  { k: 'contact', n: 'Contact et informations complémentaires', h: 'Téléphone, adresse, horaires, mentions… (l’e-mail se règle dans Réglages).', d: '', sheet: 'contact' }
];
function drawAdm() {
  $('#admTabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<button type="button" data-t="${k}" aria-selected="${k === admTab}">${v}</button>`).join('');
  TAB[admTab]();
  const cl = DMCloud.on;
  $('#admPub').hidden = cl; $('#admOut').hidden = !cl;
  $('#admNote').textContent = cl ? 'Les modifications sont enregistrées en ligne et visibles par tous les visiteurs.' : 'Mode local : télécharge site-data.js et remplace js/site-data.js sur ton hébergement pour que tout le monde voie tes modifications.';
  if (!cl) admBody.insertAdjacentHTML('afterbegin', '<p class="todo"><b>Mode local, non sécurisé.</b> Aucune base en ligne n’est connectée : tes modifications restent sur cet appareil et n’affectent pas le public. Pour une vraie administration protégée, connecte Supabase (voir INSTALLATION.md).</p>');
}
async function openAdmin(tab) {
  if (DMCloud.on && !DMCloud.signedIn()) { loginForm(tab); return; }
  if (tab) admTab = tab; adm.hidden = false; drawAdm(); $('#admX').focus();
}
function loginForm(tab) {
  adm.hidden = false; $('#admTabs').innerHTML = ''; $('#admPub').hidden = true; $('#admOut').hidden = true; $('#admNote').textContent = '';
  const bad = window.DM_REMOTE_STATE === 'error' ? '<p class="todo">Le chargement des données en ligne a échoué : la modification restera désactivée tant que la connexion n’est pas rétablie (recharge la page).</p>' : '';
  admBody.innerHTML = `${bad}<p class="mini">Connexion administrateur.</p><label>E-mail<input id="lE" type="email" autocomplete="username"></label><label>Mot de passe<input id="lP" type="password" autocomplete="current-password"></label><div class="row"><button type="button" id="lGo">Se connecter</button></div><p class="mini" id="lM" role="alert"></p>`;
  const go = async () => { $('#lM').textContent = 'Connexion…'; try { await DMCloud.login($('#lE').value.trim(), $('#lP').value); openAdmin(tab); } catch (e) { $('#lM').textContent = e.message; } };
  $('#lGo').onclick = go; $('#lP').onkeydown = e => { if (e.key === 'Enter') go(); }; $('#lE').focus();
}
function closeAdm() { if (adm.hidden) return; adm.hidden = true; if (needReload) location.reload(); }
$('#admTabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) { admTab = b.dataset.t; drawAdm(); } });
$('#admX').addEventListener('click', closeAdm);
function dl(name, type, text) { const b = new Blob([text], { type }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
function publish() { dl('site-data.js', 'text/javascript', '/* Dashmade : données publiées depuis l’espace admin (mode local) */\nwindow.DM_DATA=' + JSON.stringify({ ...DATA, base: undefined, ver: Date.now() }).replace(/</g, '\\u003c') + ';\n'); }
$('#admPub').addEventListener('click', publish);
$('#admExp').addEventListener('click', () => dl('dashmade-export-' + new Date().toISOString().slice(0, 10) + '.json', 'application/json', JSON.stringify({ exporte_le: new Date().toISOString(), donnees: DATA }, null, 2)));
$('#admOut').addEventListener('click', () => { DMCloud.logout(); closeAdm(); });
if (/[?&]admin/.test(location.search)) openAdmin('rea');

/* ---------- avis ---------- */
const rvEl = $('#rv');
if (rvEl) {
  rvEl.innerHTML = REV.map((r, i) => `<article class="rv-c${i ? '' : ' on'}"><p>${esc(r.text)}</p><footer><span class="av">${esc((r.name || '?')[0])}</span><span>par ${esc(r.name)}${r.src ? ' · ' + esc(r.src) : ''}</span></footer></article>`).join('');
  const R = CONFIG.rating;
  if (R) $('#rate').innerHTML = `<span class="pill"><b>${esc(R.score)}</b><i aria-hidden="true">★★★★★</i><span>${esc(R.count)} avis ${esc(R.label || '')}</span></span>`; else $('#rate').hidden = true;
}
const cards = $$('.rv-c'); let ri = 0, rt = null;
function rvSet(i) { ri = (i + cards.length) % cards.length; rvEl.style.setProperty('--i', ri); cards.forEach((c, k) => c.classList.toggle('on', k === ri)); }
function rvPlay(on) { clearInterval(rt); if (on && cards.length > 1 && !matchMedia('(prefers-reduced-motion:reduce)').matches) rt = setInterval(() => rvSet(ri + 1), 3600); }
$('#prog').innerHTML = steps.map(() => '<i></i>').join('');

/* ---------- navigation entre écrans ---------- */
function go(n, push = true) {
  n = Math.max(0, Math.min(steps.length - 1, n));
  cur = n;
  document.title = (n ? steps[n].getAttribute('aria-label') + ' — Dashmade' : 'Dashmade — Personnalise ton CarPlay et ton iPhone');
  steps.forEach((s, i) => { s.classList.toggle('on', i === n); s.classList.toggle('before', i < n); s.inert = i !== n; s.setAttribute('aria-hidden', i !== n); });
  stage.dataset.step = n; stage.dataset.k = steps[n].dataset.k; dispatchEvent(new Event('resize')); stage.style.setProperty('--s', n); $$('#prog i').forEach((p, i) => p.classList.toggle('on', i <= n)); rvPlay(steps[n].classList.contains('s3b')); fanPlay(steps[n].classList.contains('s2')); applyBg();
  if (push) { try { history.replaceState(null, '', '#etape-' + (n + 1)); } catch (e) {} }
}
function fromHash() { if (/^#boutique/.test(location.hash)) return Math.max(0, IDX('boutique')); const m = /etape-(\d)/.exec(location.hash); return m ? +m[1] - 1 : 0; }
window.addEventListener('hashchange', () => { if (!overlayOpen()) go(fromHash(), false); });
$$('[data-next]').forEach(b => b.addEventListener('click', () => go(cur + 1)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeSheet(); closeAdm(); } });
go(fromHash(), false);

/* ---------- boutique : une seule fiche produit (écran « Boutique ») ---------- */
(function () {
  const sec = $('.s5'); if (!sec) return;
  const A = DMShop._api, box = $('#pdp'), buy = $('#shopBuy'), note = $('#shopNote'), msg = $('#shopMsg'), ft = $('#pdpFeats'), sub = sec.querySelector('.sub');
  const IC = ['car', 'phone', 'clock'], hex = c => /^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '#8e98a6';
  let vid = null, ii = 0;
  const prod = () => A.S.prods.filter(p => p.visible !== false).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))[0];
  function draw() {
    const P = prod();
    if (!P) { box.innerHTML = '<p class="pdp-empty">Le produit sera disponible prochainement.</p>'; ft.innerHTML = ''; buy.hidden = true; note.textContent = msg.textContent = ''; return; }
    const vs = A.varsOf(P), V = vs.find(v => v.id === vid && v.available) || vs.find(v => v.available) || vs[0] || null;
    vid = V ? V.id : null;
    const gs = A.gallery(P, V), price = A.money(A.priceOf(P, V)), ok = A.canBuy(P, V);
    ii = Math.min(ii, gs.length - 1);
    sub.textContent = P.subtitle || sub.textContent;
    box.innerHTML = `<div class="pdp-img">${A.imgHtml(gs[ii], true)}</div>`
      + (gs.length > 1 ? `<div class="pdp-dots">${gs.map((g, i) => `<button type="button" data-i="${i}" aria-label="Visuel ${i + 1} sur ${gs.length}" aria-current="${i === ii}"></button>`).join('')}</div>` : '')
      + `<h3 class="pdp-t">${esc(P.title)}</h3>`
      + (vs.length ? `<div class="pdp-sw" role="group" aria-label="Coloris">${vs.map(v => `<button type="button" data-v="${esc(v.id)}" style="--c:${hex(v.color_hex)}" aria-label="${esc(v.name)}${v.available ? '' : ' (indisponible)'}" aria-pressed="${!!V && v.id === V.id}"${v.available ? '' : ' disabled'}></button>`).join('')}<span>${V ? esc(V.name) : ''}</span></div>` : '');
    ft.innerHTML = (P.features || []).slice(0, 3).map((f, i) => `<div class="feat"><span style="display:contents">${ICONS[IC[i]] || ''}</span><span>${esc(f)}</span></div>`).join('');
    buy.hidden = false; buy.disabled = !ok; buy.textContent = ok ? 'Ajouter à ma commande · ' + price : 'Indisponible';
    note.textContent = (P.compatibility || '').split(/\n{2,}/)[0];
  }
  box.addEventListener('click', e => {
    const s = e.target.closest('[data-v]'), d = e.target.closest('[data-i]');
    if (s) { vid = s.dataset.v; const P = prod(), gs = A.gallery(P, A.varsOf(P).find(v => v.id === vid)), j = gs.findIndex(g => g.vid === vid); if (j > -1) ii = j; draw(); const f = box.querySelector('[data-v="' + vid + '"]'); if (f) f.focus(); }
    else if (d) { ii = +d.dataset.i; draw(); const f = box.querySelector('[data-i="' + ii + '"]'); if (f) f.focus(); }
  });
  buy.addEventListener('click', () => { const P = prod(); if (P) { buy.classList.remove('added'); void buy.offsetWidth; buy.classList.add('added'); DMOrder.add(P.id, vid); } });
  window.DMProductSheet = () => {
    const P = prod(); if (!P) return ['Le produit', '<p>Le produit sera disponible prochainement.</p>'];
    const ps = x => String(x || '').split(/\n{2,}/).filter(Boolean).map(t => `<p>${esc(t)}</p>`).join(''), L = a => Array.isArray(a) ? a : [];
    return [P.title, `<div class="pdp-more">${ps(P.description)}`
      + (L(P.features).length ? `<h4>Points forts</h4><ul>${P.features.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : '')
      + (L(P.specs).length ? `<h4>Caractéristiques</h4><dl>${P.specs.map(x => `<div><dt>${esc(x.k)}</dt><dd>${esc(x.v)}</dd></div>`).join('')}</dl>` : '')
      + (P.compatibility ? `<h4>Compatibilité : vérifie avant de commander</h4>${ps(P.compatibility)}` : '')
      + (L(P.advantages).length ? `<h4>Les avantages</h4><ul>${P.advantages.map(a => `<li><b>${esc(a.t)}.</b> ${esc(a.d)}</li>`).join('')}</ul>` : '')
      + (L(P.faq).length ? `<h4>Questions fréquentes</h4>${P.faq.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}` : '')
      + `<p><a href="carplay-sans-fil.html">Voir la fiche complète</a></p></div>`];
  };
  window.DMShopRedraw = () => { draw(); DMOrder.sync(); };
  (A.S.loaded ? Promise.resolve() : A.load()).then(window.DMShopRedraw, window.DMShopRedraw);
})();

/* ---------- panneaux (menu, FAQ, textes légaux) ---------- */
window.DMGoShop = () => go(Math.max(0, IDX('boutique')));
$$('.s1 [data-shop]').forEach(b => b.addEventListener('click', () => window.DMGoShop()));
const overlay = $('#overlay'), sheetTitle = $('#sheetTitle'), sheetBody = $('#sheetBody');
let lastFocus = null;
const overlayOpen = () => !overlay.hidden || !$('#adm').hidden || !!(window.DMShop && DMShop.isOpen());
function openSheet(title, html) {
  lastFocus = document.activeElement;
  sheetTitle.textContent = title; sheetBody.innerHTML = html;
  overlay.hidden = false; $('#close').focus();
  $$('[data-go]', sheetBody).forEach(b => b.addEventListener('click', () => { closeSheet(); go(+b.dataset.go); }));
  $$('[data-open]', sheetBody).forEach(b => b.addEventListener('click', () => openSheet(...SHEETS[b.dataset.open]())));
  $$('[data-shop]', sheetBody).forEach(b => b.addEventListener('click', () => { closeSheet(); window.DMGoShop && DMGoShop(); }));
  $$('[data-adm]', sheetBody).forEach(b => b.addEventListener('click', () => { closeSheet(); openAdmin(); }));
}
function closeSheet() { if (overlay.hidden) return; overlay.hidden = true; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
$('#close').addEventListener('click', closeSheet);
overlay.addEventListener('click', e => { if (e.target === overlay) closeSheet(); });

const CP = () => (DATA.content || {});
const TODO_ADM = '<p class="todo">Texte à rédiger par le propriétaire (Admin › Contenus).</p>';
const SOON = '<p>Ce document sera publié prochainement.</p>';
function applyContent() {
  const c = CP(), set = (sel, v, d) => { const e = $(sel); if (e) e.textContent = v || d; };
  set('.s1 .sub', c.intro, DEF_TXT.intro);
}
const faqHtml = t => { const b = String(t).trim().split(/\n{2,}/).filter(Boolean); return '<dl>' + b.map(x => { const l = x.split('\n'); return '<dt>' + esc(l[0]) + '</dt><dd>' + esc(l.slice(1).join(' ')) + '</dd>'; }).join('') + '</dl>'; };
const SHEETS = {
  produit: () => window.DMProductSheet ? window.DMProductSheet() : ['Le produit', '<p>Le produit sera disponible prochainement.</p>'],
  menu: () => ['Menu', `<ul class="menu">
    <li><button data-go="${IDX('vision')}">Notre vision</button></li><li><button data-go="${IDX('styles')}">Les univers</button></li><li><button data-go="${IDX('widgets')}">Les widgets</button></li>${IDX('boutique') > -1 ? `<li><button data-go="${IDX('boutique')}">Boutique</button></li>` : ''}${REV.length ? `<li><button data-go="${IDX('avis')}">Avis</button></li>` : ''}<li><button data-go="${steps.length - 1}">Accès complet</button></li>${ADMIN ? '<li><button data-adm>Espace admin</button></li>' : ''}
    <li><button data-open="how">Comment ça marche</button></li><li><button data-open="faq">Questions fréquentes</button></li>
    <li><button data-open="cgv">Conditions d'utilisation</button></li><li><button data-open="privacy">Confidentialité</button></li>
    <li><button data-open="contact">Contact</button></li></ul>`],
  vision: o => ['Notre vision', txt(o || CP().vision || DEF_TXT.vision) + `<ul>${ACT().map(c => `<li><b>${esc(c.icon || '')} ${esc(c.name)}</b>${c.desc ? ' : ' + esc(c.desc) : ''}</li>`).join('')}</ul>`],
  widgets: o => ['Tout savoir sur les widgets', txt(o || CP().widgets || DEF_TXT.widgets)],
  how: o => ['Comment ça marche', '<div class="how">' + txt(o || CP().how || DEF_TXT.how) + '</div>'],
  faq: o => ['Questions fréquentes', faqHtml(o || CP().faq || DEF_TXT.faq)],
  cgv: o => ["Conditions d'utilisation", (o || CP().cgv) ? txt(o || CP().cgv) : SOON + (ADMIN ? TODO_ADM : '')],
  privacy: o => ['Confidentialité', (o || CP().privacy) ? txt(o || CP().privacy) : SOON + (ADMIN ? TODO_ADM : '')],
  contact: o => { const t = o || CP().contact; return ['Contact', (CONFIG.supportEmail ? `<p>Écris-nous à <b><a href="mailto:${esc(CONFIG.supportEmail)}">${esc(CONFIG.supportEmail)}</a></b></p>` : '') + (t ? txt(t) : '') || ('<p>Les informations de contact seront publiées prochainement.</p>' + (ADMIN ? TODO_ADM : ''))]; }
};
applyContent();
$('#burger').addEventListener('click', () => openSheet(...SHEETS.menu()));
$$('[data-sheet]').forEach(b => b.addEventListener('click', () => openSheet(...SHEETS[b.dataset.sheet]())));

/* ---------- paiement : volontairement NON intégré (étape ultérieure) ---------- */
$('#buy').addEventListener('click', () => DMOrder.open('A'));
document.addEventListener('visibilitychange', () => stage.classList.toggle('pause', document.hidden));

/* ---------- geste vertical sur le carrousel des styles ---------- */
(function () {
  const box = $('#fanBox'); if (!box) return;
  let id = null, x0 = 0, y0 = 0, t0 = 0, lock = false, lastW = 0;
  const move = d => { const N = $$('#fan .bz').length; if (N < 2) return; fanCur = (((fanCur + d) % N) + N) % N; fanPos(); };
  const vert = (dy, dx) => Math.abs(dy) > Math.abs(dx) * 1.5;
  box.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button !== 0) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); lock = false; });
  box.addEventListener('pointermove', e => {
    if (e.pointerId !== id || lock) return; const dy = e.clientY - y0, dx = e.clientX - x0;
    if (Math.abs(dy) > 46 && vert(dy, dx)) { lock = true; move(dy < 0 ? 1 : -1); } else if (Math.abs(dx) > 20 && vert(dx, dy)) lock = true;
  });
  ['pointerup', 'pointercancel'].forEach(n => box.addEventListener(n, e => {
    if (e.pointerId !== id) return; id = null;
    const dy = e.clientY - y0, dx = e.clientX - x0;
    if (n === 'pointerup' && !lock && Math.abs(dy) > 30 && Date.now() - t0 < 350 && vert(dy, dx)) move(dy < 0 ? 1 : -1);   // flick rapide
  }));
  box.addEventListener('wheel', e => {
    if (Math.abs(e.deltaY) < 14 || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    e.preventDefault(); const n = Date.now(); if (n - lastW < 700) return; lastW = n; move(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  box.addEventListener('keydown', e => { if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); } else if (e.key === 'ArrowDown') { e.preventDefault(); move(1); } });
})();

(function(){
var st=document.getElementById('stage'),v=document.querySelector('.s1 .visual'),d=document.querySelector('.s1 .dash');
if(!st||!v)return;
function fit(){
 var p=st.dataset.k==='acces'?'.s4':'.s1';v=document.querySelector(p+' .visual');d=document.querySelector(p+' .dash');
 var W=st.clientWidth,H=st.clientHeight,h=v.offsetHeight,cy=v.offsetTop+h/2;
 if(!W||!H)return;
 var w=Math.max(Math.min(W,520)*1.02,Math.min(W*1.32,h*1.1/.3216));
 st.style.setProperty('--hw',w+'px');st.style.setProperty('--hy',cy+'px');
 st.style.setProperty('--bs',Math.max(1.6,W*1.2/w).toFixed(3));
 if(d)d.style.setProperty('--dh',Math.max(H*.3,H-(cy+.16*w))+'px');
}
fit();addEventListener('resize',fit);addEventListener('load',fit);
if(window.ResizeObserver){var ro=new ResizeObserver(fit);ro.observe(st);ro.observe(v)}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);
})();
(function(){
function heroBg(){var u=(stage.dataset.k==='acces'&&DATA.bg&&DATA.bg['s:acces'])||(DATA.bg&&DATA.bg.hero);stage.style.setProperty('--hero-url',u?'url("'+okImg(u)+'")':'');stage.classList.toggle('chero',!!u)}
var ab=applyBg;applyBg=function(){ab();heroBg()};
heroBg();
})();

/* ---------- le décor (image + sol) suit le défilement de l'écran ---------- */
(function () {
  function decor() { const st = steps[cur]; if (!st) return; st.style.setProperty('--ex', '0px'); st.style.setProperty('--ex', Math.max(0, st.scrollHeight - st.clientHeight) + 'px'); }
  steps.forEach(s => s.addEventListener('scroll', () => { if (s === steps[cur]) stage.style.setProperty('--sy', s.scrollTop + 'px'); }, { passive: true }));
  const sync = () => { const st = steps[cur]; if (st) st.scrollTop = 0; stage.style.setProperty('--sy', '0px'); decor(); setTimeout(decor, 700); };
  const g = go; go = function () { g.apply(this, arguments); sync(); };
  const r = render; render = function () { r.apply(this, arguments); decor(); };
  addEventListener('resize', decor); addEventListener('load', decor);
  if (window.ResizeObserver) new ResizeObserver(decor).observe(stage);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(decor);
  sync();
})();
