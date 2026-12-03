const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:900}});const p=await ctx.newPage();
 await ctx.request.post('http://localhost:3111/api/login',{data:{username:'tester',password:'testpass123'}});
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
 await p.route(/^https?:\/\/(?!localhost)/,r=>{const u=r.request().url(); if(/wsrv|image\.tmdb/.test(u)) return r.fulfill({contentType:'image/png',body:png}); r.abort()});
 await p.goto('http://localhost:3111/discover/more/genre/28/movie',{waitUntil:'domcontentloaded'});await p.waitForTimeout(3500);
 const c=p.getByText('Continue to Cinecat');if(await c.count()){await c.click();await p.waitForTimeout(800)}
 const f=p.locator('.frame[data-tilt], [data-tilt]').first(); const bb=await f.boundingBox(); console.log('box',JSON.stringify(bb));
 const read=async()=>f.evaluate(e=>{const s=getComputedStyle(e);const pa=[];for(let n=e;n&&n!==document.body&&pa.length<6;n=n.parentElement)pa.push((n.className+'').slice(0,30)+'|'+(n.getAttribute('style')||''));return {cv:['--rx','--ry','--fx','--fy'].map(k=>s.getPropertyValue(k)).join(','),t:s.transform.slice(0,90),pa}});
 for(const [fx,fy] of [[.5,.5],[.1,.1],[.9,.9],[.9,.1]]){await p.mouse.move(bb.x+bb.width*fx,bb.y+bb.height*fy,{steps:4});await p.waitForTimeout(500);console.log(fx,fy,JSON.stringify(await read()))}
 await p.mouse.move(5,5);await p.waitForTimeout(500);console.log('leave',JSON.stringify(await read()));await b.close()})();
