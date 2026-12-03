const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1280,height:900}}); const p=await ctx.newPage();
 await ctx.request.post('http://localhost:3111/api/login',{data:{username:'tester',password:'testpass123'}});
 await ctx.request.post('http://localhost:3111/api/my/movie/11',{data:{title:'Alpha',poster:'/x11.jpg',watchlist:1,watched:0}});
 await ctx.request.post('http://localhost:3111/api/my/tv/13',{data:{title:'Gamma',poster:'/x13.jpg',watchlist:1,watched:0}});
 const errs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.message));
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
 const mk=(id)=>({id,title:'Mock '+id,name:'Mock '+id,original_title:'Mock '+id,overview:'A mock overview.',poster_path:'/p'+id+'.jpg',backdrop_path:'/b'+id+'.jpg',release_date:'2020-01-01',first_air_date:'2020-01-01',vote_average:7.5,vote_count:900,genre_ids:[18],original_language:'en',popularity:50,adult:false,video:false});
 await p.route(/^https?:\/\/(?!localhost)/,r=>{const u=r.request().url(); const j=(o)=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(o)});
  if(/themoviedb\.org|tmdb\.org/.test(u)){
   if(/genre/.test(u)) return j({genres:[{id:18,name:'Drama'}]}); if(/\/videos/.test(u)) return j({results:[]}); if(/\/credits/.test(u)) return j({cast:[],crew:[]});
   const m=/\/3\/(movie|tv)\/(\d+)(\?|$)/.exec(u);
   if(m){ const kw={keywords:[],results:[]}; return j({...mk(+m[2]),keywords:kw,origin_country:['JP'],genres:[{id:18,name:'Drama'}],runtime:110,number_of_seasons:1,seasons:[],status:'Released',production_companies:[],credits:{cast:[],crew:[]},videos:{results:[]},images:{logos:[],backdrops:[],posters:[]},similar:{results:[]},recommendations:{results:[]},external_ids:{imdb_id:'tt1'}})}
   const pg=+(new URL(u).searchParams.get('page')||1); return j({page:pg,total_pages:13,results:Array.from({length:20},(_,i)=>mk(1000+(pg-1)*20+i))})}
  if(/wsrv|image\.tmdb/.test(u)) return r.fulfill({contentType:'image/png',body:png}); r.abort()});
 const go=async(u)=>{await p.goto('http://localhost:3111'+u,{waitUntil:'domcontentloaded'}); await p.waitForTimeout(2500); const c=p.getByText('Continue to Cinecat'); if(await c.count()){await c.click(); await p.waitForTimeout(800)}};
 const dlg=async()=>(await p.$$eval('[role=dialog] button, dialog button',bs=>bs.map(b=>b.innerText.trim()).filter(Boolean))).join(' | ');
 await go('/top-250'); await p.click('[data-t=tv]'); await p.waitForTimeout(1200); await p.click('[data-t=movie]'); await p.waitForTimeout(1500);
 const id=await p.locator('.vs-card.go').first().getAttribute('data-id'); await p.locator('.vs-card.go').first().click(); await p.waitForTimeout(2000);
 const st=async(tag)=>{const r=await p.evaluate(async(id)=>{const x=await fetch('/api/my/tv/'+id);const j=await x.json();return {wl:j.watchlist,wd:j.watched,has:!!j.tmdb_id}},id);console.log(tag.padEnd(30),JSON.stringify(r),'|',await dlg());};
 const B=(n)=>p.getByRole('button',{name:n});
 await st('initial');
 await B(/^Wishlist$/).click(); await p.waitForTimeout(900); await st('1 Wishlist');
 await B(/Mark as watched/).click(); await p.waitForTimeout(900); await st('2 Watched (wl on)');
 await B(/^Wishlist$/).click(); await p.waitForTimeout(900); await st('3 Wishlist (watched on)');
 await B(/Remove from wishlist/).click(); await p.waitForTimeout(900); await st('4 Wishlist again');
 await B(/Mark as watched/).click(); await p.waitForTimeout(900); await st('5 Watched');
 await B(/Mark as unwatched/).click(); await p.waitForTimeout(900); await st('6 Watched again');
 await p.screenshot({path:'tv_modal.png'});
 console.log(errs.join('\n')); await b.close();
})();
