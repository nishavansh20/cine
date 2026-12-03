const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch();
 for(const W of [1280,390]){
  const ctx=await b.newContext({viewport:{width:W,height:800}}); const p=await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
  await p.goto('http://localhost:3111/top-250',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(800);
  console.log(W,'title:',await p.title(),'nav items:',await p.locator('nav, .bottom-tabs').count());
  await p.fill('#u','tester'); await p.fill('#p','wrongwrongwrong'); await p.click('#go'); await p.waitForTimeout(700);
  console.log('err:',await p.textContent('#e'));
  await p.screenshot({path:`gate${W}.png`});
  await p.fill('#p','testpass123'); await p.keyboard.press('Enter'); await p.waitForTimeout(3000);
  console.log('after login url',p.url(),'title',await p.title());
  const c=p.getByText('Continue to Cinecat'); if(await c.count()){await c.click(); await p.waitForTimeout(600)}
  await p.screenshot({path:`after${W}.png`});
  // sign out
  await p.getByRole('button',{name:'Account'}).first().click(); await p.waitForTimeout(800);
  await p.getByRole('button',{name:'Sign out'}).click(); await p.waitForTimeout(1500);
  console.log('after signout title:',await p.title());
  console.log(errs.join('\n'));
  await ctx.close();
 }
 await b.close();
})();
