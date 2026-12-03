// My List + Top 250 cards: check circle on the left, main-page hover (lift/scale/glow) and staggered reveal.
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1280,height:900}}); const p=await ctx.newPage();
 await ctx.request.post('http://localhost:3111/api/login',{data:{username:'tester',password:'testpass123'}});
 for(const [t,i,n] of [['movie',11,'Alpha'],['tv',13,'Gamma']]) await ctx.request.post(`http://localhost:3111/api/my/${t}/${i}`,{data:{title:n,poster:'/x'+i+'.jpg',watchlist:1,watched:0}});
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
 const mk=(id)=>({id,title:'T'+id,name:'T'+id,poster_path:'/p'+id+'.jpg',release_date:'2020-01-01',vote_average:8,vote_count:900,genre_ids:[],original_language:'en',popularity:1});
 await p.route(/^https?:\/\/(?!localhost)/,r=>{const u=r.request().url(); const j=(o)=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(o)});
  if(/tmdb|themoviedb/.test(u)){ if(/genre/.test(u)) return j({genres:[]}); if(/discover/.test(u)) return j({page:1,total_pages:1,results:[mk(1),mk(2),mk(3)]}); return j({results:[]})}
  if(/wsrv|image\.tmdb/.test(u)) return r.fulfill({contentType:'image/png',body:png}); r.abort()});
 const ok=[];const t=(n,v)=>{ok.push(v);console.log(v?'ok  ':'FAIL',n)};
 const go=async(u)=>{await p.goto('http://localhost:3111'+u,{waitUntil:'domcontentloaded'});await p.waitForTimeout(2500);const c=p.getByText('Continue to Cinecat');if(await c.count()){await c.click();await p.waitForTimeout(800)}};
 await go('/my-list');
 const card=p.locator('.vs-card.go').first();
 const cb=await card.boundingBox(), db=await card.locator('.vs-done').boundingBox();
 t('check circle on the left',db.x-cb.x<20&&(cb.x+cb.width)-(db.x+db.width)>cb.width/2);
 const an=await card.evaluate(e=>getComputedStyle(e).animationName); t('reveal animation on first draw',an==='vs-reveal');
 await p.waitForTimeout(1200);
 const poster=card.locator('.vs-poster'); const rest=await poster.evaluate(e=>getComputedStyle(e).transform);
 await p.mouse.move(cb.x+cb.width/2,cb.y+cb.height/2,{steps:5}); await p.waitForTimeout(700);
 const hov=await poster.evaluate(e=>({t:getComputedStyle(e).transform,s:getComputedStyle(e,'::after').opacity,i:getComputedStyle(e.querySelector('img')).scale}));
 t('hover lifts and scales poster',rest==='none'&&/matrix3d/.test(hov.t)); t('hover glow + image zoom',hov.s==='1'&&parseFloat(hov.i)>1.03);
 await p.screenshot({path:'cards_mylist.png',clip:{x:0,y:100,width:700,height:520}});
 await p.mouse.move(2,2);
 await card.locator('.vs-done').click(); await p.waitForTimeout(1200);
 const still=await p.locator('#vs-items').evaluate(e=>e.classList.contains('vs-still')||e.querySelector('.vs-card')===null||getComputedStyle(e.querySelector('.vs-card')).animationName==='none');
 t('no replay after check',still);
 await p.getByRole('button',{name:'Wishlist'}).first().click(); await p.waitForTimeout(600);
 t('filter change plays reveal',await p.locator('.vs-card').first().evaluate(e=>getComputedStyle(e).animationName==='vs-reveal').catch(()=>true));
 await go('/top-250');
 const t1=p.locator('.vs-card.go').first(); const tb=await t1.boundingBox();
 t('top250 reveal',await t1.evaluate(e=>getComputedStyle(e).animationName==='vs-reveal')); await p.waitForTimeout(1200);
 await p.mouse.move(tb.x+tb.width/2,tb.y+tb.height/2,{steps:5}); await p.waitForTimeout(700);
 t('top250 hover',/matrix3d/.test(await t1.locator('.vs-poster').evaluate(e=>getComputedStyle(e).transform)));
 await p.screenshot({path:'cards_top.png',clip:{x:0,y:300,width:800,height:520}});
 console.log(ok.every(Boolean)?'PASS':'FAIL'); await b.close();
})();
