const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:390,height:800}}); const p=await ctx.newPage();
 await ctx.request.post('http://localhost:3111/api/login',{data:{username:'tester',password:'testpass123'}});
 for(const [t,id,wl,wd,ti] of [['movie',11,1,0,'Alpha'],['movie',12,1,0,'Beta'],['tv',13,0,1,'Gamma'],['tv',14,1,0,'Delta']]) await ctx.request.post('http://localhost:3111/api/my/'+t+'/'+id,{data:{title:ti,poster:'/x'+id+'.jpg',watchlist:wl,watched:wd}});
 const errs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.message));
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
 const item=(i)=>({id:100+i,title:'Movie '+i,name:'Show '+i,poster_path:'/p'+i+'.jpg',backdrop_path:'/b'+i+'.jpg',overview:'x',vote_average:9-i/50,vote_count:5000,release_date:(1990+i%30)+'-01-01',first_air_date:(1990+i%30)+'-01-01',original_language:['en','ja','ko','fr'][i%4],genre_ids:[18,35],popularity:10});
 await p.route(/^https?:\/\/(?!localhost)/,r=>{const u=r.request().url(); const j=(o)=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(o)});
  if(/themoviedb\.org|tmdb\.org/.test(u)){ if(/genre/.test(u)) return j({genres:[{id:18,name:'Drama'},{id:35,name:'Comedy'}]}); if(/keywords/.test(u)) return j({keywords:[],results:[]});
   const pg=+(new URL(u).searchParams.get('page')||1); return j({page:pg,total_pages:13,results:Array.from({length:20},(_,i)=>item((pg-1)*20+i))})}
  if(/wsrv|image\.tmdb/.test(u)) return r.fulfill({contentType:'image/png',body:png}); r.abort()});
 const go=async(u)=>{await p.goto('http://localhost:3111'+u,{waitUntil:'domcontentloaded'}); await p.waitForTimeout(2500); const c=p.getByText('Continue to Cinecat'); if(await c.count()){await c.click(); await p.waitForTimeout(800)}};
 await go('/my-list'); await p.screenshot({path:'ph_mylist.png'});
 await go('/top-250'); await p.screenshot({path:'ph_top.png'});
 console.log('hscroll my/top page:',await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
 await p.getByRole('button',{name:'Account'}).first().click(); await p.waitForTimeout(900); await p.screenshot({path:'ph_acct.png'});
 await p.keyboard.press('Escape'); await p.waitForTimeout(500);
 await p.getByRole('button',{name:/Close menu|Menu/}).first().click({force:true}).catch(()=>{});
 console.log(errs.join('\n')); await b.close();
})();
