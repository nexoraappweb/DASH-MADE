"""Transparence des images produits : import (admin) -> stockage -> affichage (fiche produit).

Test dans un vrai Chromium (Playwright). Quatre fichiers sont générés avec Pillow :
  PNG transparent (RGBA), PNG classique (fond blanc voulu), JPEG (fond blanc voulu), WebP transparent.
Pour chacun, on vérifie :
  1. le fichier réellement envoyé au stockage (type MIME, extension, canal alpha, taille) ;
  2. l'affichage sur la fiche produit (aucun fond blanc ajouté, produit non rogné, fonds voulus respectés).
Modes : en ligne (Supabase simulé : le stockage est un faux serveur qui garde les octets reçus),
        local (sans Supabase, images en data:), et « navigateur sans encodage WebP » (cas Safari).
Usage : python3 tests/test_transparence_images.py   (variable DM_ROOT pour tester un autre dossier)
"""
import base64, io, json, os, subprocess, sys, tempfile, time
from PIL import Image, ImageDraw, ImageFilter
from playwright.sync_api import sync_playwright

ROOT = os.environ.get('DM_ROOT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PORT = os.environ.get('DM_PORT', '8131')
BASE = 'https://uytrbvkqnhqcjwseeesa.supabase.co'
RED = (200, 30, 40)
MAX_BYTES = 3 * 1024 * 1024   # limite du bucket dashmade-media (policies.sql)


def product_mask(w, h, span):
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).ellipse([w * span[0], h * .12, w * span[1], h * .88], fill=255)
    return m.filter(ImageFilter.GaussianBlur(3))


def make_files(d):
    f = {}
    m = product_mask(1600, 900, (.05, .95))                     # le produit occupe 90 % de la largeur
    t = Image.new('RGBA', (1600, 900), RED + (255,)); t.putalpha(m)
    t.save(d + '/transparent.png'); t.save(d + '/transparent.webp', quality=90, exact=True)
    m2 = product_mask(1200, 900, (.2, .8))
    c = Image.new('RGB', (1200, 900), (255, 255, 255)); c.paste(Image.new('RGB', (1200, 900), RED), (0, 0), m2)
    c.save(d + '/classique.png'); c.save(d + '/photo.jpg', quality=92)
    return f


CASES = [  # (fichier, type MIME, transparent ?, rendu attendu en fiche produit)
    ('transparent.png', 'image/png', True),
    ('classique.png', 'image/png', False),
    ('photo.jpg', 'image/jpeg', False),
    ('transparent.webp', 'image/webp', True),
]
res = []


def chk(name, ok, detail=''):
    res.append(bool(ok)); print(('OK   ' if ok else 'ÉCHEC'), name, ('— ' + str(detail)) if detail or not ok else '')


def analyse(data):
    """Octets image -> (format, mode, a-t-il de la transparence, a-t-il des pixels semi-transparents, alpha coin)."""
    im = Image.open(io.BytesIO(data)); im.load(); rgba = im.convert('RGBA'); a = rgba.getchannel('A')
    lo, hi = a.getextrema(); hist = a.histogram()
    return im.format, im.mode, lo < 255, sum(hist[1:255]) > 0, rgba.getpixel((2, 2))[3], im.size


def is_white(px): return min(px[:3]) >= 245


def red_bbox_width(img):
    rgb = img.convert('RGB'); w, h = rgb.size; px = rgb.load(); xs = [x for y in range(0, h, 2) for x in range(w) if px[x, y][0] > 150 and px[x, y][1] < 110 and px[x, y][2] < 110]
    return (max(xs) - min(xs) + 1) / w if xs else 0


def serve():
    s = subprocess.Popen(['python3', '-m', 'http.server', PORT, '--directory', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); return s


def run(mode, files_dir, p):
    """mode : 'cloud' | 'local' | 'nowebp'."""
    print(f'\n=== Mode {mode} ===')
    SEED = json.loads(open(ROOT + '/js/shop-data.js', encoding='utf-8').read().split('window.DM_SHOP_SEED=')[1].rstrip().rstrip(';'))
    STORE, UP = {}, []
    H = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}

    def route(r):
        u, m = r.request.url, r.request.method
        js = lambda o, s=200: r.fulfill(status=s, headers=H, content_type='application/json', body=json.dumps(o))
        if m == 'OPTIONS': return r.fulfill(status=204, headers=H)
        if '/storage/v1/object/public/dashmade-media/' in u and m == 'GET':
            k = u.split('dashmade-media/')[1]
            return r.fulfill(status=200, headers=H, content_type=STORE[k][0], body=STORE[k][1]) if k in STORE else r.fulfill(status=404, headers=H)
        if '/storage/v1/object/dashmade-media/' in u and m == 'POST':
            k = u.split('dashmade-media/')[1]; ct = r.request.headers.get('content-type'); STORE[k] = (ct, r.request.post_data_buffer); UP.append((k, ct)); return js({'Key': 'ok'})
        if '/site_documents' in u: return js([])
        if '/shop_categories' in u: return js(SEED['categories'])
        if '/shop_products' in u: return js(SEED['products'])
        if '/shop_variants' in u: return js(SEED['variants'])
        if '/shop_settings' in u: return js([{'key': 'perso_cents', 'value': 699}])
        if '/auth/v1/' in u: return js({}, 400)
        js([])

    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844})
    ctx.route('https://fonts.googleapis.com/**', lambda r: r.abort()); ctx.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    if mode == 'local':
        ctx.route('**/js/config.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body='window.DM_SUPABASE={url:"",anonKey:""};'))
    else:
        ctx.route(BASE + '/**', route)
        ctx.add_init_script("localStorage.setItem('dm_session', JSON.stringify({access_token:'a',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600}))")
    if mode == 'nowebp':   # navigateur qui ne sait pas encoder le WebP (Safari) : le canvas renvoie alors du PNG
        ctx.add_init_script("""(()=>{const tb=HTMLCanvasElement.prototype.toBlob,td=HTMLCanvasElement.prototype.toDataURL;
          HTMLCanvasElement.prototype.toBlob=function(cb,t,q){return tb.call(this,cb,t==='image/webp'?undefined:t,q)};
          HTMLCanvasElement.prototype.toDataURL=function(t,q){return td.call(this,t==='image/webp'?undefined:t,q)};})()""")
    errs = []
    adm = ctx.new_page(); adm.on('pageerror', lambda e: errs.append(str(e))); adm.on('dialog', lambda d: (errs.append('dialog:' + d.message), d.accept()))
    adm.goto(f'http://localhost:{PORT}/index.html?admin'); adm.wait_for_function('window.DMShop && DMShop._api && DMShop._api.S.loaded', timeout=15000)
    adm.evaluate("window.__d=document.createElement('div');document.body.appendChild(window.__d);DMShop.admin(window.__d,{close(){}})")
    adm.wait_for_selector('#aNew'); adm.click('#aNew'); adm.wait_for_selector('#fFiles', state='attached')
    for name, want_mime, transparent in CASES:
        n0 = adm.locator('#fImgs img').count(); data = open(f'{files_dir}/{name}', 'rb').read()
        mime = {'png': 'image/png', 'jpg': 'image/jpeg', 'webp': 'image/webp'}[name.rsplit('.', 1)[1]]
        adm.set_input_files('#fFiles', {'name': name, 'mimeType': mime, 'buffer': data})
        adm.wait_for_function(f"document.querySelectorAll('#fImgs img').length>{n0}", timeout=15000)
        src = adm.eval_on_selector_all('#fImgs img', 'e=>e.map(x=>x.src)')[-1]
        tag = f'[{mode}] {name}'
        # ---- 1. fichier réellement stocké ----
        if mode == 'local':
            head, b64 = src.split(',', 1); sent = base64.b64decode(b64); ct = head[5:head.index(';')]; ext = None
        else:
            k, ct = UP[-1]; sent = STORE[k][1]; ext = k.rsplit('.', 1)[1]
        fmt, md, has_a, soft, corner, size = analyse(sent)
        if transparent:
            chk(f'{tag} : transparence conservée (canal alpha présent, coin 100 % transparent, bords adoucis)', has_a and corner == 0 and soft, f'{fmt}/{md}, alpha coin={corner}, semi-transp.={soft}')
            chk(f'{tag} : jamais converti en JPEG (type {ct})', ct in ('image/png', 'image/webp') and fmt in ('PNG', 'WEBP'))
            if mode == 'nowebp': chk(f'{tag} : repli en PNG transparent quand le WebP est indisponible', ct == 'image/png' and fmt == 'PNG')
            if mode == 'cloud': chk(f'{tag} : WebP transparent encodé en WebP', ct == 'image/webp' and fmt == 'WEBP')
        else:
            chk(f'{tag} : image opaque, aucun fond ajouté ni retiré', not has_a, f'{fmt}/{md}')
            if name.endswith('.jpg'): chk(f'{tag} : JPEG reste JPEG', fmt == 'JPEG' and ct == 'image/jpeg')
        if ext: chk(f'{tag} : extension (.{ext}) et Content-Type ({ct}) cohérents', {'png': 'image/png', 'webp': 'image/webp', 'jpg': 'image/jpeg'}[ext] == ct == Image.MIME[fmt])
        chk(f'{tag} : taille {len(sent)//1024} Ko < 3 Mo (limite du bucket)', len(sent) < MAX_BYTES)
        # ---- 2. affichage sur la fiche produit (écran « boutique » de l'appli) ----
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_function('window.DMShop && DMShop._api && DMShop._api.S.loaded', timeout=15000)
        pg.evaluate("(u)=>{const p=DMShop._api.S.prods.filter(x=>x.visible!==false)[0];p.images=[{url:u,alt:p.title,variant_id:null}];location.hash='#boutique'}", src)
        pg.wait_for_selector('.s5.on', timeout=10000); pg.evaluate('DMShopRedraw()')
        pg.wait_for_function("(()=>{const i=document.querySelector('.pdp-img img');return i&&i.complete&&i.naturalWidth>0})()", timeout=15000); pg.wait_for_timeout(1200)
        box = pg.evaluate("""(()=>{const i=document.querySelector('.pdp-img img'),r=i.getBoundingClientRect(),ar=i.naturalWidth/i.naturalHeight;let w=r.width,h=r.height;
          if(w/h>ar)w=h*ar;else h=w/ar;return {bx:r.width,by:r.height,x:(r.width-w)/2,w,fit:getComputedStyle(i).objectFit,bg:getComputedStyle(i).backgroundColor,cbg:getComputedStyle(i.parentElement).backgroundColor,cls:i.className}})()""")
        shot = Image.open(io.BytesIO(pg.locator('.pdp-img').screenshot())).convert('RGB')
        px = shot.getpixel((int(box['x'] + box['w'] * .025), int(box['by'] / 2)))   # bord gauche de l'image d'origine, loin du produit
        if transparent:
            chk(f'{tag} : fiche produit — aucun rectangle blanc derrière le produit', not is_white(px), f'pixel={px}')
            chk(f'{tag} : fiche produit — produit entier visible, non rogné (object-fit: {box["fit"]})', box['fit'] == 'contain' and red_bbox_width(shot) < .97, f'produit sur {red_bbox_width(shot):.0%} de la largeur')
            chk(f'{tag} : fiche produit — image et conteneur transparents', box['bg'] in ('rgba(0, 0, 0, 0)', 'transparent') and box['cbg'] in ('rgba(0, 0, 0, 0)', 'transparent'), f"{box['bg']} / {box['cbg']}")
        else:
            chk(f'{tag} : fiche produit — fond blanc VOULU de l’original respecté', is_white(px), f'pixel={px}')
            chk(f'{tag} : fiche produit — image entière, proportions conservées (object-fit: {box["fit"]})', box['fit'] == 'contain')
        pg.screenshot(path=f"{os.environ.get('DM_SHOTS', tempfile.gettempdir())}/{mode}_{name.rsplit('.',1)[0]}_{name.rsplit('.',1)[1]}.png") if os.environ.get('DM_SHOTS') else None
        pg.close()
    chk(f'[{mode}] aucune erreur JavaScript ni boîte de dialogue', not errs, errs)
    b.close()


if __name__ == '__main__':
    d = tempfile.mkdtemp(); make_files(d); srv = serve()
    try:
        with sync_playwright() as p:
            for m in ('cloud', 'local', 'nowebp'): run(m, d, p)
    finally:
        srv.terminate()
    print(f'\nRésultat : {sum(res)} / {len(res)}'); sys.exit(0 if all(res) else 1)
