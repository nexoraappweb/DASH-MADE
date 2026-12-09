import json, subprocess, time, sys, os
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
srv=subprocess.Popen(['python3','-m','http.server','8124','--directory',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
BASE='https://uytrbvkqnhqcjwseeesa.supabase.co'
SEED=json.loads(open(ROOT+'/js/shop-data.js',encoding='utf-8').read().split('window.DM_SHOP_SEED=')[1].rstrip().rstrip(';'))
ORDER={'id':'11111111-1111-4111-8111-111111111111','order_number':'DM-000042','status':'paid','payment_status':'paid','customer_name':'Zoé','customer_email':'zoe@example.com','customer_phone':'','shipping_address':{},'total_cents':699,'shipping_cents':0,'notes':'Option A','created_at':'2026-12-09T10:00:00Z','file_path':None,'file_name':None,'file_sent_at':None,'file_send_error':None,'shop_order_items':[],'shop_shipments':[],'customization':{'universes':{'mode':'selection','items':[{'id':'luxe','name':'Luxe'}]},'note':'Plutôt doré'}}
log=[]
def route(r):
    u=r.request.url; m=r.request.method; h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
    if m=='OPTIONS': return r.fulfill(status=204,headers=h)
    js=lambda o,s=200: r.fulfill(status=s,headers=h,content_type='application/json',body=json.dumps(o))
    if '/shop_orders?' in u and m=='GET': return js([ORDER])
    if '/shop_orders?' in u and m=='PATCH':
        b=json.loads(r.request.post_data); ORDER.update(b); log.append(('patch',b)); return r.fulfill(status=204,headers=h)
    if '/storage/v1/object/dashmade-files/' in u and m=='POST': log.append(('upload',u.split('dashmade-files/')[1],r.request.headers.get('content-type'))); return js({'Key':'ok'})
    if '/functions/v1/send-order-file' in u:
        b=json.loads(r.request.post_data); log.append(('fn',b))
        if MODE['fn']=='err': return js({'error':'mail_failed','message':'L’e-mail n’a pas pu être envoyé (403).'},502)
        ORDER['file_sent_at']='2026-12-09T11:00:00Z'; return js({'ok':True})
    if '/site_documents' in u: return js([])
    if '/shop_categories' in u: return js(SEED['categories'])
    if '/shop_products' in u: return js(SEED['products'])
    if '/shop_variants' in u: return js(SEED['variants'])
    if '/shop_settings' in u: return js([{'key':'perso_cents','value':699}])
    if '/auth/v1/' in u: return js({},400)
    js([])
MODE={'fn':'ok'}; res=[]
def chk(n,ok,d=''): res.append(ok); print(('OK  ' if ok else 'FAIL'),n,d)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844})
    ctx.route('https://fonts.googleapis.com/**',lambda r:r.abort()); ctx.route('https://fonts.gstatic.com/**',lambda r:r.abort()); ctx.route(BASE+'/**',route)
    ctx.add_init_script("localStorage.setItem('dm_session', JSON.stringify({access_token:'a',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+3600}))")
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('dialog',lambda d:(log.append(('confirm',d.message)),d.accept()))
    pg.goto('http://localhost:8124/index.html?admin'); pg.wait_for_function('window.DMShop && DMShop._api && DMShop._api.S.loaded',timeout=15000)
    pg.evaluate("window.__d=document.createElement('div');document.body.appendChild(window.__d);DMShop.admin(window.__d,{close(){}})")
    pg.wait_for_selector('text=Commandes'); pg.click('button:has-text("Commandes")'); pg.wait_for_selector('.od-adm')
    pg.click('.od-adm summary')
    chk('admin : personnalisation affichée', 'Luxe' in pg.locator('.od-cza').inner_text() and 'Plutôt doré' in pg.locator('.od-cza').inner_text())
    chk('bouton d’envoi désactivé sans fichier', pg.locator('[data-send]').is_disabled())
    pg.set_input_files('[data-file]',{'name':'Mon CarPlay perso.zip','mimeType':'application/zip','buffer':b'PK\x03\x04test'})
    pg.wait_for_selector('.od-adm summary'); pg.click('.od-adm summary')
    up=[l for l in log if l[0]=='upload']
    chk('fichier envoyé dans le bucket privé, nom assaini', len(up)==1 and up[0][1].startswith('orders/DM-000042/') and up[0][1].endswith('Mon_CarPlay_perso.zip'), str(up))
    chk('chemin enregistré dans la commande', ORDER['file_path'] and ORDER['file_name']=='Mon CarPlay perso.zip')
    chk('bouton « Approuver et envoyer » actif', pg.locator('[data-send]').is_enabled() and 'Approuver' in pg.locator('[data-send]').inner_text())
    MODE['fn']='err'; pg.click('[data-send]'); pg.wait_for_function("document.querySelector('[data-fmsg]').textContent.length>0")
    chk('échec e-mail : message clair affiché', 'pas pu être envoyé' in pg.locator('[data-fmsg]').inner_text())
    MODE['fn']='ok'; pg.click('[data-send]'); pg.wait_for_selector('button:has-text("Renvoyer le fichier")',state='attached'); 
    fn=[l[1] for l in log if l[0]=='fn']
    chk('confirmation demandée avant envoi (accord de l’admin)', any(l[0]=='confirm' and 'zoe@example.com' in l[1] for l in log))
    chk('fonction appelée avec la commande, sans renvoi', fn[-1]=={'order_id':ORDER['id'],'resend':False}, str(fn[-1]))
    chk('après envoi : bouton « Renvoyer »', True)
    chk('aucune erreur JS', not errs, str(errs))
    b.close()
srv.terminate(); print('Résultat :',sum(res),'/',len(res)); sys.exit(0 if all(res) else 1)
