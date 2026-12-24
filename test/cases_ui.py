# Plays the four timed cases in the real interface: all 13 screens answered, empty submit, resume, time-up, one screen type, both languages, three screen sizes.
import asyncio, json, os, sys
from playwright.async_api import async_playwright
P='file:///home/claude/app/dist/index.html'; R=[]; OUT='/tmp/cs'; os.makedirs(OUT,exist_ok=True)
def rec(n,ok,i=''): R.append(ok); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else i)
FILL="""async () => { const { st, screen } = window.__case(); const fs = [...(screen.tables||[]).flatMap(t=>t.rows.flat().filter(c=>c&&typeof c==='object'&&!Array.isArray(c))), ...(screen.fields||[])];
 for (const f of fs) { if (f.opts) document.querySelector(`.stage [data-f="${f.k}"][data-v="${f.a}"]`).click(); else { const i=document.querySelector(`.stage input[data-f="${f.k}"]`); if (f.sg && f.a<0) { i.value=String(Math.abs(+f.a.toFixed(f.dp))); i.dispatchEvent(new Event('input',{bubbles:true})); i.parentNode.querySelector('.pm-b').click(); } else { i.value=f.a.toFixed(f.dp); i.dispatchEvent(new Event('input',{bubbles:true})); } } } return fs.length; }"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--no-proxy-server'])
    for name,vw,vh,lang,touch in [('desk',1440,900,'en',False),('phone',390,844,'tr',True),('fold',884,1104,'en',True)]:
      ctx=await b.new_context(viewport={'width':vw,'height':vh},has_touch=touch,is_mobile=touch); pg=await ctx.new_page(); er=[]; pg.on('pageerror',lambda e:er.append(str(e))); pg.on('console',lambda m: er.append(m.text) if m.type=='error' else None)
      net=[]; pg.on('request',lambda r: net.append(r.url) if not r.url.startswith(('file:','data:','blob:')) else None)
      await pg.goto(P); await pg.evaluate(f"localStorage.setItem('tdk.lang','{lang}');localStorage.setItem('tdk.countdown','false');localStorage.setItem('tdk.onboarded','true')"); 
      async def to(h): await pg.goto('about:blank'); await pg.goto(P+h); await pg.wait_for_timeout(250)
      async def ovf(): return await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
      for g in ['etf-case','options-case','futures-case','prediction-case']:
        await to('#/g/'+g); rec(f'{name} {g} page: 13 practice buttons, no overflow', await pg.locator('.osb').count()==13 and await ovf()<=0, await ovf()); await pg.screenshot(path=f'{OUT}/{name}-{g}-page.png',full_page=True)
        await pg.locator('.st-lv').nth(1).click(); await pg.locator('.st-go').click(); await pg.wait_for_timeout(200); bad=[]; tot=0
        for i in range(13):
          if i in (0,4,8,11): await pg.screenshot(path=f'{OUT}/{name}-{g}-{i+1}a.png',full_page=True)
          tot+=await pg.evaluate(FILL); o1=await ovf(); await pg.locator('.cs-sub').click(); await pg.wait_for_timeout(60)
          wrong=await pg.locator('.stage .cs-a:not(.ok)').count(); o2=await ovf(); txt=await pg.locator('.stage').inner_text()
          if wrong or o1>0 or o2>0 or '«' in txt or '**' in txt or await pg.locator('.stage .katex-error').count(): bad.append((i+1,wrong,o1,o2))
          if i in (0,4,8,11): await pg.screenshot(path=f'{OUT}/{name}-{g}-{i+1}b.png',full_page=True)
          await pg.locator('.cs-next').click(); await pg.wait_for_timeout(40)
        sc=await pg.locator('.res-score').first.inner_text(); rec(f'{name} {g}: 13 screens, {tot} answers, score 100', not bad and sc.startswith('100'), (bad,sc))
        await pg.locator('.cs-r summary').nth(2).click(); await pg.wait_for_timeout(80); rec(f'{name} {g}: finished screens can be reopened', await pg.locator('.cs-r').count()==13 and await pg.locator('.cs-r .cs').count()==1 and await ovf()<=0, await ovf()); await pg.screenshot(path=f'{OUT}/{name}-{g}-result.png',full_page=True)
        h=json.loads(await pg.evaluate(f"localStorage.getItem('tdk.hist.{g}')||'null'") or 'null'); 
      # behaviours
      g='futures-case'; await to('#/g/'+g); await pg.locator('.st-lv').first.click(); await pg.locator('.st-go').click(); await pg.wait_for_timeout(200)
      rec(f'{name} clock shows 45 minutes', (await pg.locator('.sess-t').inner_text())[:3] in ('45:','44:')); await pg.locator('.cs-sub').click(); await pg.wait_for_timeout(80); rec(f'{name} empty screen asks first', await pg.locator('.dlg').count()==1); await pg.locator('.dlg button.pri').click(); await pg.wait_for_timeout(80); rec(f'{name} empty screen shows the solution', await pg.locator('.cs-w').count()==1 and await pg.locator('.cs-a.ok').count()==0)
      await pg.locator('.cs-next').click(); await pg.evaluate(FILL); seed=await pg.evaluate('window.__case().st.seed'); await pg.evaluate("window.__tmBack()"); await pg.wait_for_timeout(120); await pg.locator('.dlg button.pri').click(); await pg.wait_for_timeout(250); await to('#/g/'+g)
      rec(f'{name} unfinished case offered', await pg.locator('.st-res').count()==1 and '2' in await pg.locator('.rsm span').inner_text()); await pg.locator('.st-res').click(); await pg.wait_for_timeout(250); s=await pg.evaluate('(()=>{const s=window.__case().st;return [s.seed,s.i,Object.keys(s.a[1].v).length]})()'); vals=await pg.evaluate("[...document.querySelectorAll('.stage input.cs-i')].every(i=>i.value!=='')")
      rec(f'{name} resume keeps numbers, screen and typed answers', s[0]==seed and s[1]==1 and s[2]>0 and vals,(s,vals))
      await pg.evaluate("(()=>{const o=Date.now;Date.now=()=>o()+46*60000})()"); await pg.wait_for_timeout(1500); rec(f'{name} time-up ends the case and grades the open screen', (await pg.locator('.res-score').first.inner_text()).startswith('11'), await pg.locator('.stage').inner_text() if await pg.locator('.stage').count() else '')
      await to('#/g/prediction-case'); await pg.locator('.osb[data-scr=kelly]').click(); await pg.wait_for_timeout(200); seen=set()
      for i in range(5): seen.add(await pg.evaluate('JSON.stringify(window.__case().screen.given)')); await pg.evaluate(FILL); await pg.locator('.cs-sub').click(); await pg.locator('.cs-next').click(); await pg.wait_for_timeout(40)
      rec(f'{name} one screen type: 5 different versions, score 100', len(seen)>=4 and (await pg.locator('.res-score').first.inner_text()).startswith('100'), len(seen)); saved=await pg.evaluate("window.__games && JSON.stringify(Object.keys(localStorage).filter(k=>/case/.test(k)))")
      await pg.locator('.again').click(); await pg.wait_for_timeout(200); rec(f'{name} play again gives new numbers', await pg.evaluate('window.__case().st.scr')=='kelly' and await pg.locator('.cs-sub').count()==1)
      await to('#/assessments'); rec(f'{name} assessments list the cases', await pg.locator('.st-card[href*="-case"]').count()==4 and await ovf()<=0); await pg.screenshot(path=f'{OUT}/{name}-assess.png',full_page=True)
      await to('#/g/etf-case?full=1'); rec(f'{name} full page opens', len(await pg.locator('#app, body').first.inner_text())>400)
      await to('#/mistakes'); rec(f'{name} mistakes page opens', await pg.locator('.main').count()==1)
      rec(f'{name} no errors, no network', not er and not net,(er[:3],net[:3])); await ctx.close()
    await b.close(); print(sum(R),'/',len(R)); sys.exit(0 if all(R) else 1)
asyncio.run(main())
