import json, subprocess, time, sys
from playwright.sync_api import sync_playwright
import os
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
srv=subprocess.Popen(['python3','-m','http.server','8123','--directory',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
BASE='https://uytrbvkqnhqcjwseeesa.supabase.co'
seed=open(ROOT+'/js/shop-data.js',encoding='utf-8').read().split('window.DM_SHOP_SEED=')[1].rstrip().rstrip(';')
SEED=json.loads(seed)
DOC={'ver':1,'v':2,'cats':[{'id':'tech','name':'Moderne et technologique','icon':'⚡','items':[]},{'id':'luxe','name':'Luxe et élégance','icon':'💎','items':[]},{'id':'festif','name':'Festif','icon':'🎄','items':[],'off':True}],'reviews':[],'bg':{},'wph':{},'set':{}}
SET=[{'key':'perso_cents','value':699},{'key':'shipping_cents','value':490},{'key':'carplay_enabled','value':True},{'key':'max_qty','value':10}]
calls=[]; mode={'rpc':'ok'}
def route(r):
    u=r.request.url; m=r.request.method
    h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
    if m=='OPTIONS': return r.fulfill(status=204,headers=h)
    def js(o,st=200): r.fulfill(status=st,headers=h,content_type='application/json',body=json.dumps(o))
    if '/site_documents' in u: return js([{'data':DOC,'updated_at':'2026-12-09T10:00:00Z'}])
    if '/shop_categories' in u: return js(SEED['categories'])
    if '/shop_products' in u: return js(SEED['products'])
    if '/shop_variants' in u: return js(SEED['variants'])
    if '/shop_settings' in u: return js(SET)
    if '/rpc/dm_create_order' in u:
        b=json.loads(r.request.post_data); calls.append(b['p'])
        if mode['rpc'].startswith('obj:'): return js({'error':mode['rpc'][4:]})
        if mode['rpc']!='ok': return js({'message':mode['rpc']},400)
        return js({'order_number':'DM-000042','total_cents':b['p']['total_cents']})
    if '/rpc/dm_track_order' in u: return js({'error':'rate_limited'})
    js([])
res=[]
def chk(n,ok,d=''): res.append((n,ok,d)); print(('OK  ' if ok else 'FAIL'),n,d)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':375,'height':667},has_touch=True,is_mobile=True)
    ctx.route('https://fonts.googleapis.com/**',lambda r:r.abort()); ctx.route('https://fonts.gstatic.com/**',lambda r:r.abort())
    ctx.route(BASE+'/**',route)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8123/index.html'); pg.wait_for_function('window.DMOrder && window.DMShop && DMShop._api && DMShop._api.S.loaded',timeout=15000)
    chk('universes lus de l’admin (2 actifs, 1 désactivé exclu)', pg.evaluate('DMUniverses().map(u=>u.id)')==['tech','luxe'], str(pg.evaluate('DMUniverses().map(u=>u.id)')))
    pg.evaluate("DMOrder.open('A')")
    chk('section personnalisation affichée', pg.locator('#odCz').count()==1)
    hp=pg.evaluate("(()=>{const i=document.querySelector('.od-hp input'); if(!i) return null; const r=i.getBoundingClientRect(); return {left:r.left, tab:i.tabIndex}})()")
    chk('champ piège hors écran et hors parcours clavier', hp is not None and hp['left']<-1000 and hp['tab']==-1, str(hp))
    chk('prix perso = réglage (6,99 €)', '6,99' in pg.locator('#odTot').inner_text().replace('\xa0',' '), pg.locator('#odTot').inner_text())
    # sélection vide refusée
    pg.click('[data-cm="selection"]'); pg.fill('[name=name]','Test Client'); pg.fill('[name=email]','test@example.com'); pg.click('.od-go[type=submit]')
    chk('aucun univers coché : message clair, rien envoyé', 'au moins un univers' in pg.locator('.od-m[role=status]').inner_text() and len(calls)==0)
    pg.click('[data-cu="luxe"]'); 
    chk('récap affiche l’univers choisi', 'Luxe' in pg.locator('.od-rc li').first.inner_text())
    pg.fill('[name=cznote]','Plutôt doré')
    # persistance après rechargement
    pg.reload(); pg.wait_for_function('window.DMOrder && DMShop._api.S.loaded',timeout=15000); pg.evaluate("DMOrder.open('A')")
    chk('choix + note conservés après rechargement', pg.locator('[data-cu="luxe"]').get_attribute('aria-pressed')=='true' and pg.input_value('[name=cznote]')=='Plutôt doré')
    # modifier sans tout recommencer
    pg.click('[data-cu="tech"]'); chk('modification : 2 univers', pg.locator('.od-u[aria-pressed=true]').count()==2)
    pg.click('[data-cu="luxe"]'); chk('retrait d’un univers', pg.locator('.od-u[aria-pressed=true]').count()==1)
    pg.click('[data-cz]'); chk('bouton Modifier du récap sans effet de bord (état conservé)', pg.locator('[data-cu="tech"]').get_attribute('aria-pressed')=='true')
    # cibles tactiles
    sizes=pg.evaluate("[...document.querySelectorAll('.od-u,.od-ed,.od-c')].map(e=>Math.round(e.getBoundingClientRect().height))")
    chk('cibles tactiles >= 44 px', min(sizes)>=44, str(sizes))
    pg.fill('[name=name]','Test Client'); pg.fill('[name=email]','test@example.com'); pg.click('.od-go[type=submit]'); pg.wait_for_selector('.od-ok')
    c=calls[-1]
    chk('corps envoyé : selection + ids + note', c['customization']=={'mode':'selection','ids':['tech'],'note':'Plutôt doré'}, json.dumps(c['customization'],ensure_ascii=False))
    chk('total envoyé = 699 (option A)', c['total_cents']==699 and c['items']==[])
    chk('confirmation affiche la personnalisation', 'Moderne' in pg.locator('.od-ok').inner_text())
    # option B + mode all
    pg.evaluate("DMOrder.open('B')"); pg.click('[data-add]'); 
    chk('option B : total = perso + équipement + livraison (699+3038+490)', '42,27' in pg.locator('#odTot').inner_text().replace('\xa0',' '), pg.locator('#odTot').inner_text())
    pg.fill('[name=name]','Test Client'); pg.fill('[name=email]','test@example.com'); pg.fill('[name=line1]','1 rue Test'); pg.fill('[name=zip]','38000'); pg.fill('[name=city]','Grenoble')
    mode['rpc']='invalid_customization'; pg.click('.od-go[type=submit]'); pg.wait_for_function("document.querySelector('.od-m[role=status]').textContent.includes('univers')")
    chk('erreur serveur invalid_customization → message clair', True)
    mode['rpc']='price_changed'; pg.click('.od-go[type=submit]'); pg.wait_for_function("document.querySelector('.od-m[role=status]').textContent.includes('prix')")
    chk('erreur price_changed → message clair', True)
    mode['rpc']='obj:rate_limited'; pg.click('.od-go[type=submit]'); pg.wait_for_function("document.querySelector('.od-m[role=status]').textContent.includes('Trop de tentatives')")
    chk('rate_limited (objet erreur) → message clair, commande non affichée comme réussie', pg.locator('.od-ok').count()==0)
    mode['rpc']='obj:bot_check'; pg.click('.od-go[type=submit]'); pg.wait_for_function("document.querySelector('.od-m[role=status]').textContent.includes('sécurité')")
    chk('bot_check → message clair', True)
    mode['rpc']='ok'; pg.click('.od-go[type=submit]'); pg.wait_for_selector('.od-ok'); c=calls[-1]
    chk('champ piège vide + délai envoyés', c['hp']=='' and isinstance(c['ms'],int) and c['ms']>0, str((c['hp'],c['ms'])))
    chk('B : mode all + 1 équipement envoyé', c['customization']['mode']=='all' and len(c['items'])==1 and c['total_cents']==4227)
    pg.evaluate("DMOrder.open('A')"); pg.click('[data-tr]'); pg.fill('[name=num]','DM-000042'); pg.fill('#odTr [name=email]','a@b.fr'); pg.click('#odTr .od-go'); pg.wait_for_function("document.querySelector('.od-m[role=status]').textContent.includes('Trop de tentatives')")
    chk('suivi : rate_limited → message clair', True)
    chk('aucune erreur JS', not errs, str(errs))
    pg.screenshot(path='/home/claude/tests/mobile_commande.png')
    b.close()
srv.terminate()
print('\nRésultat :',sum(1 for r in res if r[1]),'/',len(res))
sys.exit(0 if all(r[1] for r in res) else 1)
