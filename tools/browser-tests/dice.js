// Header dice ("Watch Something Random"): click shows a 5 s countdown with a title, then opens /media/tmdb-movie-<id>-random. TMDB via same-origin proxy only.
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1280,height:800}}); const p=await ctx.newPage();
 await ctx.request.post('http://localhost:3111/api/login',{data:{username:'tester',password:'testpass123'}});
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
 const direct=[]; await p.route(/^https?:\/\/(?!localhost)/,r=>{const u=r.request().url(); if(/themoviedb|tmdb\.org\/3/.test(u)) direct.push(u); if(/wsrv|image\.tmdb/.test(u)) return r.fulfill({contentType:'image/png',body:png}); r.abort()});
 await p.goto('http://localhost:3111/',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(3500);
 const c=p.getByText('Continue to Cinecat'); if(await c.count()){await c.click(); await p.waitForTimeout(800)}
 const btn=p.locator('button:has(svg rect[rx="4"])').first();
 const box=await btn.boundingBox(); console.log('dice visible',!!box, box&&Math.round(box.x));
 p.on('console',m=>{if(m.type()==='error')console.log('CE',m.text().slice(0,300))}); p.on('pageerror',e=>console.log('PE',e.message)); p.on('requestfailed',q=>console.log('RF',q.url().slice(0,120))); await btn.click(); await p.waitForTimeout(1500);
 await p.screenshot({path:'/home/claude/w/dice.png',clip:{x:640,y:0,width:640,height:80}});
 await p.waitForTimeout(5000); console.log('url',p.url(),'direct',direct.length);
 await b.close();
})();
