const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1280,height:800}}); const p=await ctx.newPage();
 await ctx.request.post('http://localhost:3111/api/login',{data:{username:'tester',password:'testpass123'}});
 p.on('requestfailed',q=>console.log('RF',q.url().slice(0,140)));
 await p.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
 await p.goto('http://localhost:3111/',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(3500);
 const c=p.getByText('Continue to Cinecat'); if(await c.count()){await c.click(); await p.waitForTimeout(800)}
 console.log(await p.$$eval('a[href="/"] , a[href="/"] *',e=>e.slice(0,8).map(x=>x.tagName+' '+(x.getAttribute('src')||'')+' '+(x.getAttribute('class')||'').slice(0,60)).join('\n')));
 await b.close()})();
