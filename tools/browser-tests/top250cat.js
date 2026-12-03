// Top 250 = port of vv-fixed Top 250 (mocked TMDB): title types, All/BL/GL, romance only, filters, sort, requests.
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1280,height:900}}); const p=await ctx.newPage();
 await ctx.request.post('http://localhost:3111/api/login',{data:{username:'tester',password:'testpass123'}});
 const errs=[],reqs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.message));
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
 const mk=(id,name,v,pop)=>({id,title:name,name,poster_path:'/p'+id+'.jpg',release_date:'2020-01-01',first_air_date:'2020-01-01',vote_average:v,vote_count:900,popularity:pop||1});
 await p.route(/^https?:\/\/(?!localhost)/,r=>{const u=r.request().url(); const j=(o)=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(o)});
  if(/themoviedb\.org|tmdb\.org/.test(u)){
   const q=new URL(u).searchParams;
   if(/genre\/movie/.test(u)) return j({genres:[{id:28,name:'Action'},{id:10749,name:'Romance'},{id:18,name:'Drama'}]});
   if(/genre\/tv/.test(u)) return j({genres:[{id:10759,name:'Action & Adventure'},{id:18,name:'Drama'}]});
   if(/search\/keyword/.test(u)){const s=q.get('query'); if(/boys|yaoi|^bl$/.test(s)) return j({results:[{id:9001,name:"boys' love"},{id:9009,name:'boys band'}]}); if(/girls|yuri/.test(s)) return j({results:[{id:9002,name:"girls' love"}]}); return j({results:[]})}
   if(/discover/.test(u)){reqs.push(u); const pg=+q.get('page'); const tv=/discover\/tv/.test(u); if(pg>1) return j({page:pg,total_pages:13,results:[]}); return j({page:1,total_pages:13,results:tv?[mk(2001,'Zeta TV',8.5)]:[mk(1001,'Beta',9.0,5),mk(1002,'Alpha',8.0,50)]})}
   return j({results:[]})}
  if(/wsrv|image\.tmdb/.test(u)) return r.fulfill({contentType:'image/png',body:png}); r.abort()});
 await p.goto('http://localhost:3111/top-250',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(2500);
 const c=p.getByText('Continue to Cinecat'); if(await c.count()){await c.click(); await p.waitForTimeout(800)}
 const names=async()=>p.$$eval('.vs-cn',e=>e.map(x=>x.innerText));
 const last=(re)=>reqs.filter(u=>re.test(u)).pop()||'';
 const ok=[];const t=(n,v)=>{ok.push(v);console.log(v?'ok  ':'FAIL',n)};
 t('type chips',(await p.$$eval('[data-t]',e=>e.map(x=>x.innerText))).join()==='Movies,TV series');
 t('category chips',(await p.$$eval('[data-c]',e=>e.map(x=>x.innerText))).join()==="All,BL (Boys' Love),GL (Girls' Love)");
 t('filters present',(await p.$$eval('[data-k]',e=>e.map(x=>x.dataset.k))).join()==='sort,dir,genre,lang,country,y1,y2,votes,rom');
 t('all: rank order',(await names()).join()==='Beta,Alpha');
 t('all: votes>=300, no keywords',/vote_count\.gte=300/.test(last(/discover\/movie/))&&!/with_keywords/.test(last(/discover\/movie/))&&!/10749/.test(last(/discover\/movie/)));
 await p.selectOption('[data-k=sort]','title'); await p.waitForTimeout(800); t('sort title desc (as vv)',(await names()).join()==='Beta,Alpha');
 await p.selectOption('[data-k=dir]','asc'); await p.waitForTimeout(800); t('sort title asc',(await names()).join()==='Alpha,Beta');
 await p.selectOption('[data-k=dir]','desc'); await p.selectOption('[data-k=sort]','rank'); await p.waitForTimeout(500);
 await p.click('[data-t=tv]'); await p.waitForTimeout(1200); t('both types merged',(await names()).join()==='Beta,Zeta TV,Alpha'||(await names()).length===3);
 t('genre list shrinks to shared (no Romance)',!(await p.$$eval('#tp-g option',e=>e.map(x=>x.value))).includes('Romance'));
 await p.click('[data-t=movie]'); await p.waitForTimeout(1000);
 t('only TV now',(await names()).join()==='Zeta TV');
 await p.click('[data-t=movie]'); await p.click('[data-t=tv]'); await p.waitForTimeout(1000);
 await p.click('[data-c=bl]'); await p.waitForTimeout(1500);
 const bl=last(/discover\/movie/); t('bl: keywords + exclude gl + romance + votes 20',/with_keywords=9001/.test(bl)&&/without_keywords=9002/.test(bl)&&/with_genres=10749/.test(bl)&&/vote_count\.gte=20/.test(bl));
 await p.uncheck('[data-k=rom]'); await p.waitForTimeout(1200); t('romance off',!/10749/.test(last(/discover\/movie/)));
 await p.click('[data-c=gl]'); await p.waitForTimeout(1200); const gl=last(/discover\/movie/); t('gl: keywords 9002 exclude 9001',/with_keywords=9002/.test(gl)&&/without_keywords=9001/.test(gl));
 await p.click('[data-c=all]'); await p.fill('[data-k=y1]','2000'); await p.press('[data-k=y1]','Tab'); await p.selectOption('[data-k=lang]','ko'); await p.selectOption('[data-k=country]','KR'); await p.fill('[data-k=votes]','1000'); await p.press('[data-k=votes]','Tab'); await p.waitForTimeout(1500);
 const f=last(/discover\/movie/); t('year/lang/country/votes in request',/primary_release_date\.gte=2000-01-01/.test(f)&&/with_original_language=ko/.test(f)&&/with_origin_country=KR/.test(f)&&/vote_count\.gte=1000/.test(f));
 await p.screenshot({path:'top250cat.png'});
 console.log(ok.every(Boolean)&&!errs.length?'PASS':'FAIL',errs.join('|')); await b.close();
})();
