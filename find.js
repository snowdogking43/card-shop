'use strict';
// Finds cards in the saved list of every Magic card. One search can hold the name, the set, the set code and the card
// number in any order: "arcane signet fallout", "pip 0224", "kodamas reach". There is no screen and no storage in here,
// so tests/find.js can run the whole list through it.
const findCard=(()=>{
// "Kodama's" and "kodamas", "Lim-Dûl" and "lim dul", "Æther" and "aether" read the same.
const words=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f’‘'`´]/g,'').toLowerCase().replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/ø/g,'o').replace(/ß/g,'ss').replace(/[^a-z0-9]+/g,' ').trim();
const glue=s=>s.replace(/ /g,'');
// Cards print their number as 0224 or 224/361. The list has 224.
const bare=w=>w.replace(/^0+(?=\d)/,'');
const split=q=>words(String(q??'').replace(/(\d)\s*\/\s*\d+/g,'$1')).split(' ').filter(Boolean);
// Words people add that are in no name or set. They only count when leaving them in finds something.
const EXTRA=new Set('a an and by card cards deck edition etched foil foils for from holo in is magic mtg my non nonfoil normal number of on or promo regular set surge the to version with'.split(' '));
const less=ws=>ws.filter(w=>!EXTRA.has(w));
// The corner of a card also shows its rarity and language: "C 0224 PIP EN".
const CORNER=new Set('c u r m t l s p b en sp es fr de it pt jp ja kr ko ru cs ct zhs zht ph'.split(' '));
// 3 = this number, 1 = a number that starts like it, 0 = neither. "227★" is 227, and "BLC-127" is 127 or blc127.
function sameNum(n,w){w=bare(w);const l=words(n).split(' ').map(bare);if(l.includes(w)||l.join('')===w)return 3;if(/^\d+$/.test(w)&&parseInt(l[l.length-1],10)===+w)return 3;return/\d/.test(w)&&l.some(x=>x.startsWith(w))?1:0}

// row: id, name, set, number, ..., [10] date (0 = same as its set), ..., [15] the name printed on it when that differs
function index(rows,sets){
 const m=new Map,size={},when=r=>r[10]||sets[r[2]]?.[1]||'';
 const put=(key,name,r,of)=>{let e=m.get(key);if(!e){const k=words(name);m.set(key,e={name,of,k,g:glue(k),rows:[]})}e.rows.push(r)};
 const one=n=>{const p=n.split(' // ');return p.length===2&&p[0]===p[1]?p[0]:n};// "Sol Ring // Sol Ring" is a Sol Ring
 for(const r of rows){size[r[2]]=(size[r[2]]||0)+1;const n=one(r[1]);put(n,n,r);if(r[15])put(r[15]+'\n'+n,r[15],r,n)}
 for(const e of m.values())if(e.rows.length>1)e.rows.sort((a,b)=>{const x=when(a),y=when(b);return x<y?1:x>y?-1:0});
 return{rows,names:[...m.values()],sets:Object.entries(sets).map(([code,[name,date]])=>{const k=words(name);return{code,name,date,k,g:glue(k),size:size[code]||0}})}}

// 0 = the whole name, 1 = how it starts, 2 = whole words from it, 3 = somewhere inside it
function rank(e,ws){const j=ws.join(' ');if(e.k===j||e.g===glue(j)||e.name.includes(' // ')&&words(e.name.split(' // ')[0])===j)return 0;return e.k.startsWith(j)?1:ws.every(w=>(' '+e.k).includes(' '+w))?2:3}
const best=(a,b)=>a.rank-b.rank||a.rest.length-b.rest.length||a.name.length-b.name.length||(a.name<b.name?-1:1);
const inSet=(s,w)=>s.code===w||(w.length>1?s.g.includes(w):(' '+s.k).includes(' '+w));

// A set code with a number is one exact card, so it goes before everything else. Cards from The List keep the code and
// number they had first: "mkm 167" also finds number MKM-167 of The List (plst).
function corner(cat,ws){
 const l=less(ws).filter(w=>!CORNER.has(w)),tries=[];if(l.length>1&&l.length<5)l.forEach((w,i)=>tries.push([w,l.filter((x,k)=>k!==i).map(bare)]));
 if(l.length===1){const m=l[0].match(/^([a-z0-9]{2,5}[a-z])(\d+[a-z]?)$/);if(m)tries.push([m[1],[bare(m[2])]])}
 for(const[code,rest]of tries){const n=rest.join(''),d=rest.map(x=>x.match(/\d+/)?.[0]).filter(Boolean);if(!d.length||!cat.sets.some(s=>s.code===code))continue;
  const rows=cat.rows.filter(r=>(r[2]===code||r[2]==='plst')&&d.every(x=>r[3].includes(x))&&(r[2]===code?sameNum(r[3],n)===3:glue(words(r[3]))===code+n));if(rows.length)return rows}
 return null}

function look(cat,ws){
 const n=ws.length,full=(1<<n)-1,cards=[],part=[],bySet=new Map,digits=ws.map((w,i)=>/\d/.test(w)?i:-1).filter(i=>i>=0);let some=0;
 for(const s of cat.sets){let b=0;for(let i=0;i<n;i++)if(inSet(s,ws[i]))b|=1<<i;if(b){bySet.set(s.code,b);some|=b}}
 for(const i of digits)some|=1<<i;
 // A word that is in no set and has no digits can only be in the name, so those are checked first.
 const must=ws.map((w,i)=>i).filter(i=>!(some>>i&1)),may=ws.map((w,i)=>i).filter(i=>some>>i&1);
 names:for(const e of cat.names){let b=0;for(const i of must){if(!e.g.includes(ws[i]))continue names;b|=1<<i}for(const i of may)if(e.g.includes(ws[i]))b|=1<<i;
  if(b===full)cards.push({name:e.name,of:e.of,rows:e.rows,all:e.rows,rest:[],rank:rank(e,ws)});else if(b&&!(full&~b&~some))part.push([e,b])}
 // When no name holds every word, the other words may be the set or the number.
 const full0=cards.length;
 // When it's the whole name of a card, it comes along even so: "overload invasion" is Overload from Invasion, and
 // "weatherlight the list" is Weatherlight, although "the" is also inside that name.
 const bits=l=>ws.reduce((t,w,i)=>l(w)?t|1<<i:t,0),add=(e,b,fit)=>{
  const rows=e.rows.filter(r=>{let x=b|(bySet.get(r[2])||0);for(const i of digits)if(!(x>>i&1)&&sameNum(r[3],ws[i]))x|=1<<i;return x===full});
  if(rows.length)cards.push({name:e.name,of:e.of,rows,all:e.rows,rest:ws.filter((w,i)=>!(b>>i&1)),rank:fit});return rows.length};
 for(const[e,b]of part){const k=' '+e.k+' ',whole=bits(w=>k.includes(' '+w+' '));if(whole&&!rank(e,ws.filter((w,i)=>whole>>i&1))&&add(e,whole,0))continue;
  const fit=rank(e,ws.filter((w,i)=>b>>i&1));if(!full0||!fit)add(e,b,fit)}
 const sets=glue(ws.join('')).length<3?[]:cat.sets.filter(s=>(bySet.get(s.code)||0)===full).sort((a,b)=>{const j=ws.join(' '),x=s=>s.code===j||s.g===glue(j)?0:s.k.startsWith(j)?1:2;return x(a)-x(b)||(a.date<b.date?1:-1)});
 return{cards:cards.sort(best),sets}}

// What the typed words could mean: {exact: [rows]} for a code and number, else {cards, sets}.
function search(cat,q){
 const ws=split(q).slice(0,30),none={cards:[],sets:[]};
 if(!ws.length){const raw=String(q??'').trim().toLowerCase();return raw?{cards:cat.names.filter(e=>!e.k&&e.name.toLowerCase()===raw).map(e=>({name:e.name,of:e.of,rows:e.rows,all:e.rows,rest:[],rank:0})),sets:[]}:none}
 const exact=corner(cat,ws);if(exact)return{...none,exact};
 // One letter fits thousands of names. Only a card called exactly that is worth showing.
 if(glue(ws.join('')).length<2)return{cards:cat.names.filter(e=>e.k===ws[0]).map(e=>({name:e.name,of:e.of,rows:e.rows,all:e.rows,rest:[],rank:0})),sets:[]};
 const r=look(cat,ws),l=less(ws);
 return r.cards.length||r.sets.length||!l.length||l.length===ws.length?r:look(cat,l)}

// Names that look like what was typed, for spelling slips: "rystic study", "arcane signit fallout".
// Compares pairs of letters, word by word, and once with the spaces taken out.
const pairs=w=>{const m=new Map,t='<'+w+'>';for(let i=1;i<t.length;i++){const p=t[i-1]+t[i];m.set(p,(m.get(p)||0)+1)}return m};
function alike(have,n,w){let hit=0;const t='<'+w+'>',used=new Map;for(let i=1;i<t.length;i++){const p=t[i-1]+t[i],h=have.get(p);if(h){const u=used.get(p)||0;if(u<h){hit++;used.set(p,u+1)}}}return 2*hit/(n+t.length-1)}
function near(cat,q,most=8){
 let ws=less(split(q));if(!ws.length)ws=split(q);const g=ws.join('');if(g.length<4||/^\d+$/.test(g))return[];
 if(!cat.vocab){const v=new Map;for(const e of cat.names)e.w=e.k.split(' ').map(w=>{let i=v.get(w);if(i==null)v.set(w,i=v.size);return i});cat.vocab=[...v.keys()]}
 const S=ws.map(w=>{const have=pairs(w),a=new Float32Array(cat.vocab.length);cat.vocab.forEach((v,i)=>{a[i]=v===w?1:Math.abs(v.length-w.length)>4&&!v.startsWith(w)?0:alike(have,w.length+1,v)});return a}),whole=pairs(g),out=[];
 for(const e of cat.names){let t=0;for(const a of S){let m=0;for(const i of e.w)if(a[i]>m)m=a[i];t+=m}
  const s=Math.max(t/S.length-.012*Math.max(0,e.w.length-ws.length),e.g.length>3?alike(whole,g.length+1,e.g):0)-(e.of?.01:0);if(s>.5)out.push([s,e])}
 const top=out.sort((a,b)=>b[0]-a[0]||a[1].name.length-b[1].name.length).slice(0,most),lead=top[0]?.[0]||0,by=new Map(cat.sets.map(s=>[s.code,s]));
 return top.filter(x=>x[0]>lead-.22).map(([s,e])=>{const mine=[...new Set(e.rows.map(r=>by.get(r[2])))],rest=[];ws.forEach((w,i)=>{if(e.w.some(v=>S[i][v]>.55))return;if(mine.some(s=>inSet(s,w))||e.rows.some(r=>sameNum(r[3],w)===3))return void rest.push(w);let m=.6,hit='';const have=pairs(w);for(const s of mine)for(const v of s.k.split(' ')){const a=alike(have,w.length+1,v);if(a>m){m=a;hit=v}}if(hit)rest.push(hit)});return{name:e.name,of:e.of,rows:e.rows,all:e.rows,rest,rank:9}})}

// Does one printing fit the words in the narrowing box? Higher fits better, 0 doesn't fit.
function fits(c,ws,byName){
 const s={code:c.set,k:words(c.set_name)};s.g=glue(s.k);const nm=byName?glue(words(c.name+' '+(c.aka||''))):'';let t=1;
 for(const w of ws){const n=sameNum(c.collector_number,w);if(n===3)t+=2;else if(!(inSet(s,w)||c.set.startsWith(w)||nm&&nm.includes(w)||n))return 0}
 return t}
return{words,glue,split,less,index,search,near,fits,sameNum}})();
if(typeof module==='object')module.exports=findCard;
