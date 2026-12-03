// Discover genre page loads through the same-origin /tmdb proxy even when direct TMDB is blocked.
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1280,height:900}}); const p=await ctx.newPage();
 await ctx.request.post('http://localhost:3111/api/login',{data:{username:'tester',password:'testpass123'}});
 const proxied=[],direct=[]; p.on('request',q=>{const u=q.url(); if(/localhost:3111\/tmdb\//.test(u)) proxied.push(u); if(/themoviedb|tmdb\.org\/3/.test(u)) direct.push(u)});
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
 await p.route(/^https?:\/\/(?!localhost)/,r=>{const u=r.request().url(); if(/wsrv|image\.tmdb/.test(u)) return r.fulfill({contentType:'image/png',body:png}); r.abort()});
 const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:3111/discover/more/genre/28/movie',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(3500);
 const c=p.getByText('Continue to Cinecat'); if(await c.count()){await c.click(); await p.waitForTimeout(800)}
 const heads=async()=>p.$$eval('h1,h2',e=>e.map(x=>x.innerText).join(' | '));
 console.log('head1:',await heads());
 await p.getByRole('button',{name:'Animation'}).first().click().catch(()=>console.log('no Animation pill')); await p.waitForTimeout(2500);
 console.log('head2:',await heads());
 console.log('cards',await p.locator('a[href*="/media/"], [data-tilt]').count(),'loading text',await p.getByText('Loading...').count());
 console.log('proxied',proxied.length,'direct',direct.length,'sample',proxied.slice(-2).join(' ; ').slice(0,200));
 await p.screenshot({path:'genres.png'}); console.log(errs.join('|')); await b.close();
})();
