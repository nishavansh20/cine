const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
for(const W of [1280,1920,390]){
 const ctx=await b.newContext({viewport:{width:W,height:800}});const p=await ctx.newPage();
 await p.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
 await p.goto('http://localhost:3111/my-list',{waitUntil:'domcontentloaded'});await p.waitForTimeout(600);
 await p.fill('#u','tester');await p.fill('#p','testpass123');await p.keyboard.press('Enter');await p.waitForTimeout(3000);
 const c=p.getByText('Continue to Cinecat');if(await c.count()){await c.click();await p.waitForTimeout(600)}
 const r=await p.evaluate(()=>{const l=e=>e?Math.round(e.getBoundingClientRect().left):null;
  const w=document.querySelector('.vs-wrap');const hdr=[...document.querySelectorAll('header,nav')].map(e=>e.tagName+'.'+String(e.className).slice(0,40)+':'+l(e));
  const first=[...document.querySelectorAll('header *')].filter(e=>e.getBoundingClientRect().width>0&&e.children.length===0).map(l).filter(x=>x!==null).sort((a,b)=>a-b)[0];
  return {wrap:l(w),hdr,firstHeaderLeaf:first}});
 console.log(W,JSON.stringify(r));await p.screenshot({path:`gut${W}.png`});await ctx.close()}
await b.close()})();
