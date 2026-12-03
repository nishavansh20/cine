const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1280,height:800}});
 const errs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text().slice(0,1200))});
 await p.route(/^https?:\/\/(?!localhost)/,r=>{const u=r.request().url(); if(/api\.themoviedb\.org/.test(u)){return r.fulfill({contentType:'application/json',body:JSON.stringify({page:1,total_pages:1,results:[{id:1,title:'Test Movie',name:'Test',poster_path:'/a.jpg',vote_average:8.1,release_date:'2001-01-01',original_language:'en',genre_ids:[18]}],genres:[{id:18,name:'Drama'}]})})} r.abort()});
 await p.goto('http://localhost:3111/',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(4000);
 await p.screenshot({path:'../t/home.png'});
 console.log('title',await p.title());
 console.log(errs.slice(0,15).join('\n'));
 await b.close();
})();
