const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1280,height:800}}); const p=await ctx.newPage();
 await ctx.request.post('http://localhost:3111/api/login',{data:{username:'tester',password:'testpass123'}});
 const errs=[]; let mid=null;
 p.on('request',q=>{const m=/\/api\/my\/movie\/(\d+)$/.exec(q.url()); if(m&&q.method()==='GET')mid=m[1]});
 p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); p.on('console',m=>{const t=m.text(); if(m.type()==='error'&&!/ERR_FAILED|401/.test(t))errs.push('C '+t.slice(0,300))});
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
 let seq=0; const urlBase={};
 const mk=(id)=>({id,title:'Mock Movie '+id,original_title:'Mock Movie '+id,overview:'A mock overview.',poster_path:'/p'+id+'.jpg',backdrop_path:'/b'+id+'.jpg',release_date:'2020-01-01',vote_average:7.5,vote_count:900,genre_ids:[18],original_language:'en',popularity:50,adult:false,video:false});
 await p.route(/^https?:\/\/(?!localhost)/,r=>{const u=r.request().url(); const j=(o)=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(o)});
  if(/themoviedb\.org|tmdb\.org/.test(u)){
   if(/\/genre\//.test(u)) return j({genres:[{id:18,name:'Drama'}]});
   if(/\/videos/.test(u)) return j({results:[]});
   if(/\/credits/.test(u)) return j({cast:[],crew:[]});
   const m=/\/3\/(movie|tv)\/(\d+)(\?|$|\/)/.exec(u);
   const sub=/\/(similar|recommendations)/.test(u);
   if(m&&!sub){return j({...mk(+m[2]),genres:[{id:18,name:'Drama'}],runtime:110,status:'Released',tagline:'t',production_companies:[],credits:{cast:[],crew:[]},videos:{results:[]},images:{logos:[],backdrops:[],posters:[]},similar:{results:[]},recommendations:{results:[]},release_dates:{results:[]},external_ids:{imdb_id:'tt1'},keywords:{keywords:[]}})}
   const key=u.replace(/page=\d+/,''); if(!(key in urlBase)) urlBase[key]=++seq*100;
   return j({page:1,total_pages:3,total_results:60,results:Array.from({length:20},(_,i)=>mk(urlBase[key]+i))});}
  if(/wsrv|image\.tmdb/.test(u)) return r.fulfill({contentType:'image/png',body:png}); r.abort()});
 await p.goto('http://localhost:3111/',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(3500);
 const c=p.getByText('Continue to Cinecat'); if(await c.count()){await c.click(); await p.waitForTimeout(1500)}
 await p.getByText('More Info').first().click(); await p.waitForTimeout(2000);
 console.log('movie id',mid);
 const st=async(tag)=>{const r=await p.evaluate(async(id)=>{const x=await fetch('/api/my/movie/'+id);const j=await x.json();return {wl:j.watchlist,wd:j.watched,has:!!j.tmdb_id}},mid);console.log(tag.padEnd(34),JSON.stringify(r));};
 const btnTxt=async()=>(await p.$$eval('[role=dialog] button, dialog button',bs=>bs.map(b=>b.innerText.trim()).filter(t=>/wishlist|watched/i.test(t)))).join(' | ');
 await st('initial'); console.log('  buttons:',await btnTxt());
 await p.getByRole('button',{name:/^Wishlist$/}).click(); await p.waitForTimeout(1000); await st('1 click Wishlist'); console.log('  buttons:',await btnTxt());
 await p.getByRole('button',{name:/Mark as watched/}).click(); await p.waitForTimeout(1200); await st('2 click Watched (wl was on)'); console.log('  buttons:',await btnTxt());
 await p.screenshot({path:'trans_watched.png'});
 await p.getByRole('button',{name:/^Wishlist$/}).click(); await p.waitForTimeout(1000); await st('3 click Wishlist (watched on)'); console.log('  buttons:',await btnTxt());
 await p.getByRole('button',{name:/Remove from wishlist/}).click(); await p.waitForTimeout(1000); await st('4 click Wishlist again (remove)'); console.log('  buttons:',await btnTxt());
 await p.getByRole('button',{name:/Mark as watched/}).click(); await p.waitForTimeout(1000); await st('5 click Watched'); console.log('  buttons:',await btnTxt());
 await p.getByRole('button',{name:/Mark as unwatched|Unwatch|Watched/}).first().click().catch(e=>console.log('no unwatch btn')); await p.waitForTimeout(1000); await st('6 click Watched again (remove)'); console.log('  buttons:',await btnTxt());
 console.log(errs.slice(0,6).join('\n'));
 await b.close();
})();
