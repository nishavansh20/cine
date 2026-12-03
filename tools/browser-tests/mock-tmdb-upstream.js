// Mock TMDB upstream for genres.js: node mock-tmdb-upstream.js (port 3998), then start the app with UP=http://localhost:3998 (srv.sh passes it as TMDB_UPSTREAM).
const h=require('http');
const mk=id=>({id,title:'G'+id,name:'G'+id,poster_path:'/p'+id+'.jpg',backdrop_path:'/b'+id+'.jpg',release_date:'2020-01-01',first_air_date:'2020-01-01',vote_average:7,vote_count:900,genre_ids:[16],original_language:'en',popularity:5,overview:'x'});
h.createServer((q,r)=>{console.log('UP',q.url);r.writeHead(200,{'content-type':'application/json'});
 if(/genre\/(movie|tv)\/list/.test(q.url)) return r.end(JSON.stringify({genres:[{id:28,name:'Action'},{id:16,name:'Animation'},{id:35,name:'Comedy'}]}));
 const g=/with_genres=(\d+)/.exec(q.url);const base=g?+g[1]*100:100;
 r.end(JSON.stringify({page:1,total_pages:3,total_results:60,results:Array.from({length:20},(_,i)=>mk(base+i))}))}).listen(3998);
