const {chromium}=require('playwright');
const W=+process.argv[2]||1280;
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage({viewport:{width:W,height:800}});
 const errs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); p.on('console',m=>{const t=m.text(); if(m.type()==='error'&&!/ERR_FAILED|startsWith/.test(t))errs.push('CONSOLE '+t.slice(0,500))});
 await p.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
 await p.goto('http://localhost:3111/my-list',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(2500);
 const c=p.getByText('Continue to Cinecat'); if(await c.count()){await c.click(); await p.waitForTimeout(800)}
 const btns=await p.$$eval('button',bs=>bs.slice(0,12).map(b=>(b.getAttribute('aria-label')||'')+'|'+(b.title||'')+'|'+b.innerText.slice(0,15)));
 console.log(btns);
 await p.getByRole('button',{name:'Account'}).first().click().catch(async e=>{console.log('fallback');await p.mouse.click(W>1100?1112:W-120,40)});
 await p.waitForTimeout(1000); await p.screenshot({path:`acct${W}.png`});
 console.log('dialog:',(await p.locator('[role=dialog]').allInnerTexts()).join('|').slice(0,400));
 console.log(errs.join('\n'));
 await b.close();
})();
