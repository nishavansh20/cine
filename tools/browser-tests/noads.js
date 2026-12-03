// No request to ad hosts and no popup window while browsing.
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:800}});const p=await ctx.newPage();
 const ext=[];let popups=0;ctx.on('page',()=>popups++);
 await p.route(/^https?:\/\/(?!localhost)/,r=>{ext.push(r.request().url());r.abort()});
 await p.goto('http://localhost:3111/',{waitUntil:'domcontentloaded'});await p.waitForTimeout(600);
 await p.fill('#u','tester');await p.fill('#p','testpass123');await p.keyboard.press('Enter');await p.waitForTimeout(3000);
 const c=p.getByText('Continue to Cinecat');if(await c.count()){await c.click()}
 for(const u of ['/','/top-250','/my-list']){await p.goto('http://localhost:3111'+u);await p.waitForTimeout(1500);await p.mouse.click(600,400);await p.waitForTimeout(500)}
 const bad=ext.filter(u=>/llvpn|adsterra|propeller|doubleclick|googlesyndication|clickadu|exoclick|popads|monetag/i.test(u));
 console.log('popups',popups,'scripts[data-popunder]',await p.locator('script[data-popunder]').count(),'ad requests',JSON.stringify(bad));
 console.log(popups===0&&bad.length===0?'PASS':'FAIL');await b.close()})();
