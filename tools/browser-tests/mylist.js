const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1280,height:900}}); const p=await ctx.newPage();
 await ctx.request.post('http://localhost:3111/api/login',{data:{username:'tester',password:'testpass123'}});
 const errs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|401/.test(m.text()))errs.push('C '+m.text().slice(0,300))});
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
 await p.route(/^https?:\/\/(?!localhost)/,r=>{const u=r.request().url(); const j=(o)=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(o)});
  if(/themoviedb\.org|tmdb\.org/.test(u)){ if(/append_to_response=keywords/.test(u)){ const id=+/\/(?:movie|tv)\/(\d+)/.exec(u)[1]; const kws={11:['girls love'],12:['boys love'],13:['boys love'],14:[]}[id]||[]; const kw=kws.map((n,i)=>({id:i,name:n})); return j({keywords:{keywords:kw,results:kw},origin_country:[{11:'JP',12:'KR',13:'TH',14:'US'}[id]]})} return j({results:[],genres:[]})}
  if(/wsrv|image\.tmdb/.test(u)) return r.fulfill({contentType:'image/png',body:png}); r.abort()});
 const api=(m,u,d)=>p.evaluate(async([m,u,d])=>{const r=await fetch(u,{method:m,headers:{'content-type':'application/json'},body:d?JSON.stringify(d):undefined});return r.json().catch(()=>({}))},[m,u,d]);
 await p.goto('http://localhost:3111/my-list',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(1500);
 const c=p.getByText('Continue to Cinecat'); if(await c.count()){await c.click(); await p.waitForTimeout(500)}
 for(const [t,id,wl,wd,ti] of [['movie',11,1,0,'Alpha'],['movie',12,1,0,'Beta'],['tv',13,1,0,'Gamma'],['tv',14,1,0,'Delta']]) await api('POST','/api/my/'+t+'/'+id,{title:ti,poster:'/x'+id+'.jpg',watchlist:wl,watched:wd});
 await p.reload(); await p.waitForTimeout(3500);
 const text=async()=>(await p.locator('#vs-items').innerText()).replace(/\n+/g,' / ');
 await p.getByRole('button',{name:'Wishlist'}).first().click().catch(async()=>{await p.locator('.vs-filters >> text=Wishlist').click()}); await p.waitForTimeout(2500);
 console.log('A wishlist view:',await text()); await p.screenshot({path:'ml_wl.png'});
 console.log('layout saved:',JSON.stringify(await api('GET','/api/layout/tester')));
 // nation filter in BL
 const sel=p.locator('select[data-cat="bl"]'); console.log('bl nation options:',await sel.locator('option').allInnerTexts()); await sel.selectOption({index:1}); await p.waitForTimeout(400); console.log('B after nation filter:',await text());
 await sel.selectOption({index:0}); await p.waitForTimeout(300);
 // circle: mark Delta (normal) watched
 const delta=p.locator('.vs-card',{hasText:'Delta'}); await delta.locator('.vs-done').click(); await p.waitForTimeout(1500);
 console.log('C after circle Delta:',await text()); console.log('   api Delta:',JSON.stringify(await api('GET','/api/my/tv/14')).slice(0,120));
 // drag Alpha (gl) into BL
 const alpha=p.locator('.vs-card',{hasText:'Alpha'}); const bl=p.locator('.vs-cat[data-cat="bl"]'); await alpha.dragTo(bl); await p.waitForTimeout(1200);
 console.log('D after drag Alpha to BL:',await text()); console.log('   layout:',JSON.stringify(await api('GET','/api/layout/tester')));
 // rename list
 await p.getByRole('button',{name:/Rename list/}).click(); await p.waitForTimeout(300); await p.screenshot({path:'ml_rename.png'}); await p.fill('.vs-rename input','Renamed'); await p.keyboard.press('Enter'); await p.waitForTimeout(1000);
 console.log('E after rename click:',(await p.locator('.vs-lhead').innerText().catch(()=>'')).replace(/\n/g,' '), JSON.stringify(await api('GET','/api/list-titles')));
 // other user's list
 await p.getByRole('button',{name:/buddy/}).click(); await p.waitForTimeout(2500);
 console.log('F buddy list:',(await p.locator('.vs-page').innerText()).replace(/\n+/g,' / ').slice(0,300));

 await api('POST','/api/users',{username:'victim',password:'victimpass123'});
 await p.getByRole('button',{name:'Account'}).first().click(); await p.waitForTimeout(1000);
 const del=p.locator('[data-a=del][data-n=victim]'); await del.click(); await p.waitForTimeout(300); console.log('G del label after 1st click:',await del.innerText(), JSON.stringify((await api('GET','/api/users')).length));
 await del.click(); await p.waitForTimeout(1000); console.log('H users after confirm:',JSON.stringify((await api('GET','/api/users')).map(u=>u.username)));
 console.log(errs.join('\n')); await b.close();
})();
