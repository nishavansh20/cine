const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1280,height:900}}); const p=await ctx.newPage();
 await ctx.request.post('http://localhost:3111/api/login',{data:{username:'tester',password:'testpass123'}});
 await ctx.request.post('http://localhost:3111/api/my/movie/11',{data:{title:'Alpha',poster:'/x11.jpg',watchlist:1,watched:0}});
 await ctx.request.post('http://localhost:3111/api/my/tv/13',{data:{title:'Gamma',poster:'/x13.jpg',watchlist:1,watched:0}});
 const errs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.message));
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
 const mk=(id)=>({id,title:'Mock '+id,name:'Mock '+id,original_title:'Mock '+id,overview:'A mock overview.',poster_path:'/p'+id+'.jpg',backdrop_path:'/b'+id+'.jpg',release_date:'2020-01-01',first_air_date:'2020-01-01',vote_average:7.5,vote_count:900,genre_ids:[18],original_language:'en',popularity:50,adult:false,video:false});
 await p.route(/^https?:\/\/(?!localhost)/,r=>{const u=r.request().url(); const j=(o)=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(o)});
  if(/themoviedb\.org|tmdb\.org/.test(u)){
   if(/genre/.test(u)) return j({genres:[{id:18,name:'Drama'}]}); if(/\/videos/.test(u)) return j({results:[]}); if(/\/credits/.test(u)) return j({cast:[],crew:[]});
   const m=/\/3\/(movie|tv)\/(\d+)(\?|$)/.exec(u);
   if(m){ const kw={keywords:[],results:[]}; return j({...mk(+m[2]),keywords:kw,origin_country:['JP'],genres:[{id:18,name:'Drama'}],runtime:110,number_of_seasons:1,seasons:[],status:'Released',production_companies:[],credits:{cast:[],crew:[]},videos:{results:[]},images:{logos:[],backdrops:[],posters:[]},similar:{results:[]},recommendations:{results:[]},external_ids:{imdb_id:'tt1'}})}
   const pg=+(new URL(u).searchParams.get('page')||1); return j({page:pg,total_pages:13,results:Array.from({length:20},(_,i)=>mk(1000+(pg-1)*20+i))})}
  if(/wsrv|image\.tmdb/.test(u)) return r.fulfill({contentType:'image/png',body:png}); r.abort()});
 const go=async(u)=>{await p.goto('http://localhost:3111'+u,{waitUntil:'domcontentloaded'}); await p.waitForTimeout(2500); const c=p.getByText('Continue to Cinecat'); if(await c.count()){await c.click(); await p.waitForTimeout(800)}};
 const dlg=async()=>(await p.$$eval('[role=dialog] button, dialog button',bs=>bs.map(b=>b.innerText.trim()).filter(Boolean))).join(' | ');
 const poster=async(sel)=>{const b=await p.locator(sel).first().locator('.vs-poster').boundingBox(); await p.mouse.click(b.x+b.width/2,b.y+b.height*0.6)};
 await ctx.request.post('http://localhost:3111/api/my/movie/12',{data:{title:'Beta',poster:'/x12.jpg',watchlist:0,watched:1}});
 await go('/top-250'); await p.waitForTimeout(1500); await p.screenshot({path:'/home/claude/w/nav_top.png',fullPage:true,clip:{x:0,y:540,width:1280,height:420}});
 console.log('top250 buttons per card:',await p.locator('.vs-card.go').first().locator('.vs-cb').evaluateAll(e=>e.map(x=>x.className)).then(a=>a.join(' / ')));
 {const b=await p.locator('.vs-card.go').first().locator('.vs-poster').boundingBox(); const hit=await p.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);return e.tagName+'.'+e.className},[b.x+b.width/2,b.y+b.height*0.6]); console.log('hit',hit,JSON.stringify(b));} await poster('.vs-card.go'); await p.waitForTimeout(3500); console.log('top250 poster click ->',p.url(),'| modal:',await dlg());
 await go('/top-250'); await p.locator('.vs-card.go').first().locator('.vs-more').click(); await p.waitForTimeout(2000); console.log('top250 dots ->',p.url(),'| modal:',await dlg()); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
 await p.locator('.vs-card.go').first().locator('.vs-bm').click(); await p.waitForTimeout(400); console.log('bookmark on:',await p.locator('.vs-card.go').first().locator('.vs-bm.on').count(),'ls:',await p.evaluate(()=>Object.keys(localStorage).filter(k=>/bookmark/i.test(k)).map(k=>localStorage[k].slice(0,160))));
 await go('/my-list'); await p.waitForTimeout(1000); await p.screenshot({path:'/home/claude/w/nav_my.png',fullPage:true,clip:{x:0,y:100,width:1280,height:620}});
 console.log('mylist Alpha btns:',await p.locator('.vs-card.go',{hasText:'Alpha'}).locator('.vs-cb').evaluateAll(e=>e.map(x=>x.className)).then(a=>a.join(' / ')),'| Beta btns:',await p.locator('.vs-card.go',{hasText:'Beta'}).locator('.vs-cb').evaluateAll(e=>e.map(x=>x.className)).then(a=>a.join(' / ')));
 const bb=await p.locator('.vs-card.go',{hasText:'Beta'}).locator('.vs-poster').boundingBox(); await p.mouse.click(bb.x+bb.width/2,bb.y+bb.height*0.6); await p.waitForTimeout(2500); console.log('mylist poster click ->',p.url(),'| modal:',await dlg());
 await go('/my-list'); await p.locator('.vs-card.go',{hasText:'Alpha'}).locator('.vs-more').click(); await p.waitForTimeout(2000); console.log('mylist dots ->',p.url(),'| modal:',await dlg());
 console.log(errs.join('\n')); await b.close();
})();