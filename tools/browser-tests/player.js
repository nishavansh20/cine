// Player completion of a movie (>90%) writes Watched to My List; shows and <90% do not.
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1280,height:800}}); const p=await ctx.newPage();
 const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
 await p.goto('http://localhost:3111/top-250',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(800);
 await p.fill('#u','tester'); await p.fill('#p','testpass123'); await p.keyboard.press('Enter'); await p.waitForTimeout(3000);
 const get=(t,i)=>p.evaluate(async([t,i])=>{const r=await fetch('/api/my/'+t+'/'+i);return r.ok?r.json():null},[t,i]);
 const run=(m)=>p.evaluate(async(m)=>{const s=await import('/_app/immutable/chunks/C3Ofsrdw.js');s.s(m);await new Promise(r=>setTimeout(r,700));},m);
 const poster='https://image.tmdb.org/t/p/w500/p777.jpg';
 await run({meta:{tmdbId:777,type:'movie',title:'Mov',releaseYear:2020,poster},progress:{duration:100,watched:50}});
 console.log('50%   ',JSON.stringify(await get('movie',777)));
 await run({meta:{tmdbId:777,type:'movie',title:'Mov',releaseYear:2020,poster},progress:{duration:100,watched:95}});
 const r=await get('movie',777); console.log('95%   ',JSON.stringify(r));
 await run({meta:{tmdbId:888,type:'show',title:'Ser',releaseYear:2020,poster,episode:{tmdbId:1,number:1,title:'e'},season:{tmdbId:2,number:1,title:'s'}},progress:{duration:100,watched:95}});
 console.log('show  ',JSON.stringify(await get('tv',888)));
 console.log(r&&r.watched===1&&r.poster==='/p777.jpg'?'PASS':'FAIL', errs.join('|'));
 await b.close();
})();
