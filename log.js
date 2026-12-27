'use strict';
// Reads a quick note such as "sold 2 star trek packs for 10" and works out what happened.
// Nothing is saved here. The form shows what was understood, and the seller can change it before saving.
//
// readNote(text, shop) gives back:
//   kind    sold, bought, trade, opened, won, or '' when it can't tell
//   cents   money that changed hands, or null when the note doesn't say
//   parts   how many amounts were added up to get there
//   dir     1 money came in, -1 money went out, 0 can't tell (trades only)
//   listed  true when the amount is the seller's own listed price, because the note named no amount
//   at      the day it happened, or null for now
//   who     id of a buyer the note names, or ''
//   out     things leaving the shop:  [{n, k:'i'|'b', name, ids:[best match first]}]
//   packs   sealed packs coming in:   [{n, name, what, ids}]
//   got     cards coming in:          [{n, name, known}]
const readNote=(()=>{
const plain=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’'`]/g,'');
const kept=new Map,squash=s=>{let k=kept.get(s);if(k==null){k=plain(s).replace(/[^a-z0-9]+/g,'');if(kept.size>6e4)kept.clear();kept.set(s,k)}return k};
const noThe=s=>s.replace(/^the(?=.{4})/,'');
const set=s=>new Set(s.split(' '));

const UNIT={a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,couple:2,dozen:12,hundred:100};
const TENS={twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
const VERBS=[
 ['trade',set('trade traded trades trading swap swapped')],
 ['opened',set('open opened opening crack cracked rip ripped')],
 ['won',set('won win')],
 ['sold',set('sold sell sells selling sale gave gifted')],
 ['bought',set('bought buy buying purchased ordered refunded refund')],
];
const WEAK=[['won',set('prize prizes')],['bought',set('paid pay spent spend cost costs fee')],['sold',set('made earned')]];
const DOLLAR=set('dollar dollars buck bucks usd'),CENT=set('cent cents c'),EACH=set('each ea apiece per piece');
const BEFORE=set('for at paid spent cost costs was charged asked made earned is total pay fee');
const PACK=set('pack packs booster boosters pk pks'),BOX=set('box boxes display displays case cases');
const COUNTED=set('card cards sleeve sleeves binder binders land lands rare rares common commons uncommon uncommons mythic mythics foil foils token tokens deck decks bundle bundles kit kits lot lots toploader toploaders commanders commander bulk player players page pages row rows single singles');
const FILL=set('the my our of some more sealed foil etched loose his her their extra another new');
const STOP=set('for at to from with the a an my our his her their of on in by off me i we he she they it is was got gave get received pulled hit total cash venmo paypal zelle app cashapp credit store dollars dollar bucks buck usd each ea apiece per piece today and plus then just also back even up away free sold bought traded trade opened won paid spent cost fee entry left now');
const MONTHS='jan feb mar apr may jun jul aug sep oct nov dec'.split(' '),DAYS='sunday monday tuesday wednesday thursday friday saturday'.split(' ');

// How many letters apart two words are. Gives up once it is more than max.
function apart(a,b,max){
 if(a===b)return 0;if(Math.abs(a.length-b.length)>max)return max+1;
 let p=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const q=[i];let low=i;for(let j=1;j<=b.length;j++){q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));low=Math.min(low,q[j])}if(low>max)return max+1;p=q}
 return p[b.length]}
const slack=n=>n<6?0:n<12?1:2;
// A typing slip is forgiven in longer names, as long as the first letter is right.
const near=(a,b,exact)=>a===b||a===b+'s'||!exact&&a[0]===b[0]&&apart(a,b,slack(b.length))<=slack(b.length);

// Takes the day out of the note, so "12/20" and "last friday" aren't read as amounts or names.
function dayIn(s,now){
 const back=n=>{const d=new Date(now);d.setHours(12,0,0,0);d.setDate(d.getDate()-n);return d.getTime()};let at=null;
 const take=(re,f)=>{if(at!=null)return;const m=s.match(re);if(!m)return;const v=f(m);if(v==null)return;at=v;s=s.replace(m[0],' ')};
 const on=(m,d,y)=>{if(m<1||m>12||d<1||d>31)return null;const t=new Date(now),yr=y?(y<100?2000+y:y):t.getFullYear(),x=new Date(yr,m-1,d,12);if(!y&&x>t)x.setFullYear(yr-1);return x>now?null:x.getTime()};
 take(/\bday before yesterday\b/,()=>back(2));take(/\b(yesterday|last night)\b/,()=>back(1));take(/\b(today|tonight|this morning|this afternoon|just now|right now)\b/,()=>0);
 take(/\b(?:on |last )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b(?! night magic)/,m=>back((new Date(now).getDay()-DAYS.indexOf(m[1])+7)%7));
 take(/\b(?:on )?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/,m=>on(+m[1],+m[2],+m[3]||0));
 take(/\b(?:on )?(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\.? (\d{1,2})(?:st|nd|rd|th)?\b/,m=>on(MONTHS.indexOf(m[1].slice(0,3))+1,+m[2],0));
 return[s,at||null]}

function cut(s){
 const out=[];
 for(const[p]of s.replace(/(\d),(?=\d{3}(?!\d))/g,'$1').matchAll(/\$\s?\d*\.?\d+|\d+(?:\.\d+)?\s?\$|\d*\.\d+|\d+(?:st|nd|rd|th|k)\b|\d+x\b|x\d+\b|\d+|[a-z][a-z0-9]*|[,;&+\n.]/g)){
  if(/^[,;&+\n.]$/.test(p)||p==='and'||p==='plus')out.push({w:p,sep:true});
  else if(/^(\d+x|x\d+)$/.test(p))out.push({w:p,n:+p.replace('x',''),count:true});
  else if(p.includes('$'))out.push({w:p,n:+p.replace(/[$\s]/g,''),money:true});
  else if(/^\d*\.\d+$/.test(p))out.push({w:p,n:+p,money:true});
  else if(/^\d+$/.test(p))out.push({w:p,n:+p});
  else{const last=out.at(-1);// "twenty five", "two hundred"
   if(last&&!last.sep&&TENS[last.w]&&UNIT[p]<10)Object.assign(last,{w:last.w+p,n:TENS[last.w]+UNIT[p]});
   else if(last&&p==='hundred'&&(last.n??UNIT[last.w])<10)Object.assign(last,{w:last.w+p,n:(last.n??UNIT[last.w])*100});
   else out.push({w:p})}}
 return out}

const packKind=s=>{const w=plain(s);return/omega/.test(w)?'omega':/pre-?release/.test(w)?'prerelease':/promo/.test(w)?/foil/.test(w)?'foilpromo':'promo':/collector/.test(w)?'collector':/jump/.test(w)?'jumpstart':/\bset\b/.test(w)?'set':/draft/.test(w)?'draft':/theme/.test(w)?'theme':/play/.test(w)?'play':''};
const RANK=['play','draft','','set','jumpstart','theme','promo','foilpromo','prerelease','collector','omega'];
const NAMED={collector:'Collector Booster',omega:'Collector Booster Omega',draft:'Draft Booster',set:'Set Booster',jumpstart:'Jumpstart Booster',theme:'Theme Booster',prerelease:'Prerelease Pack',promo:'Promo Pack',foilpromo:'Foil Promo Pack'};
// The same product however it was typed: "play", "Play Booster" and "play booster pack" are one thing, a promo pack is another.
const packKey=(name,what)=>noThe(squash(name))+'|'+(/^(play|collectors?|omega|draft|set|jumpstart|theme|pre-?release|promo|foil(?=.*promo)|boosters?|packs?|sealed|english|[^a-z0-9])*$/.test(plain(what))?packKind(what):squash(what));

function readNote(text,shop){
 const now=shop.now||Date.now(),[s,at]=dayIn(plain(text),now),T=cut(s),num=t=>t&&(t.n??UNIT[t.w]??TENS[t.w]);
 const res={kind:shop.kind||'',cents:null,dir:0,listed:false,at,who:'',out:[],packs:[],got:[]};
 const word=i=>T[i]&&!T[i].sep&&T[i].n==null?T[i].w:'',glue=(a,b)=>T.slice(a,b).filter(t=>/[a-z0-9]/.test(t.w)).map(t=>t.w).join(''),free=(a,b)=>T.slice(a,b).every(t=>!t.used),digits=(a,b)=>T[a].n!=null||T[b-1].n!=null,use=(a,b)=>T.slice(a,b).forEach(t=>t.used=true);

 // A buyer: "sold ... to riley", "riley bought ...".
 for(const p of shop.people||[]){const k=squash(p.name),len=plain(p.name).split(/[^a-z0-9]+/).filter(Boolean).length;if(!k)continue;
  for(let i=0;i+len<=T.length;i++)if(glue(i,i+len)===k&&(/^(to|with|from|by|for|gave|gifted)$/.test(word(i-1))||/^(bought|paid|got|traded|gave|took)$/.test(word(i+len)))){res.who=p.id;use(i,i+len);T[i].person=true;break}
  if(res.who)break}

 // What kind of note this is.
 let verb=-1;const scan=l=>{for(let i=0;i<T.length&&verb<0;i++)for(const[k,ws]of l)if(ws.has(word(i))){verb=i;return k}return''};
 const found=scan(VERBS)||scan(WEAK),gave=/^(gave|gifted)$/.test(word(verb));
 if(!res.kind)res.kind=found;
 const mine=/^(i|we|ive|just|me|also)$/;
 // "a guy bought ..." is a sale. "bought ..." is money spent.
 if(!shop.kind&&res.kind==='bought'&&/^(bought|purchased|paid)$/.test(word(verb))&&verb>0&&T.slice(0,verb).every(t=>!t.sep&&t.n==null)&&!T.slice(0,verb).some(t=>mine.test(t.w))){
  const subj=T.slice(0,verb),human=/^(guy|dude|someone|somebody|customer|buyer|he|she|they|kid|man|woman|lady|friend|player|person|people|girl|boy)$/;
  if(subj.some(t=>t.person||human.test(t.w))||T.slice(verb+1).length&&stockNamed(verb+1))res.kind='sold'}
 if(verb>=0)T[verb].verb=true;

 // Which way things go. Trades and opened packs have two sides: what left, then what came in.
 let split=T.length;
 if(res.kind==='trade'||res.kind==='opened'){for(let i=Math.max(0,verb+1);i<T.length;i++){const w=word(i);if(res.kind==='trade'&&w==='for'||/^(got|received|pulled|hit|getting)$/.test(w)){split=i;break}}}
 const sides=res.kind==='trade'||res.kind==='opened'?[[0,split,-1],[split,T.length,1]]:[[0,T.length,res.kind==='sold'||!res.kind?-1:1]];
 for(const[a,b,way]of sides){packsIn(a,b,way);if(way<0)stockIn(a,b);else cardsIn(a,b)}

 // The number just before a name, or "x2" just after it.
 function count(a,b){let i=a-1;while(i>=0&&FILL.has(word(i))&&!T[i].used)i--;
  if(i>=0&&!T[i].used&&!T[i].money&&num(T[i])!=null&&num(T[i])>=1&&num(T[i])%1===0&&!DOLLAR.has(word(i+1))){use(i,a);return num(T[i])}
  if(T[b]?.count){use(b,b+1);return T[b].n}
  if(T[b]&&T[b].n!=null&&!T[b].money&&word(b+1)==='for'&&num(T[b+2])!=null){use(b,b+1);return T[b].n}
  return 1}

 function packsIn(a,b,way){
  const stock=(shop.packs||[]),list=shop.list||[],names=new Map;for(const p of[...stock,...list,...(shop.sets||[]).map(name=>({name,what:''}))]){const k=noThe(squash(p.name));if(k&&!names.has(k))names.set(k,p.name)}
  const settle=(name,kind,x,y,hitN)=>{const k=noThe(squash(name)),by=l=>l.filter(p=>noThe(squash(p.name))===k&&(!kind||packKind(p.what)===kind)).sort((p,q)=>RANK.indexOf(packKind(p.what))-RANK.indexOf(packKind(q.what)));
   const n=hitN||count(x,y);use(x,y);const mineOf=by(way<0?stock.filter(p=>p.qty>0):stock),known=by(list)[0]||mineOf[0],key=known&&packKey(known.name,known.what);
   if(way<0)res.out.push({k:'b',n,name,what:known?.what||'',ids:mineOf.map(p=>p.id)});
   else res.packs.push({n,name:known?.name||name,what:known?.what||NAMED[kind]||'Play Booster',ids:mineOf.filter(p=>packKey(p.name,p.what)===key).map(p=>p.id)})};
  for(let i=a;i<b;i++){
   const w=word(i),lone=/^(collectors?|prereleases?|omegas?)$/.test(w)&&!PACK.has(word(i+1))&&(!word(i+1)||STOP.has(word(i+1)));if(T[i].used||!PACK.has(w)&&!lone)continue;
   let x=i,y=i+1;while(y<b&&PACK.has(word(y)))y++;if(BOX.has(word(y))){use(x,y+1);continue}
   while(x>a&&/^(play|collectors?|omega|draft|set|jumpstart|theme|prerelease|promo|sealed|foil)$/.test(word(x-1))&&!T[x-1].used)x--;
   const kind=packKind(T.slice(x,y).map(t=>t.w).join(' '));let hit=null;
   const tryAt=(p,q)=>{if(p<a||q>b||!free(p,q)||T.slice(p,q).some(t=>t.sep&&!/[a-z]/.test(t.w)))return;const j=noThe(glue(p,q)),ex=digits(p,q);if(j.length<3)return;for(const[k,name]of names){if(!near(j,k,ex))continue;const d=j===k?0:1;if(!hit||d<hit.d||d===hit.d&&k.length>hit.k.length)hit={d,k,name,p,q}}};
   for(let l=1;l<=8;l++)tryAt(x-l,x);
   if(!hit&&x>a+1&&T[x-1].n!=null&&!T[x-1].money&&!T[x-1].used){for(let l=1;l<=8;l++)tryAt(x-1-l,x-1);if(hit)hit.n=T[x-1].n}
   let r=y;while(r<b&&/^(of|from|the)$/.test(word(r)))r++;if(!hit)for(let l=1;l<=8;l++)tryAt(r,r+l);
   if(!hit){// Part of a name is enough: "spiderman packs", "lord of the rings packs".
    let p=x;while(p>a&&word(p-1)&&!T[p-1].used&&!T[p-1].verb&&!/^(for|at|to|from|with|my|and|plus|a|an|some|sealed)$/.test(word(p-1)))p--;let q=x,j=noThe(glue(p,q));
    if(!j){p=r;q=r;while(q<b&&word(q)&&!T[q].used&&!/^(for|at|to|with)$/.test(word(q)))q++;j=noThe(glue(p,q))}
    if(j.length>2)for(const[k,name]of names)if(k.includes(j)){hit={name,p,q};break}}
   if(hit)settle(hit.name,kind,Math.min(hit.p,x),Math.max(hit.q,y),hit.n);
   else if(way<0&&stock.length){const l=stock.filter(p=>p.qty>0&&(!kind||packKind(p.what)===kind));const n=count(x,y);use(x,y);res.out.push({k:'b',n,name:'',ids:l.map(p=>p.id),unsure:l.length!==1})}
   // "won 2 packs": the app asks which ones.
   else if(way>0&&PACK.has(w)&&word(y)!=='of'){const n=count(x,y);use(x,y);res.packs.push({n,name:'',what:'',kind,ids:[],unsure:true})}
   i=y-1}
  // "sold 2 star trek for 10": the set name alone will do for a pack in stock, unless another word says it's something else.
  if(way<0)for(const[k,name]of names)if(stock.some(p=>p.qty>0&&noThe(squash(p.name))===k))for(let l=1;l<=8;l++)for(let i=a;i+l<=b;i++)if(free(i,i+l)&&!T.slice(i,i+l).some(t=>t.verb)&&near(noThe(glue(i,i+l)),k,digits(i,i+l))&&(!word(i+l)||STOP.has(word(i+l))))settle(name,'',i,i+l)}

 function stockIn(a,b){
  const all=glue(0,T.length),group=new Map;for(const b of shop.bundles||[])group.set('b:'+squash(b.name),{k:'b',name:b.name,l:[b]});
  for(const i of shop.items||[]){const k='i:'+squash(i.name),g=group.get(k);if(g)g.l.push(i);else group.set(k,{k:'i',name:i.name,l:[i]})}
  const foil=T.some(t=>/^(foil|etched)$/.test(t.w)),best=l=>l.slice().sort((x,y)=>score(y)-score(x)).map(i=>i.id),score=i=>(i.set&&all.includes(squash(i.set))?8:0)+(i.code&&T.some(t=>t.w===i.code)?8:0)+(i.num&&T.some(t=>t.w===String(i.num).toLowerCase())?2:0)+((i.fin&&i.fin!=='nonfoil')===foil?4:0)+Math.min(1,i.qty/99);
  // Every run of words in the note, sorted by length, so each card name is only compared with runs that could fit.
  const runs=new Map;for(let i=a;i<b;i++)if(!T[i].sep&&!T[i].verb)for(let l=Math.min(9,b-i);l>0;l--){if(T[i+l-1].sep)continue;const j=glue(i,i+l);if(l===1&&STOP.has(j))continue;if(!runs.has(j.length))runs.set(j.length,[]);runs.get(j.length).push([i,i+l,j,digits(i,i+l)])}
  for(const[key,g]of[...group].sort((x,y)=>y[0].length-x[0].length)){const k=key.slice(2),face=squash(g.name.split(' // ')[0]);if(!k)continue;
   for(const name of face===k?[k]:[k,face]){const give=slack(name.length);for(let n=name.length+Math.max(1,give);n>=name.length-give;n--)for(const[i,j,t,ex]of runs.get(n)||[])if(near(t,name,ex)&&free(i,j)){const c=count(i,j);use(i,j);res.out.push({k:g.k,n:c,name:g.name,ids:best(g.l)})}}}}

 // Cards coming in are looked up among all Magic cards. One-word names must stand alone, so "bought gas" stays gas.
 function cardsIn(a,b){
  if(!shop.card)return;const add=(name,i,j,known)=>{const n=count(i,j);use(i,j);res.got.push({n,name,known})};
  const nm=j=>shop.card(j)||(j.endsWith('s')&&shop.card(j.slice(0,-1)))||'';
  for(let l=Math.min(9,b-a);l>1;l--)for(let i=a;i+l<=b;i++){if(!free(i,i+l)||T[i].sep||T[i+l-1].sep||T[i].n!=null||T.slice(i,i+l).some(t=>t.verb||t.money))continue;const c=nm(glue(i,i+l));if(c&&!(l===2&&STOP.has(word(i))))add(c,i,i+l,true)}
  for(let i=a;i<b;i++){if(!word(i)||T[i].used||T[i].verb||STOP.has(word(i)))continue;let j=i;while(j<b&&word(j)&&!T[j].used&&!STOP.has(word(j)))j++;
   if(j===i+1){const c=nm(glue(i,j));if(c)add(c,i,j,true)}
   if(!T[i].used&&res.kind==='trade'){const t=T.slice(i,j).map(t=>t.w).join(' ');if(t.length>2)add(t[0].toUpperCase()+t.slice(1),i,j,false)}i=j}}

 function stockNamed(from){const all=T.slice(from).map(t=>t.w);const has=k=>{for(let i=0;i<all.length;i++)for(let l=1;l<=8&&i+l<=all.length;l++)if(near(noThe(all.slice(i,i+l).join('')),k))return true;return false};return[...(shop.packs||[]),...(shop.items||[]),...(shop.bundles||[])].some(x=>{const k=noThe(squash(x.name));return k&&has(k)})}

 // ---- money ----
 // Each part of the note, between commas and "and", can hold one amount. Those are added up.
 const pay=[],amount=(t,i)=>CENT.has(word(i+1))&&!t.money?t.n??UNIT[t.w]:Math.round(num(t)*100);
 const thing=i=>T[i]&&(T[i].used||COUNTED.has(word(i))||PACK.has(word(i))||BOX.has(word(i)));
 let from=0;const parts=[];T.forEach((t,i)=>{if(t.sep&&!t.used){parts.push([from,i]);from=i+1}});parts.push([from,T.length]);
 for(const[a,b]of parts){let best=null;
  for(let i=a;i<b;i++){const t=T[i],v=num(t);if(t.used||t.count||v==null||t.person)continue;const next=word(i+1),prev=word(i-1),coin=DOLLAR.has(next)||CENT.has(next)&&(t.n!=null||/^(fifty|ten|twenty|five)$/.test(t.w));let p=0;
   if(t.money||coin)p=3;
   else if(t.n==null&&!(BEFORE.has(prev)&&!/^(a|an|one|couple|dozen)$/.test(t.w)))continue;
   else if(next==='for'&&num(T[i+2])!=null)p=thing(i+3)?2:0;
   else if(thing(i+1))p=0;
   else if(BEFORE.has(prev)||next==='for'||/^(cash|venmo|paypal|zelle)$/.test(next))p=2;
   else if(!next||STOP.has(next)||EACH.has(next))p=1;
   else p=.5;
   if(p&&(!best||p>=best.p))best={p,i,c:amount(t,i)}}
  if(best){let e=best.i+1;while(DOLLAR.has(word(e))||CENT.has(word(e))||/^(a|cash)$/.test(word(e)))e++;const inPart=x=>x>=a&&x<b;
   if(EACH.has(word(e))){let n=0;T.forEach((t,i)=>{if(inPart(i)&&i!==best.i&&!t.money&&(t.count||t.n!=null&&(t.used||thing(i+1)||word(i+1)==='for')||t.used&&t.n==null&&UNIT[t.w]>1))n+=num(t)});best.c*=n||1}
   pay.push(best)}}
 const sure=pay.filter(p=>p.p>=1),used=sure.length?sure:pay.slice(-1),free0=/\b(free|gift)\b/.test(s)||gave;
 if(res.kind==='opened')res.cents=0;
 else if(res.kind==='won'){const l=used.filter(p=>p.p>=2);res.cents=l.reduce((t,p)=>t+p.c,0);res.dir=-1}
 else if(res.kind==='trade'){const p=used.at(-1);res.cents=p?p.c:0;
  if(p){let v=p.i-1;while(v>=0&&v>p.i-4&&!/^(gave|paid|added|threw|got|get|pay|give)$/.test(word(v)))v--;const w=v>=0&&v>p.i-4?word(v):'';
   res.dir=/^(got|get)$/.test(w)?1:w?(/^(he|she|they|guy|dude|someone|somebody)$/.test(word(v-1))||T[v-1]?.person?1:-1):split<T.length?(p.i>split?1:-1):0;if(/^from me$/.test(word(p.i+1)+' '+word(p.i+2)))res.dir=-1}}
 else if(used.length)res.cents=used.reduce((t,p)=>t+p.c,0);
 else if(free0&&res.kind)res.cents=0;
 // Several amounts in one note mean several things, so none of them is the price of one pack.
 res.parts=used.length;
 if(res.kind==='sold')res.dir=1;if(res.kind==='bought')res.dir=-1;
 // No amount in the note: use the listed price of what was sold.
 if(res.kind==='sold'&&res.cents==null&&res.out.length){const all=[...(shop.packs||[]),...(shop.bundles||[]),...(shop.items||[])],p=res.out.map(o=>{const v=o.unsure?null:o.ids.length?all.find(x=>x.id===o.ids[0])?.price:o.k==='b'?shop.price?.(o.name,o.what):null;return v==null?NaN:v*o.n});if(p.every(x=>x>=0)){res.cents=p.reduce((a,b)=>a+b,0);res.listed=true}}
 return res}
return Object.assign(readNote,{packKind,packKey,squash,noThe,RANK})})();
if(typeof module!=='undefined')module.exports=readNote;
