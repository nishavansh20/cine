const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();
 await ctx.request.post('http://localhost:3111/api/login',{data:{username:'tester',password:'testpass123'}});
 await p.route(/^https?:\/\/(?!localhost)/,r=>{const u=r.request().url();if(/tmdb|themoviedb/.test(u)){return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(/genre/.test(u)?{genres:[{id:18,name:'Drama'}]}:{results:[]})})}r.abort()});
 await p.goto('http://localhost:3111/top-250',{waitUntil:'domcontentloaded'});await p.waitForTimeout(2500);
 const c=p.getByText('Continue to Cinecat');if(await c.count()){await c.click();await p.waitForTimeout(600)}
 console.log('overflowX',await p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth));await p.screenshot({path:'t390.png'});await b.close()})();
