'use strict';
// Card Shop. Everything is kept on this device. The internet is only used for card pictures, prices and app updates.
{
const $=id=>document.getElementById(id),root=document.documentElement,API='https://api.scryfall.com',WEB=location.protocol.startsWith('http');
const[catDate='',catCount='',catBytes='']=root.dataset.cat.split('|');
try{root.dataset.look=localStorage.look||root.dataset.look}catch{}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const usd=c=>(c<0?'-':'')+'$'+(Math.abs(c)/100).toFixed(2);
const cents=v=>v===''||v==null||!isFinite(v)?null:Math.round(v*100);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const wait=ms=>new Promise(r=>setTimeout(r,ms)),sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);
const norm=findCard.words;
const ymd=(d=new Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const FIN={nonfoil:'Regular',foil:'Foil',etched:'Etched'},COND=['Near mint','Lightly played','Moderately played','Heavily played','Damaged'],PAY=['Cash','Cash App','Venmo','PayPal','Zelle','Trade','Other'];
const LOOKS=[['meadow','Wildflower meadow'],['blossom','Cherry blossom'],['sunflower','Sunflower field'],['pond','Lily pond'],['moon','Moonlit garden (dark)']];
const FLOWERS=[['poppy','Poppies'],['fern','Ferns'],['cornflower','Cornflowers'],['sunflower','Sunflowers'],['rose','Roses'],['daisy','Daisies'],['lily','Water lilies'],['cherry','Cherry blossom'],['moon','Moonflowers']];
const CLOTH=[['','Match flower'],['#2c6a43','Green'],['#17585c','Teal'],['#27497a','Blue'],['#4d3a7c','Purple'],['#8a2f4a','Berry'],['#943a22','Rust'],['#73482c','Brown'],['#3a3f46','Charcoal']];
const fresh=()=>({v:1,rev:0,shop:'Your card shop',tag:'',theme:'',logo:'',scene:'',ownScene:false,pin:'',next:101,items:[],binders:[{id:'b1',name:'Main binder',cols:3,rows:3,flower:'poppy'},{id:'b2',name:'Lands',cols:3,rows:3,flower:'fern'}],deals:[],bundles:[],look:[],draft:[],intake:[],trades:[],rates:{trade:70,cash:50},people:[],orders:[],loyal:{need:100,worth:500},log:[],pack:{floor:500,under:100,round:false},backup:0,checked:0});
let S=fresh(),db=null,cart={},wants=new Set(),haves=new Set(),findFor='item',warn='',prints=[],after=null;
const U={side:'seller',tab:'cards',btab:'front',pg:1,q:'',aq:'',show:60,open:false,nick:'',where:'b1',busy:'',turn:'',span:''};
const two=matchMedia('(min-width:1000px) and (orientation:landscape)'),dark=matchMedia('(prefers-color-scheme: dark)'),alone=matchMedia('(display-mode: standalone)'),installed=()=>alone.matches;

// ---- storage: everything stays on this device ----
const req=r=>new Promise((a,b)=>{r.onsuccess=()=>a(r.result);r.onerror=()=>b(r.error)});
const settled=t=>new Promise((a,b)=>{t.oncomplete=a;t.onerror=t.onabort=()=>b(t.error||new Error('could not save'))});
const kv=(m='readonly')=>db.transaction('kv',m).objectStore('kv'),pics=(m='readonly')=>db.transaction('pics',m).objectStore('pics');
async function openDB(){const r=indexedDB.open('card-shop',1);r.onupgradeneeded=()=>{r.result.createObjectStore('kv');r.result.createObjectStore('pics')};db=await req(r)}
let chain=Promise.resolve();
function save(){
 const from=S.rev++,copy=structuredClone(S);
 chain=chain.then(()=>new Promise((ok,no)=>{
  if(!db)return no(new Error('no storage'));
  const t=db.transaction('kv','readwrite'),k=t.objectStore('kv'),g=k.get('state');let stale=false;
  g.onsuccess=()=>{if(g.result&&g.result.rev!==from){stale=true;t.abort()}else k.put(copy,'state')};
  t.oncomplete=ok;t.onabort=t.onerror=()=>no(new Error(stale?'stale':'write'));
 })).catch(e=>{warn=e.message==='stale'?'This shop is open in another tab. Close the other tab, then reload this one. Changes made here are not being saved.':'Changes are NOT being saved on this device. Open the shop in Chrome, or make a backup in Settings now.';render()});
}
// One safety copy a day, kept for the last 14 days the shop was opened.
let copies=[];
const hasData=s=>s.items.length||s.orders.length||s.look.length||s.people.length||s.bundles.length||s.log?.length;
async function listCopies(){if(!db)return;const k=(await req(kv().getAllKeys())).filter(k=>String(k).startsWith('snap:')).sort().reverse();copies=k}
async function keepCopy(tail=''){if(!db||!hasData(S))return;await listCopies();const k='snap:'+ymd()+tail;if(tail||!copies.includes(k))await req(kv('readwrite').put(structuredClone(S),k));await listCopies();for(const old of copies.slice(14))await req(kv('readwrite').delete(old));await listCopies()}
let guarded=false,room='';
async function askToStay(){try{guarded=await navigator.storage.persisted()||await navigator.storage.persist();const e=await navigator.storage.estimate();const gb=n=>n>1e9?(n/1e9).toFixed(1)+' GB':Math.ceil(n/1e6)+' MB';room=`Using ${gb(e.usage)}. About ${gb(e.quota-e.usage)} free for the app.`}catch{}}

// ---- pictures ----
const urls=new Map();
async function picURL(k){if(!urls.has(k))urls.set(k,db?req(pics().get(k+':L')).then(b=>b||req(pics().get(k))).then(b=>b?URL.createObjectURL(b):catPic(k)).catch(()=>null):catPic(k));return urls.get(k)}
async function putPic(k,blob){if(!db)return;await req(pics('readwrite').put(blob,k));urls.delete(k.replace(':L',''))}
async function hasPic(k){return db?!!await req(pics().count(k)):false}
function hydrate(){document.querySelectorAll('[data-pic]').forEach(async el=>{const k=el.dataset.pic,far=el.dataset.far;el.removeAttribute('data-pic');const u=await picURL(k)||navigator.onLine&&far;if(u&&el.isConnected){const i=new Image;if(u===far)i.loading='lazy';i.decoding='sync';i.src=u;i.alt='';el.append(i)}})}
document.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.remove()},true);
// Mana symbols and set symbols come from two small symbol fonts (see symbols.js).
const TINT={w:'#f9f3cd',u:'#b3d8f2',b:'#c4bab5',r:'#f6ab8c',g:'#a6d3a6'},glyph=k=>MANA[k]?`&#x${MANA[k]};`:'';
function sym(t){const k=t.toLowerCase(),p=k.split('/'),say=`role="img" aria-label="${esc(t)}"`;
 if(p.length>1){const q=p.filter(x=>x!=='p');if(p.includes('p'))return`<i class="m" style="--a:${TINT[q[0]]||'#cfc9c3'}" ${say}>${glyph('p')}</i>`;return`<i class="m h" style="--a:${TINT[q[0]]||'#cfc9c3'};--b:${TINT[q[1]]||'#cfc9c3'}" ${say}><b>${glyph(q[0])}</b><b>${glyph(q[1])}</b></i>`}
 return glyph(k)?`<i class="m" ${TINT[k]?`style="--a:${TINT[k]}"`:''} ${say}>${glyph(k)}</i>`:`{${esc(t)}}`}
const rich=s=>esc(s).replace(/\{([^{}\s]+)\}/g,(m,t)=>sym(t));
const setMark=c=>SETS[c]?`<i class="ss" aria-hidden="true">&#x${SETS[c]};</i>`:'';
const kindOf=i=>(i.text||'').split('\n')[0];
const faceFlower=i=>/\bLand\b/.test(kindOf(i))?'sunflower':(i.colors||'').length>1?'rose':({W:'daisy',U:'cornflower',B:'moon',R:'poppy',G:'fern'})[i.colors]||'lily';
const face=i=>`<span class="face" data-flower="${faceFlower(i)}"><b><span>${esc(i.name||'Card')}</span>${i.mana?`<span class="cost">${rich(i.mana)}</span>`:''}</b><span class="win"><i class="posy"></i></span>${kindOf(i)?`<em>${esc(kindOf(i))}</em>`:''}${(i.text||'').includes('\n')?`<span class="rules">${rich(i.text.slice(i.text.indexOf('\n')+1))}</span>`:''}</span>`;
const pic=(i,tag='button',act='card')=>`<${tag} class="pic" ${tag==='button'?`data-a="${act}" data-id="${i.id}"`:''} aria-label="${esc(i.name)}" ${i.pic?`data-pic="${esc(i.pic)}"`:''}>${face(i)}</${tag}>`;
const zoomPic=i=>`<div>${pic(i,'button','zoom')}<small style="text-align:center;margin-top:8px">Tap to enlarge</small></div>`;

// ---- Scryfall (only when there is internet) ----
async function api(path,opt={}){
 let r;try{r=await fetch(path.startsWith('http')?path:API+path,{...opt,headers:{Accept:'application/json',...opt.headers},signal:AbortSignal.timeout(15000)})}catch(e){throw new Error(`No connection to Scryfall. If other websites work, send Claude this: ${e.name}, ${e.message}, ${location.protocol} ${navigator.onLine?'online':'offline'}, ${navigator.userAgent.match(/(SamsungBrowser|Chrome)\/\d+/g)?.join(' ')||'other browser'}`)}
 const j=await r.json();if(!r.ok)throw new Error(j.details||'Scryfall error');return j}
const imgOf=(c,s)=>c.cat?`https://cards.scryfall.io/${s}/front/${c.id[0]}/${c.id[1]}/${c.id}.jpg`:c.image_uris?.[s]||c.card_faces?.[0]?.image_uris?.[s];
const mktOf=(c,f)=>cents(c.prices?.[{nonfoil:'usd',foil:'usd_foil',etched:'usd_etched'}[f]]);
const typeOf=c=>c.type_line||c.card_faces?.map(f=>f.type_line).filter(Boolean).join(' // ')||'';
const textOf=c=>c.cat?c.oracle_text:[typeOf(c),c.oracle_text||c.card_faces?.map(f=>f.oracle_text).join('\n//\n')].filter(Boolean).join('\n');
// The name printed on the card when it isn't the usual one, like Scrounging Deathclaw for Tarmogoyf.
const akaOf=c=>{if(c.cat)return c.aka;const of=k=>c[k]||(c.card_faces||[]).map(x=>x[k]).filter(Boolean).join(' // '),n=of('flavor_name')||of('printed_name');return/[a-z]{2}/.test(norm(n))&&norm(n)!==norm(c.name)?n:''};
const metaOf=c=>{const f=c.card_faces||[];return{mana:c.mana_cost??f.map(x=>x.mana_cost).filter(Boolean).join(' // '),colors:(c.colors||[...new Set(f.flatMap(x=>x.colors||[]))].sort()).join(''),artist:c.artist||f[0]?.artist||'',rar:c.rarity?.[0]||'',aka:akaOf(c)}};
async function grab(c){if(await hasPic(c.id+':L'))return;const u=imgOf(c,'large');if(!u)return;try{const r=await fetch(u,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw new Error('picture '+r.status);await putPic(c.id+':L',await r.blob());await req(pics('readwrite').delete(c.id))}catch(e){if(!idx.s.has(c.id)&&!idx.n.has(c.id)&&!await hasPic(c.id))throw e}}
// Gets any picture the shop's own cards are missing, as soon as there is internet.
let mending=false;const tried=new Set;
async function mend(){if(mending||!db||!navigator.onLine)return;mending=true;let bad=0;
 try{const have=new Set(await req(pics().getAllKeys())),need=[...new Set([...S.items,...S.look,...S.intake].filter(i=>i.sid&&i.pic===i.sid&&!have.has(i.sid+':L')&&!tried.has(i.sid)).map(i=>i.sid))];
  for(let k=0;k<need.length&&bad<3;k+=6){await Promise.all(need.slice(k,k+6).map(async id=>{try{await grab({cat:true,id});tried.add(id)}catch(e){if(/picture 4/.test(e.message))tried.add(id);else bad++}}));render()}}catch{}mending=false}
addEventListener('online',()=>setTimeout(mend,1500));document.addEventListener('visibilitychange',()=>{if(!document.hidden)mend()});
async function lookup(q){
 const m=q.trim().match(/^([a-z0-9]{3,6})\s+#?(\d+[a-z★]?)$/i);
 if(m){try{return[await api(`/cards/${m[1].toLowerCase()}/${encodeURIComponent(m[2])}`)]}catch(e){if(/No connection/.test(e.message))throw e}}
 const n=await api('/cards/named?fuzzy='+encodeURIComponent(q));let u=`/cards/search?q=${encodeURIComponent('!"'+n.name+'"')}&unique=prints&order=released`,out=[];
 while(u){await wait(120);const j=await api(u);out=out.concat(j.data);u=j.has_more?j.next_page:null}
 return out.filter(c=>!c.digital)}
async function refresh(quiet){
 quiet=quiet===true;const list=[...S.items,...S.look,...S.intake].filter(i=>i.sid||(i.code&&i.num));if(!list.length&&!quiet)toast('Add a card first.');if(!list.length||U.busy)return;let miss=0,noPic=0;
 try{for(let k=0;k<list.length;k+=75){
  U.busy=`Updating ${Math.min(k+75,list.length)} of ${list.length}...`;if(U.side==='seller')render();const part=list.slice(k,k+75);
  const j=await api('/cards/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:part.map(i=>i.sid?{id:i.sid}:{set:i.code.toLowerCase(),collector_number:i.num})})});
  for(const i of part){const c=j.data.find(c=>i.sid?c.id===i.sid:c.set===i.code.toLowerCase()&&c.collector_number===i.num);if(!c){miss++;continue}
   if(!i.sid&&!norm(c.name).includes(norm(i.name))){miss++;continue}
   Object.assign(i,{sid:c.id,name:c.name,set:c.set_name,code:c.set,num:c.collector_number,mkt:mktOf(c,i.fin),text:textOf(c)},metaOf(c));i.pic||=c.id;
   if(i.pic===c.id)try{await grab(c)}catch{noPic++}}
  await wait(150)}
  S.checked=Date.now();if(!quiet)toast(`Market prices updated, best art saved.${miss?` ${miss} not matched.`:''}${noPic?` ${noPic} pictures failed.`:''}`);
 }catch(e){if(!quiet)toast(e.message)}U.busy='';save();render()}

// ---- every Magic card, saved on this device ----
let cdb=null,info=null,cat=null,job=null,wake=null,want='';const idx={s:new Map,n:new Map},SIZE={s:['small','small',.0131],n:['normal','sharp',.0867]};
async function openCat(){const r=indexedDB.open('card-catalog',1);r.onupgradeneeded=()=>['meta','rows','idx','packs'].forEach(n=>r.result.createObjectStore(n));cdb=await req(r);
 const t=cdb.transaction(['meta','idx']);const a=req(t.objectStore('meta').get('info')),b=req(t.objectStore('idx').getAll()),w=req(t.objectStore('meta').get('want'));info=await a||null;(await b).forEach(addIdx);if(info&&!(info.fmt>=2))info=null;want=await w??((info&&['n','s'].find(z=>idx[z].size&&idx[z].size<info.pics))||'')}
// The picture set still on its way, so the app can offer to go on after it was closed or lost the internet.
function setWant(z){want=z;cdb.transaction('meta','readwrite').objectStore('meta').put(z,'want')}
function addIdx(e){e.ids.forEach((id,i)=>idx[e.size].set(id,[e.key,e.ends[i-1]||0,e.ends[i]]))}
async function catPic(id){if(cdb)for(const z of['n','s']){const e=idx[z].get(id);if(e){const b=await req(cdb.transaction('packs').objectStore('packs').get(e[0]));if(b)return URL.createObjectURL(b.slice(e[1],e[2],'image/jpeg'))}}return null}
const verRange=v=>IDBKeyRange.bound([v],[v,[]]);
let loading=null;
function loadCat(){return cat||!info?Promise.resolve(cat):loading||=(async()=>{const b=await req(cdb.transaction('rows').objectStore('rows').getAll(verRange(info.ver)));cat=findCard.index(b.flat(),info.sets);return cat})().finally(()=>loading=null)}
// row: id, name, set, number, cents (regular, foil, etched), finish bits, "type\nrules", has picture, date (0 = same as set), mana cost, colors, rarity, artist, name printed on it (only when that differs)
const when=r=>r[10]||info.sets[r[2]]?.[1]||'',newest=(a,b)=>{const x=when(a),y=when(b);return x<y?1:x>y?-1:0};
const money=v=>v==null?null:v/100;
const toCard=r=>({cat:true,id:r[0],name:r[1],set:r[2],set_name:info.sets[r[2]]?.[0]||r[2],collector_number:r[3],prices:{usd:money(r[4]),usd_foil:money(r[5]),usd_etched:money(r[6])},finishes:Object.keys(FIN).filter((f,i)=>r[7]&1<<i),oracle_text:r[8],mana_cost:r[11],colors:[...r[12]],rarity:r[13],artist:r[14],aka:r[15]||''});
// ---- looking up any card ----
let named=[],shown=0,mixed=false,typing=0;const PAGE=60,NAMES=24;
const suggestSoon=()=>{clearTimeout(typing);typing=setTimeout(suggest,110)};
async function suggest(){const el=$('find');if(!el||!info)return;await loadCat();if(!$('found')||$('find')!==el)return;prints=[];
 const r=findCard.search(cat,el.value);if(r.exact||r.cards.length||r.sets.length)return showHits(r);
 const l=findCard.near(cat,el.value);if(l.length)showHits({cards:l},false,true);else $('found').innerHTML=''}
const nameBtns=(a,b)=>named.slice(a,b).map((e,i)=>btn('name',esc(e.name)+(e.of?` (${esc(e.of)})`:''),'',`data-i="${a+i}"`)).join('');
// Shows what the typed words could mean. Once a single card is left, its versions show right away.
function showHits(r,enter,guess){
 if(r.exact)return showFound(r.exact.map(toCard),{mix:new Set(r.exact.map(x=>x[1])).size>1});
 named=r.cards;const sets=(r.sets||[]).slice(0,6),n=named.length;
 if(n&&!guess&&(enter&&!named[0].rank||n===1&&!sets.length))return A.name({i:0});
 $('found').innerHTML=`${guess?'<p class="deal">No card is spelled like that. Did you mean one of these?</p>':''}${n?`<div class="row" id="names" style="margin-top:12px">${nameBtns(0,NAMES)}${n>NAMES?btn('morenames',`Show ${n-NAMES} more names`,'go'):''}</div>`:''}${sets.length?`<p class="soft">Or look through a whole set:</p><div class="row">${sets.map(s=>btn('wholeset',`${setMark(s.code)}${esc(s.name)} (${s.size.toLocaleString()})`,'',`data-c="${esc(s.code)}"`)).join('')}</div>`:''}`}
// One card's versions, or with mix a list of different cards. The words in rest were typed to pick out a set or number.
function showFound(l,{title='',rest=[],rows=[],mix=false}={}){
 prints=l;mixed=mix;const by=new Map;for(const c of l){const s=by.get(c.set)||{name:c.set_name,n:0};s.n++;by.set(c.set,s)}
 const hit=new Set(rows.map(r=>r[2])),one=rest.length&&hit.size===1?[...hit][0]:'',left=one?rest.filter(w=>!findCard.fits({set:one,set_name:by.get(one).name,collector_number:''},[w])):rest;
 $('found').innerHTML=`<h3>${esc(title||l[0]?.name||'Nothing found')}</h3>${l.length>1?`<div class="f">${by.size>1&&!mix?`<label>Which set is yours from?<select id="ps"><option value="">Any set (${l.length} versions)</option>${[...by].sort((a,b)=>a[1].name.localeCompare(b[1].name)).map(([c,s])=>`<option value="${esc(c)}" ${c===one?'selected':''}>${esc(s.name)} (${s.n})</option>`).join('')}</select></label>`:''}<label>${mix?'Card name or number':by.size>1?'Or type the set or card number':'Card number'}<input id="pf" value="${esc(left.join(' '))}" autocomplete="off"></label></div><p class="soft">${mix?`${l.length.toLocaleString()} cards.`:'Match the number at the bottom of your card. Versions of the same card can have very different prices.'}</p>`:''}<p class="soft" id="nopic" hidden>Some of these pictures aren't saved on this tablet yet, so you see a drawing instead. You can save them all under <b>All cards</b> when you have Wi-Fi.</p><div class="list" id="plist"></div><div class="row" id="pmore" style="justify-content:center"></div>`;showPrints()}
function prog(t){if(job)job.text=t;document.querySelectorAll('.cprog').forEach(e=>e.textContent=t)}
async function awake(){try{wake=await navigator.wakeLock?.request('screen')}catch{}}
document.addEventListener('visibilitychange',()=>{if(job&&!document.hidden)awake()});
async function run(f,big=false){if(job)return;job={text:'Starting...',stop:false,big};if(U.side==='seller')render();awake();let m;try{m=await f()}catch(e){if(e.name==='QuotaExceededError')setWant('');m=e.name==='QuotaExceededError'?'This tablet is out of space for the app. What was saved so far is kept.':/fetch|network|connection/i.test(e.message)?'The connection dropped. What was saved is kept. Tap the button again to continue.':'Stopped: '+e.message}job=null;wake?.release?.().catch(()=>{});wake=null;if(U.side==='seller'){render();toast(m)}}
async function storeCatalog(rows,sets,date){
 if(rows.length<9e4)throw new Error('the card file was incomplete, so nothing was changed');
 prog('Saving cards...');const ver=Date.now(),old=info?.ver,clean=cdb.transaction('rows','readwrite').objectStore('rows');
 await req(old?clean.delete(IDBKeyRange.lowerBound([old,[]],true)):clean.clear());
 for(let i=0;i<rows.length;i+=5000){await req(cdb.transaction('rows','readwrite').objectStore('rows').put(rows.slice(i,i+5000),[ver,i]));await wait(0)}
 const now={fmt:3,ver,sets,count:rows.length,pics:rows.filter(r=>r[9]).length,date},t=cdb.transaction(['meta','rows'],'readwrite');t.objectStore('meta').put(now,'info');if(old)t.objectStore('rows').delete(verRange(old));await settled(t);
 info=now;cat=findCard.index(rows,sets);await fromCatalog();return`${rows.length.toLocaleString()} cards and their prices are saved on this device.`}
// Fill in prices, artist and mana cost for the shop's own cards.
async function fromCatalog(){await loadCat();if(!cat)return;const m=new Map(cat.rows.map(r=>[r[0],r])),newer=Date.parse(info.date)>S.checked;let n=0;for(const i of[...S.items,...S.look,...S.intake]){const r=m.get(i.sid);if(!r)continue;const c=toCard(r);if(newer)i.mkt=mktOf(c,i.fin);Object.assign(i,metaOf(c));n++}if(newer&&n)S.checked=Date.parse(info.date);if(n)save()}
// The card list that comes with the app (about 7 MB).
async function bundled(){
 const el=$('cards');let blob;prog('Getting the card list ready...');
 if(el)blob=await(await fetch('data:application/octet-stream;base64,'+el.textContent.trim())).blob();
 else{const r=await fetch('catalog/cards.json.gz',{cache:'no-store'});if(!r.ok)throw new Error('card list error '+r.status);const rd=r.body.getReader(),parts=[];let got=0;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;prog(`Card list: ${Math.min(99,Math.round(got/catBytes*100))}%`)}blob=new Blob(parts)}
 const h=new Uint8Array(await blob.slice(0,2).arrayBuffer());prog('Unpacking cards...');await wait(0);
 const j=await new Response(h[0]===31&&h[1]===139?blob.stream().pipeThrough(new DecompressionStream('gzip')):blob).json();
 return storeCatalog(j.cards,j.sets,catDate)}
async function getCards(){
 const b=(await api('/bulk-data')).data.find(d=>d.type==='default_cards');
 if(catDate>(info?.date||'')&&Date.parse(b.updated_at)-Date.parse(catDate)<1296e5)return bundled();
 const res=await fetch(b.jsonl_download_uri);if(!res.ok)throw new Error('Scryfall download error '+res.status);
 let got=0,buf='',last=0;const rows=[],sets={},count=new TransformStream({transform(c,k){got+=c.byteLength;k.enqueue(c)}});
 const rd=res.body.pipeThrough(count).pipeThrough(new DecompressionStream('gzip')).pipeThrough(new TextDecoderStream()).getReader();
 const take=l=>{if(!l.trim())return;const c=JSON.parse(l);if(c.digital||!c.games?.includes('paper'))return;const s=sets[c.set]||=[c.set_name,c.released_at],P=c.prices,x=metaOf(c);rows.push([c.id,c.name,c.set,c.collector_number,cents(P.usd),cents(P.usd_foil),cents(P.usd_etched),Object.keys(FIN).reduce((t,f,i)=>t|(c.finishes.includes(f)?1<<i:0),0),textOf(c),+!!imgOf(c,'small'),c.released_at===s[1]?0:c.released_at,x.mana,x.colors,x.rar,x.artist,...x.aka?[x.aka]:[]])};
 for(;;){const{done,value}=await rd.read();if(done)break;if(job.stop){rd.cancel();return'Stopped. The old card list is unchanged.'}buf+=value;const p=buf.split('\n');buf=p.pop();p.forEach(take);if(Date.now()-last>300){last=Date.now();prog(`Cards and prices: ${Math.round(got/b.compressed_size*100)}%`);await wait(0)}}
 take(buf);return storeCatalog(rows,sets,b.updated_at)}
async function getPics(z){
 setWant(z);await loadCat();const todo=cat.rows.filter(r=>r[9]&&!idx[z].has(r[0])).sort(newest),all=info.pics,none=new Set,fails=new Map;let tries=0,t0=Date.now(),gap=0;const n0=idx[z].size;
 while(todo.length&&!job.stop){
  const part=todo.slice(0,96),got=[];let k=0,miss=0;
  await Promise.all(Array.from({length:12},async()=>{while(k<part.length&&miss<12&&!job.stop){const id=part[k++][0];try{const r=await fetch(imgOf({cat:true,id},SIZE[z][0]),{signal:AbortSignal.timeout(30000),cache:'no-store'});if(r.ok){got.push([id,await r.blob()]);miss=0}else if(r.status===404)none.add(id);else miss++}catch{miss++}}}));
  if(got.length){let e=0;const rec={key:z+uid(),size:z,ids:got.map(g=>g[0]),ends:got.map(g=>e+=g[1].size)},t=cdb.transaction(['packs','idx'],'readwrite');t.objectStore('packs').put(new Blob(got.map(g=>g[1])),rec.key);t.objectStore('idx').put(rec,rec.key);await settled(t);addIdx(rec);got.forEach(g=>urls.delete(g[0]))}
  if(job.stop)break;
  // No connection: wait and try the same pictures again, for about four minutes. One that keeps failing while others work is skipped.
  const lost=miss>=12||!got.length&&miss>0;if(!lost)for(const[id]of part)if(!idx[z].has(id)&&!none.has(id)){fails.set(id,(fails.get(id)||0)+1);if(fails.get(id)>2)none.add(id)}
  todo.splice(0,part.length,...part.filter(r=>!idx[z].has(r[0])&&!none.has(r[0])));
  if(lost){gap||=Date.now();if(++tries>20)throw new Error('connection');prog('Waiting for the internet. This carries on by itself.');const on=navigator.onLine;for(let s=0;s<10&&!job.stop&&(on||!navigator.onLine);s++)await wait(1000);continue}
  if(gap){t0+=Date.now()-gap;gap=0}tries=0;
  const done=idx[z].size,min=Math.round((all-done)/((done-n0)/(Date.now()-t0))/6e4);if(done>n0)prog(`Pictures: ${done.toLocaleString()} of ${all.toLocaleString()}, about ${min>90?Math.round(min/60)+' hours':min+' minutes'} left`)}
 setWant('');return job.stop?'Paused. Your pictures so far are saved.':none.size?`Done. ${none.size} pictures could not be found.`:'Every picture is saved.'}

// ---- shop rules ----
const item=id=>S.items.find(i=>i.id===id),look=id=>S.look.find(i=>i.id===id),lookSub=i=>i.any?'Any printing':[i.set,i.num&&'#'+i.num,FIN[i.fin]].filter(Boolean).join(' · '),bundle=id=>S.bundles.find(b=>b.id===id),binder=id=>S.binders.find(b=>b.id===id);
const flowerOf=b=>b.flower||FLOWERS[Math.max(0,S.binders.indexOf(b))%FLOWERS.length][0];
const clothOf=b=>/^#[0-9a-f]{6}$/i.test(b.cloth)?`style="--cloth:${b.cloth};--cloth2:color-mix(in srgb,${b.cloth} 70%,#000)"`:'';
const openOrders=()=>S.orders.filter(o=>o.status==='open');
const held=(k,id)=>sum(openOrders(),o=>sum(o.lines.filter(l=>l.k===k&&l.id===id),l=>l.qty));
const avail=(k,id)=>Math.max(0,((k==='i'?item(id):bundle(id))?.qty||0)-held(k,id));
const sub=i=>[i.set,i.num&&'#'+i.num,FIN[i.fin],i.cond].filter(Boolean).join(' · ');
const spot=i=>i.bin==='home'?'In storage':`${binder(i.bin)?.name}, page ${i.page}, pocket ${i.slot}`;
const taken=(bin,page,slot,not)=>S.items.find(i=>i.id!==not&&i.qty>0&&i.bin===bin&&i.page===page&&i.slot===slot);
function free(bin){const b=binder(bin);for(let p=1;;p++)for(let s=1;s<=b.cols*b.rows;s++)if(!taken(bin,p,s))return{page:p,slot:s}}
function cartLines(){return Object.entries(cart).filter(([,n])=>n>0).map(([key,qty])=>{const k=key[0],id=key.slice(2),x=k==='i'?item(id):bundle(id);return x&&{k,id,qty,name:x.name,sub:k==='i'?sub(x):x.what,price:x.price,cost:x.cost??null,bin:x.bin||(x.kind==='pack'?'packs':''),spot:k==='i'?spot(x):x.kind==='pack'?'Sealed pack':'Bundle'}}).filter(Boolean)}
// A deal is for single cards, or for sealed packs when its bin is 'packs'.
const dealText=d=>{const pk=d.bin==='packs',of=n=>pk?n===1?' sealed pack':' sealed packs':'';
 if(d.type==='spend')return`${d.pct}% off when you spend ${tagUsd(d.min)}`;if(d.type==='gift')return`Spend ${tagUsd(d.min)}, get a sealed pack free${d.cap?` (packs up to ${tagUsd(d.cap)})`:''}`;
 return`${d.type==='nfor'?`Any ${d.n}${of(d.n)} for ${tagUsd(d.price)}`:`Buy ${d.n-1}${of(d.n-1)}, get the cheapest one free`}${d.bin&&!pk?' from '+(binder(d.bin)?.name||'a removed binder'):''}${d.cap?` (${pk?'packs':'cards'} up to ${tagUsd(d.cap)})`:''}`};
// Buyers stop seeing a pack deal by itself when there aren't enough packs left for it.
const forSale=b=>b.qty>0&&b.price!=null,packsOut=()=>S.bundles.filter(b=>b.kind==='pack'&&forSale(b));
const running=d=>d.on&&(d.type!=='gift'&&d.bin!=='packs'||sum(S.bundles.filter(b=>b.kind==='pack'&&forSale(b)&&(!d.cap||b.price<=d.cap)),b=>avail('b',b.id))>=(d.type==='gift'?1:d.n));
function dealOff(d,lines){
 const s=sum(lines,l=>l.qty*l.price);
 if(d.type==='spend')return{off:s>=d.min?Math.round(s*d.pct/100):0,hint:s&&s<d.min?`Spend ${usd(d.min-s)} more for ${d.pct}% off`:''};
 if(d.type==='gift'){const give=Math.max(0,...lines.filter(l=>l.bin==='packs'&&(!d.cap||l.price<=d.cap)).map(l=>l.price)),short=d.min-(s-give);return{off:short<=0?give:0,hint:!s?'':short>0?`Spend ${usd(short)} more to get a sealed pack free`:give?'':'Pick a sealed pack. It\'s free with this order.'}}
 const u=lines.filter(l=>(d.bin==='packs'||l.k==='i')&&(!d.bin||l.bin===d.bin)&&(!d.cap||l.price<=d.cap)).flatMap(l=>Array(l.qty).fill(l.price)).sort((a,b)=>b-a);
 let off=0;for(let k=0;k+d.n<=u.length;k+=d.n){const g=u.slice(k,k+d.n);off+=d.type==='nfor'?Math.max(0,sum(g,x=>x)-d.price):g[d.n-1]}
 const left=u.length%d.n;return{off,hint:left?`Add ${d.n-left} more: ${dealText(d)}`:''}}
function totals(lines){const s=sum(lines,l=>l.qty*l.price);let best=null,hint='';for(const d of S.deals.filter(running)){const r=dealOff(d,lines);if(r.off>(best?.off||0))best={name:d.name,off:r.off};hint||=r.hint}return{s,best,hint:best?'':hint,total:s-(best?.off||0)}}
const pctOf=(l,k)=>Math.round(l.mkt*S.rates[k]/100),tradeSum=k=>sum(S.draft,l=>l.qty*pctOf(l,k));
const dayOf=t=>{const d=new Date(t);return new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime()};
const packCodes=new Map;
function packCode(name){if(!info)return'';if(!packCodes.has(name)){const w=norm(name);let hit='';for(const[c,[n]]of Object.entries(info.sets)){const k=norm(n);if(k===w||k==='the '+w||'the '+k===w){hit=c;break}}packCodes.set(name,hit)}return packCodes.get(name)}

// ---- sealed packs price themselves: a set amount under market, but never below the lowest price ----
// The market prices are one small file for every Magic set. It holds nothing about this shop.
let PK={date:'',list:[],at:0};
const GH=location.hostname.match(/^([\w-]+)\.github\.io$/),PACKS=[...(GH?[`https://raw.githubusercontent.com/${GH[1]}/${location.pathname.split('/')[1]}/main/catalog/packs.json`]:[]),'catalog/packs.json'];
const autoPack=m=>{const v=m-S.pack.under;return Math.max(S.pack.floor,S.pack.round?Math.round(v/100)*100:v)};
const packOf=(name,what)=>{const k=readNote.packKey(name,what);return PK.list.find(p=>p.key===k||p.key+'play'===k)||(k.endsWith('|')&&PK.list.filter(p=>p.key.startsWith(k)).sort((a,b)=>readNote.RANK.indexOf(readNote.packKind(a.what))-readNote.RANK.indexOf(readNote.packKind(b.what)))[0])||null};
// Whether a price list entry is what was typed. Some sets call their play booster just "Booster".
const isPack=(p,name,what)=>{const k=readNote.packKey(name,what);return!!p&&(p.key===k||p.key+'play'===k)};
function pricePack(b){const p=packOf(b.name,b.what);if(PK.list.length)b.mkt=p?p.mkt:null;if(!b.own&&b.mkt!=null)b.price=autoPack(b.mkt);return b}
function pricePacks(){const was=JSON.stringify(S.bundles);S.bundles.filter(b=>b.kind==='pack').forEach(pricePack);return was!==JSON.stringify(S.bundles)}
function setPacks(j,at){PK={date:j.date,at,list:j.packs.map(([name,what,mkt])=>({name,what,mkt,key:readNote.packKey(name,what)}))}}
async function savedPacks(){const j=db&&await req(kv().get('packs'));if(j)setPacks(j,j.at)}
// Prices only change on the seller's side, never while a buyer has a pack in the cart.
async function getPacks(say){
 if(!WEB||!navigator.onLine){if(say)toast('No internet right now. The last prices are still here.');return}
 for(const u of PACKS)try{const r=await fetch(u,{cache:'no-cache',signal:AbortSignal.timeout(15000)});if(!r.ok)continue;const j=await r.json();if(!Array.isArray(j.packs)||j.packs.length<20)continue;
  if(!(Date.parse(j.date)<Date.parse(PK.date))){const at=Date.now();setPacks(j,at);if(db)await req(kv('readwrite').put({date:j.date,packs:j.packs,at},'packs'));if(U.side==='seller'&&pricePacks())save()}
  if(say)toast('Pack prices are up to date.');render();packShow();if(note){note.src='';hear()}return}catch{}
 if(say)toast('The pack prices could not be reached. The last ones are still here.')}
// Puts packs in stock. The same product is never listed twice, however its name was typed.
function stockPack(name,what,n,each){const k=readNote.packKey(name,what);let b=S.bundles.find(b=>b.kind==='pack'&&readNote.packKey(b.name,b.what)===k);
 if(!b){b={id:uid(),kind:'pack',name,what,qty:0,price:null,cost:null};S.bundles.push(b)}
 if(each!=null)b.cost=b.qty<1?each:b.cost==null?null:Math.round((b.cost*b.qty+each*n)/(b.qty+n));else if(b.qty<1)b.cost=null;b.qty+=n;return pricePack(b)}
// Puts sold stock back. A card whose pocket was filled since then gets the next free one.
function restock(k,id,n){const x=k==='i'?item(id):bundle(id);if(!x)return false;if(n>0&&k==='i'&&x.bin!=='home'&&(x.slot>binder(x.bin).cols*binder(x.bin).rows||taken(x.bin,x.page,x.slot,x.id)))Object.assign(x,free(x.bin));x.qty=Math.max(0,x.qty+n);return true}

// ---- money in and out ----
// Only money that changed hands counts: sales, cash paid for trade-ins, and what the seller logs.
// Store credit moves no money, and what a card cost is not counted again when it sells.
function ledger(){return[
 ...S.orders.filter(o=>o.status==='sold').map(o=>({at:o.doneAt,amt:o.pay==='Trade'?0:o.total-(o.credit||0),what:`Order ${o.n}${o.nick?', '+o.nick:''}`,sub:o.pay==='Trade'?'Paid in cards':o.credit?usd(o.credit)+' paid with store credit':'',a:'order',x:`data-n="${o.n}"`})),
 ...S.trades.filter(t=>t.kind==='cash'&&!t.undone).map(t=>({at:t.at,amt:-t.amount,what:`Trade-in, ${t.count} card${t.count===1?'':'s'}${t.name?' from '+t.name:''}`,sub:''})),
 ...S.log.map(e=>({at:e.at,amt:e.amt,what:e.text,sub:KIND[e.kind],a:'editlog',x:`data-id="${e.id}"`}))].sort((a,b)=>a.at-b.at)}
const sumUp=L=>{let i=0,o=0;for(const e of L)e.amt>0?i+=e.amt:o-=e.amt||0;return{in:i,out:o,net:i-o}};
const signed=c=>c>0?'+'+usd(c):c<0?'−'+usd(-c):usd(0);
const standing=m=>m.net<0?`${usd(-m.net)} to go until you're profitable.`:m.net>0?`You're ${usd(m.net)} ahead.`:"You've broken even.";
// Every sale, from the cart or from the quick log.
const sales=()=>[...S.orders.filter(o=>o.status==='sold').map(o=>({at:o.doneAt,total:o.total,lines:o.lines})),...S.log.filter(e=>e.kind==='sold'&&e.amt!=null).map(e=>({at:e.at,total:e.amt,lines:e.moves.map(m=>({k:m.k,id:m.id,name:m.name,sub:m.sub,qty:-m.n}))}))];
// One entry per day, starting from zero the day before the first one.
function daily(L){if(!L.length)return[];const m=new Map;for(const e of L){const d=dayOf(e.at),v=m.get(d)||{in:0,out:0};e.amt>0?v.in+=e.amt:v.out-=e.amt||0;m.set(d,v)}
 const d=new Date(dayOf(L[0].at)),end=Math.max(dayOf(Date.now()),dayOf(L.at(-1).at)),out=[];let run=0;d.setDate(d.getDate()-1);out.push({d:+d,in:0,out:0,run});
 for(d.setDate(d.getDate()+1);+d<=end;d.setDate(d.getDate()+1)){const v=m.get(+d)||{in:0,out:0};run+=v.in-v.out;out.push({d:+d,...v,run})}return out}
const dmy=t=>new Date(t).toLocaleDateString([],{month:'short',day:'numeric',...(new Date(t).getFullYear()===new Date().getFullYear()?{}:{year:'numeric'})});

// ---- quick log ----
const KIND={sold:'Sold',bought:'Bought',trade:'Traded',opened:'Opened packs',won:'Won'};
let note=null,hearing=0,known=null;
// Names of all Magic cards, without tokens, so "bought food" is dinner and not a card.
function cardNames(){if(!cat)return null;if(known?.cat!==cat){const m=new Map;for(const e of cat.names){if(e.of||e.rows.every(r=>/^(Token|Emblem|Card\b|Stickers)/.test(r[8]||'')))continue;const k=readNote.squash(e.name),f=readNote.squash(e.name.split(' // ')[0]);m.set(k,e.name);if(f!==k&&!m.has(f))m.set(f,e.name)}known={cat,m}}return known.m}
const setNames=()=>info?Object.values(info.sets).filter(s=>!/\b(promos?|tokens?|art series|front cards|commander|eternal|play network|magicfest|secret lair|source material|through the ages|scene box|alchemy)\b/i.test(s[0])).sort((a,b)=>a[1]<b[1]?1:-1).map(s=>s[0]):[];
const heardShop=kind=>({kind,people:S.people,items:S.items.filter(i=>i.qty>0),packs:S.bundles.filter(b=>b.kind==='pack'),bundles:S.bundles.filter(b=>b.kind!=='pack'&&b.qty>0),list:PK.list,sets:PK.list.length?[]:setNames(),price:(name,what)=>{const m=packOf(name,what);return m?autoPack(m.mkt):null},card:k=>cardNames()?.get(k)||''});
const nameIt=(k,id)=>{const x=k==='i'?item(id):bundle(id);return k==='i'?`${x.name} (${[x.set,x.fin!=='nonfoil'&&FIN[x.fin]].filter(Boolean).join(', ')})`:x.kind==='pack'?`${x.name} ${x.what}`:x.name};
const hearSoon=()=>{clearTimeout(hearing);hearing=setTimeout(hear,140)};
// Shows what the quick log understood while the seller types. Everything can be changed before it is saved.
function hear(){clearTimeout(hearing);const f=$('panel').querySelector('form[data-f=log]');if(!f)return;const src=f.text.value+'|'+(f.dataset.kind||'');if(note?.src===src)return;
 const n=note=Object.assign(readNote(f.text.value,heardShop(f.dataset.kind||'')),{src}),ck=(name,v,t,s='')=>`<label class="ck"><input type="checkbox" name="${name}" value="${esc(v)}" checked><span>${t}${s?`<small>${s}</small>`:''}</span></label>`,pick=(name,ids,k,first,t)=>`<label class="pickone">${t}<select name="${name}">${first?`<option value="">${first}</option>`:''}${ids.map(id=>`<option value="${id}">${esc(nameIt(k,id))}</option>`).join('')}${first?'':"<option value=\"\">Don't change my stock</option>"}</select></label>`;
 f.querySelectorAll('[data-a=kind]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===n.kind));
 if(!f.amount.dataset.mine)f.amount.value=n.cents==null||!n.cents&&!/\bfree\b|\bgave\b/i.test(f.text.value)?'':(n.cents/100).toFixed(2);
 if(!f.day.dataset.mine)f.day.value=ymd(n.at?new Date(n.at):new Date());
 $('paid').hidden=n.kind==='opened';$('dir').hidden=n.kind!=='trade';if(n.dir&&!f.dir.dataset.mine)f.dir.value=n.dir;
 const L=[];
 if(f.text.value.trim()&&!n.kind)L.push('<p class="deal">Did you sell it, buy it or trade it? Tap one above.</p>');
 if(n.listed)L.push('<p class="soft">No amount in there, so this is your listed price.</p>');
 else if(n.cents==null&&f.text.value.trim()&&n.kind)L.push('<p class="soft">No amount yet. You can save it now and fill that in later.</p>');
 n.out.forEach((o,k)=>{const verb=n.kind==='opened'?'Open':'Take',left=o.ids[0]&&avail(o.k,o.ids[0]),few=o.ids[0]&&left<o.n?`You only have ${left} listed, so ${left?`${left} come${left===1?'s':''} out`:'nothing changes'}.`:o.ids[0]?`${left} in stock now`:'';
  if(!o.ids.length)L.push(o.name?`<p class="soft">${esc(o.name)} isn't in your stock list, so no stock changes.</p>`:'');else if(o.unsure)L.push(pick('o'+k,o.ids,o.k,'Not sure, leave my stock alone',`Which pack? ${verb} ${o.n} out of stock`));else if(o.ids.length>1)L.push(pick('o'+k,o.ids,o.k,'',`${verb} ${o.n} out of stock`));else L.push(ck('o'+k,o.ids[0],`${verb} ${o.n} × <b>${esc(nameIt(o.k,o.ids[0]))}</b> out of stock`,few))});
 const kindOf=x=>readNote.packKind(x.what),some=p=>{const m=new Map,fits=x=>p.kind?kindOf(x)===p.kind:/^(play|draft|)$/.test(kindOf(x));for(const x of[...S.bundles.filter(b=>b.kind==='pack'),...(PK.list.length?PK.list:setNames().map(name=>({name,what:'Play Booster'})))])if(fits(x)){const key=readNote.packKey(x.name,x.what);if(!m.has(key))m.set(key,x)}return[...m.values()].slice(0,20)};
 n.packs.forEach((p,k)=>{if(p.unsure)return L.push(`<label class="pickone">Which packs? Put ${p.n} in stock<select name="p${k}"><option value="">Not sure, leave my stock alone</option>${some(p).map(x=>`<option value="${esc(x.name+'|'+x.what)}">${esc(x.name)} ${esc(x.what)}</option>`).join('')}</select></label>`);const m=packOf(p.name,p.what),b=p.ids[0]&&bundle(p.ids[0]),c=b?.own?b.price:m?autoPack(m.mkt):b?.price;L.push(ck('p'+k,'1',`Put ${p.n} × <b>${esc(p.name)} ${esc(p.what)}</b> in stock`,c!=null?`Buyers pay ${usd(c)} each`:'Give it a price under Packs, then buyers can see it'))});
 n.got.forEach((c,k)=>L.push(ck('g'+k,'1',`Put ${c.n>1?c.n+' × ':''}<b>${esc(c.name)}</b> in box 3 to sort later`)));
 if(n.kind==='opened'&&n.out.length)L.push(ck('pile','1','Put the opened cards in box 3 to sort later'));
 if(n.who&&n.kind==='sold')L.push(ck('who',n.who,`Count it for <b>${esc(S.people.find(p=>p.id===n.who).name)}</b>'s rewards`));
 const was=new Map([...f.querySelectorAll('#heard input,#heard select')].map(i=>[i.name+'|'+(i.type==='checkbox'?i.closest('label').querySelector('b')?.textContent:i.textContent),i.type==='checkbox'?i.checked:i.value]));
 const again=f.text.value.trim()?[]:[...S.log.filter(e=>e.kind==='sold').reduce((m,e)=>{const k=norm(e.text),v=m.get(k)||{t:e.text,n:0,at:0};v.n++;v.at=e.at;return m.set(k,v)},new Map).values()].sort((a,b)=>b.n-a.n||b.at-a.at).slice(0,4);
 $('heard').innerHTML=f.text.value.trim()?L.join(''):again.length?`<p class="soft" style="margin-bottom:6px">Same as before?</p><div class="row">${again.map(a=>btn('say',esc(a.t),'',`type="button" data-t="${esc(a.t)}"`)).join('')}</div>`:'<p class="soft">Like this: <b>bought binders 24.50</b>, <b>traded sol ring for rhystic study plus 5</b>, or <b>opened 3 hobbit packs</b>.</p>';
 f.querySelectorAll('#heard input,#heard select').forEach(i=>{const v=was.get(i.name+'|'+(i.type==='checkbox'?i.closest('label').querySelector('b')?.textContent:i.textContent));if(v!=null)i.type==='checkbox'?i.checked=v:i.value=v})}
// Points for a logged sale. Turned around when the sale is changed or deleted.
function credit(e,way){const p=e.who&&S.people.find(p=>p.id===e.who);if(!p||e.amt==null)return;p.pts=Math.max(0,p.pts+way*Math.floor(e.amt/100));p.spent+=way*e.amt;p.visits+=way}

// ---- shared bits of the screen ----
const PATH={home:'M3 11.5 12 4l9 7.5M6 10v9.5h12V10',search:'M11 4.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM16 16l4.5 4.5',lock:'M7 10.5h10a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 18v-6A1.5 1.5 0 0 1 7 10.5zM8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5',cart:'M4 10h16l-1.6 9.5H5.6zM8 10l3-6M16 10l-3-6',orders:'M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v15l-3-2-3.5 2-3.5-2-3 2V5A1.5 1.5 0 0 1 7 3.5zM9 8.5h6M9 12.5h6',cards:'M10 4h7a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 17 18h-7a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 10 4zM8.5 7 6 7.6a1.5 1.5 0 0 0-1.1 1.8L7.5 20',trades:'M4 8.5h15L15.5 5M20 15.5H5L8.5 19',binders:'M5 4.5h11.5a2 2 0 0 1 2 2v13H7a2 2 0 0 1-2-2zM8.7 4.5v15M12 9h3.5',packs:'M6 3.5h12v17H6zM6 7h12M6 17h12M12 9.8a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4z',look:'M12 20S4 15 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.2C20 15 12 20 12 20z',deals:'M3.5 12.5V5A1.5 1.5 0 0 1 5 3.5h7.5l8 8-8.5 8.5zM8 8h.01',buyers:'M12 4.2a3.8 3.8 0 1 1 0 7.6 3.8 3.8 0 0 1 0-7.6zM4.5 20c.6-4 3.6-6 7.5-6s6.9 2 7.5 6',stats:'M5 20v-8M12 20V4M19 20v-5',money:'M12 3.6a8.4 8.4 0 1 1 0 16.8 8.4 8.4 0 0 1 0-16.8zM12 6.6v10.8M14.8 9.4c-.5-.9-1.5-1.4-2.8-1.4-1.6 0-2.7.7-2.7 1.9 0 2.7 5.6 1.3 5.6 4.1 0 1.2-1.2 2-2.9 2-1.3 0-2.4-.5-2.9-1.5',log:'M4.5 19.5l1-4L16.2 4.8a1.8 1.8 0 0 1 2.6 0l.4.4a1.8 1.8 0 0 1 0 2.6L8.5 18.5zM14 7l3 3',all:'M12 4v10M8 10.5l4 4 4-4M5 19.5h14',settings:'M4 7h8.5M17.5 7H20M4 17h2.5M11.5 17H20M15 4.7a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6zM9 14.7a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6z',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',plus:'M12 5.5v13M5.5 12h13',tick:'M5 12.5l4.5 4.5L19 7.5'};
const ic=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATH[n]}"/></svg>`;
const btn=(a,t,c='',x='')=>`<button class="${c}" data-a="${a}" ${x}>${t}</button>`;
const bloom='<i class="bloom"></i>',emblem=()=>S.logo?`<span class="pic logo" data-pic="${esc(S.logo)}"></span>`:bloom;
const blank=(flower,title,text,more='')=>`<div class="blank" data-flower="${flower}"><i class="posy"></i><h3 style="margin:6px 0 0">${title}</h3><p class="soft">${text}</p>${more}</div>`;
// ---- pictures of real wrappers ----
// They belong to Wizards of the Coast, so none come with this app. A seller loads their own .zip file once, and they stay on that tablet.
// A picture named "Star Trek - Play Booster 2.webp" is kept as "k:startrek|play:2". The number is for sets with several wrappers.
let ART=new Map;
async function findArt(){const m=new Map;if(db)for(const k of await req(pics().getAllKeys(IDBKeyRange.bound('k:','k:\uffff')))){const[,p,n]=k.match(/^k:(.*):(\d+)$/)||[];if(n)m.set(p,[...m.get(p)||[],+n].sort((a,b)=>a-b))}ART=m}
function artKeys(name,what){const k=readNote.packKey(name,what),l=[k,k+'play',k.replace(/\|play$/,'|'),packOf(name,what)?.key].find(k=>ART.has(k));return l?ART.get(l).map(n=>`k:${l}:${n}`):[]}
const artOf=b=>{const l=artKeys(b.name,b.what);return l.includes(b.art)?b.art:l[0]};
// Goes through the pictures in a .zip file, one at a time.
async function*unzip(f){
 const part=async(a,b)=>new DataView(await f.slice(a,b).arrayBuffer()),end=await part(Math.max(0,f.size-65557),f.size);let e=end.byteLength-22;while(e>=0&&end.getUint32(e,true)!==0x06054b50)e--;if(e<0)return;
 const n=end.getUint16(e+10,true),at=end.getUint32(e+16,true),d=await part(at,at+end.getUint32(e+12,true));
 for(let k=0,p=0;k<n;k++){const how=d.getUint16(p+10,true),size=d.getUint32(p+20,true),nl=d.getUint16(p+28,true),off=d.getUint32(p+42,true),name=new TextDecoder().decode(new Uint8Array(d.buffer,p+46,nl)).split('/').pop();p+=46+nl+d.getUint16(p+30,true)+d.getUint16(p+32,true);
  const type=name.match(/^[^.].*\.(webp|png|jpe?g)$/i)?.[1].toLowerCase().replace('jpg','jpeg');if(!type)continue;
  const h=await part(off,off+30),from=off+30+h.getUint16(26,true)+h.getUint16(28,true),raw=f.slice(from,from+size);if(raw.size<size)throw new Error('cut short');
  yield{name,n,blob:new Blob([await(how?new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))):raw).arrayBuffer()],{type:'image/'+type})}}}
async function loadArt(f){let n=0,why='';const say=t=>{const e=$('artsay');if(e)e.textContent=t};say('Reading the file...');
 try{for await(const x of unzip(f)){const m=x.name.match(/^(.+) - (.+?)(?: (\d+))?\.\w+$/);if(!m)continue;
  await putPic(`k:${readNote.packKey(m[1],m[2])}:${m[3]||1}`,x.blob.size>6e5?await shrink(x.blob,1400,true):x.blob);say(`Loading pictures: ${++n} of ${x.n}`)}}
 catch(e){why=e.name==='QuotaExceededError'?' Then the tablet ran out of room.':' The rest of the file is damaged, so download it again.'}
 await findArt();render();packShow();toast(n?`${n} pack picture${n===1?'':'s'} loaded.${why}`:'That is not the pack pictures file. Pick the one that ends in .zip.')}
const packet=b=>b.pic||artOf(b)?`<div class="pic whole" aria-label="${esc(b.name)}" data-pic="${esc(b.pic||artOf(b))}"></div>`:`<div class="packet" data-flower="${b.flower||FLOWERS[(S.bundles.filter(x=>x.kind==='pack').indexOf(b)*3+4)%9][0]}"><b ${b.name.length>12?'class="tight"':''}>${esc(b.name)}</b>${setMark(packCode(b.name))||`<i class="ss">${bloom}</i>`}<span class="kind">${esc(b.what)}</span><i class="posy"></i></div>`;
const bouquet=b=>b.pic?pic(b,'div'):`<div class="bouquet" data-flower="${b.flower||FLOWERS[(S.bundles.filter(x=>x.kind!=='pack').indexOf(b)*4+4)%9][0]}"><i class="posy"></i></div>`;
async function applyLook(){const l=S.theme||(dark.matches?'moon':'meadow');root.dataset.look=l;try{localStorage.look=l}catch{}document.querySelector('meta[name=theme-color]').content=getComputedStyle(root).getPropertyValue('--band').trim();const u=S.scene&&await picURL(S.scene);if(u)root.style.setProperty('--scene',`url(${u})`);else root.style.removeProperty('--scene')}
dark.addEventListener('change',()=>applyLook());

// ---- buyer side ----
const tagUsd=c=>c%100?usd(c):'$'+c/100;
const price=(i,extra='')=>`<b class="tagp">${tagUsd(i.price)}${extra}</b>`;
const foil=i=>i.fin&&i.fin!=='nonfoil'?`<span class="foil">${FIN[i.fin]}</span>`:'';
function buyBtn(i,small){if(i.bin==='home')return btn('want',wants.has(i.id)?'Asked for':'Ask me to bring it',wants.has(i.id)?'':'go',`data-id="${i.id}"`);const n=cart['i:'+i.id]||0,left=avail('i',i.id)-n,say=left>0?(n?`Add (${n})`:'Add'):n?'All in cart':'On hold';
 return btn('add',small?(left>0?ic('plus'):n?ic('tick'):'–')+(n?`<i>${n}</i>`:''):say,'pk'+(small?' plus':''),`data-k="i:${i.id}" aria-label="${esc(say+' '+i.name)}" ${left>0?'':'disabled'}`)}
const good=i=>`<article class="good">${pic(i)}<b>${esc(i.name)}</b><small>${setMark(i.code)}${esc([i.set,i.cond].filter(Boolean).join(' · '))} ${foil(i)}</small><div class="tag">${price(i,i.qty>1?`<small>×${i.qty}</small>`:'')}${buyBtn(i,i.bin!=='home')}</div></article>`;
const mini=i=>`<article class="mini">${pic(i)}<div class="tag">${price(i)}${buyBtn(i,true)}</div></article>`;
const tickets=l=>l.length?`<div class="row" style="margin-top:12px">${l.map(d=>`<div class="ticket"><b>${esc(d.name)}</b><small>${esc(dealText(d))}</small></div>`).join('')}</div>`:'';
const bTile=b=>{const n=cart['b:'+b.id]||0,l=avail('b',b.id)-n;return`<article class="good">${b.kind==='pack'?packet(b):bouquet(b)}<b>${esc(b.name)}</b><small>${esc(b.what)}</small><div class="tag">${price(b)}${btn('add',l>0?(n?`Add (${n})`:'Add'):n?'All in cart':'On hold','pk',`data-k="b:${b.id}" ${l>0?'':'disabled'}`)}</div></article>`};
const haveBtn=i=>btn('have',haves.has(i.id)?'Told seller ✓':'I have this',haves.has(i.id)?'':'pk',`data-id="${i.id}"`);
const wantTile=i=>`<article class="good want">${pic(i,'button','lookcard')}<b>${esc(i.name)}</b><small>${esc(lookSub(i))}${i.qty>1?` · need ${i.qty}`:''}</small>${i.offer!=null?`<small><b>I'll give up to ${usd(i.offer)}</b></small>`:''}<div class="tag">${haveBtn(i)}</div></article>`;
const hits=(q,l)=>{const g=s=>findCard.glue(norm(s)),go=w=>l.filter(i=>{const t=norm([i.name,i.aka,i.set,i.code,i.num,i.text].join(' ')),n=g(i.name)+' '+g(i.aka)+' '+g(i.set);return w.every(x=>t.includes(x)||n.includes(x))}),w=findCard.split(q),r=go(w),s=findCard.less(w);return r.length||!s.length||s.length===w.length?r:go(s)};
const find=ph=>`<label class="find">${ic('search')}<input id="q" type="search" placeholder="${ph}" aria-label="${ph}" value="${esc(U.q)}" autocomplete="off"></label>`;
const more=n=>n>U.show?`<div class="row" style="justify-content:center">${btn('more','Show more')}</div>`:'';
// The front of a binder: a flower, a cloth color, and a window with card art or the seller's own photo.
function cover(b,tag='button'){const m=S.items.filter(i=>i.bin===b.id&&i.qty>0),n=sum(m,i=>i.qty),art=!b.art||b.art==='card'?m.filter(i=>i.pic&&i.artist).sort((x,y)=>y.price-x.price)[0]:null,own=b.art==='photo'&&(b.src||b.pic);
 return`<div><${tag} class="cover" ${tag==='button'?`data-a="btab" data-t="${b.id}"`:''} data-flower="${flowerOf(b)}" ${clothOf(b)}><span><b>${esc(b.name)}</b><small>${n} card${n===1?'':'s'}</small></span>${art?`<span class="art" data-pic="${esc(art.pic)}"></span>`:own?`<span class="art own" ${b.src?'':`data-pic="${esc(b.pic)}"`}>${b.src?`<img src="${esc(b.src)}" alt="">`:''}</span>`:''}<i class="posy"></i></${tag}>${art?`<small class="credit">Art: ${esc(art.artist)}</small>`:''}</div>`}
const stocked=()=>S.binders.filter(b=>S.items.some(i=>i.bin===b.id&&i.qty>0));
const fine='<p class="foot">Card pictures and market prices come from Scryfall. Card names, art and symbols belong to Wizards of the Coast. This shop is not made or endorsed by either one.</p>';
function front(){
 const packs=packsOut(),bund=S.bundles.filter(b=>b.kind!=='pack'&&b.qty>0),deals=S.deals.filter(running),out=S.items.filter(i=>i.qty>0&&i.bin!=='home').sort((a,b)=>b.added-a.added),home=S.items.filter(i=>i.qty>0&&i.bin==='home'),bs=stocked();
 const h=(t,k,all)=>`<h2>${bloom}<span>${t}</span>${all?btn('btab','See all','',`data-t="${k}" style="margin-left:auto;font:800 16px Nunito"`):''}</h2>`;
 return`<div class="hero"><div class="sign"><div class="name">${S.logo?emblem():''}<h1 ${S.shop.length>14?'class="tight"':''}>${esc(S.shop)}</h1></div>${S.tag?`<p>${esc(S.tag)}</p>`:''}${btn('seek',ic('search')+'Find a card','seek')}</div>${btn('lock',ic('lock')+'Seller','key')}</div>${warn?`<div class="warn">${esc(warn)}</div>`:''}<main class="front">
 ${bs.length?`<section>${h('Open a binder')}<div class="strip" data-keep="bind">${bs.map(b=>cover(b)).join('')}</div></section>`:packs.length||bund.length||home.length?'':`<section>${blank('daisy','The shop is being stocked','Check back soon for cards.')}</section>`}
 ${deals.length||bund.length?`<section>${h('Deals and bundles','deals',bund.length>4)}<div class="strip" data-keep="deal">${deals.map((d,n)=>`<article class="ticket" data-flower="${FLOWERS[(n*2+3)%9][0]}"><span><b>${esc(d.name)}</b><small>${esc(dealText(d))}</small></span><i class="posy"></i></article>`).join('')}${bund.map(b=>`<div style="width:168px">${bTile(b)}</div>`).join('')}</div></section>`:''}
 ${out.length>3?`<section>${h('New in the shop')}<div class="strip" data-keep="new">${out.slice(0,16).map(mini).join('')}</div></section>`:''}
 ${packs.length?`<section>${h('Sealed packs','packs',packs.length>5)}<div class="strip" data-keep="pack">${packs.map(b=>`<div style="width:172px">${bTile(b)}</div>`).join('')}</div></section>`:''}
 ${S.look.length?`<section>${h("Cards I'm looking for",'look',true)}<div class="strip" data-keep="want">${S.look.slice(0,14).map(i=>`<div style="width:158px">${wantTile(i)}</div>`).join('')}</div></section>`:''}
 ${home.length?`<section>${btn('btab',`${bloom}<span>${home.length} more card${home.length===1?'':'s'} in storage<small>Ask for one and I can bring it next time</small></span>${ic('right')}`,'long','data-t="home"')}</section>`:''}${fine}</main>${cartBox(true)}`}
function shelf(){
 if(U.q.trim()){const r=hits(U.q,S.items.filter(i=>i.qty>0));return r.length?`<div class="goods">${r.slice(0,U.show).map(good).join('')}</div>${more(r.length)}`:blank('daisy','Not in stock right now','Try part of the name, or ask me about it.')}
 if(U.btab==='find')return blank('daisy','What are you looking for?','Type part of a card name, a set, or a word from its text.');
 if(U.btab==='deals'){const d=S.deals.filter(running),b=S.bundles.filter(b=>b.qty>0&&b.kind!=='pack');return d.length||b.length?`${tickets(d)}<div class="goods">${b.map(bTile).join('')}</div>`:blank('rose','No deals right now','Check back soon.')}
 if(U.btab==='packs'){const l=packsOut();return l.length?`${tickets(S.deals.filter(d=>running(d)&&(d.type==='gift'||d.bin==='packs')))}<div class="goods">${l.map(bTile).join('')}</div>`:blank('sunflower','No sealed packs right now','Check back soon.')}
 if(U.btab==='look')return S.look.length?`<p class="soft">If you have one of these to sell or trade, tap I have this.</p><div class="goods">${S.look.map(wantTile).join('')}</div>`:blank('cornflower','Nothing on the list yet','Show me what you have anyway.');
 const r=S.items.filter(i=>i.bin==='home'&&i.qty>0).sort((a,b)=>a.name.localeCompare(b.name));return r.length?`<p class="soft">These cards are in storage. Ask for one and I can bring it next time.</p><div class="goods">${r.slice(0,U.show).map(good).join('')}</div>${more(r.length)}`:blank('fern','Nothing listed yet','Everything I have is in the binders.')}
// A binder page looks like the real one: page 1 sits on the right, across from the inside cover.
// Wide 12-pocket pages get the whole screen, so their prices stay readable.
const pair=b=>two.matches&&b.cols<4,spread=b=>pair(b)?[U.pg-U.pg%2,U.pg-U.pg%2+1]:[U.pg];
// How many pages a binder has, counting both sides. A usual 9-pocket binder has 40, and it never fills up: the app adds pages.
const pagesOf=b=>Math.max(b.pages||40,lastPage(b)),roomIn=b=>pagesOf(b)*b.cols*b.rows;
// Pockets can be counted straight through the binder: on pages of 9, pocket 10 is page 2, pocket 1.
const pocketAt=(b,s)=>{const n=b.cols*b.rows;return{page:Math.floor((s-1)/n)+1,slot:(s-1)%n+1}};
function pocketShow(){const b=binder($('bin').value),s=+$('slot').value,at=b&&s>b.cols*b.rows&&pocketAt(b,s);$('count').textContent=at?`Pocket ${s} is page ${at.page}, pocket ${at.slot}.`:''}
const lastPage=b=>Math.max(1,...S.items.filter(i=>i.bin===b.id&&i.qty>0).map(i=>i.page));
function book(b){
 const mine=S.items.filter(i=>i.bin===b.id&&i.qty>0),last=lastPage(b);U.pg=Math.min(Math.max(1,U.pg),last);const show=spread(b),n=sum(mine,i=>i.qty),deals=S.deals.filter(d=>d.on&&(!d.bin||d.bin===b.id)&&!/spend|gift/.test(d.type));
 const pocket=(p,s)=>{const i=mine.find(i=>i.page===p&&i.slot===s);return i?`<div class="pocket"><div class="slot">${pic(i)}</div><div class="tag">${price(i,i.qty>1?`<small>×${i.qty}</small>`:'')}${foil(i)}${buyBtn(i,true)}</div></div>`:`<div class="pocket none"><i class="pressed" style="--n:${(p*5+s*3)%8}"></i></div>`};
 const leaf=p=>p<1?`<div class="leafp plate"><i class="posy"></i><h2>${esc(b.name)}</h2><p>${n} card${n===1?'':'s'} on ${last} page${last===1?'':'s'}</p>${deals.slice(0,2).map(d=>`<div class="deal">${esc(d.name)}: ${esc(dealText(d))}</div>`).join('')}<p class="soft">Tap a card to see it up close. Tap the plus to put it in your cart.</p></div>`
  :p>last?`<div class="leafp plate"><i class="posy"></i><h2>That's the last page</h2><div class="row">${stocked().filter(x=>x!==b).slice(0,4).map(x=>btn('btab','Open '+esc(x.name),'go',`data-t="${x.id}"`)).join('')}${btn('btab','Back to the front','',`data-t="front"`)}</div></div>`
  :`<div class="leafp" style="--c:${b.cols};--r:${b.rows}">${Array.from({length:b.cols*b.rows},(_,s)=>pocket(p,s+1)).join('')}</div>`;
 const t=U.turn;U.turn='';
 return`<section class="book ${pair(b)?'two':''} ${t}" data-flower="${flowerOf(b)}" ${clothOf(b)}>${btn('pg',ic('left'),'turn b',`data-d="-1" aria-label="Previous page" ${show[0]<=1?'disabled':''}`)}${show.map(leaf).join('')}${btn('pg',ic('right'),'turn n',`data-d="1" aria-label="Next page" ${show.at(-1)>=last?'disabled':''}`)}</section>`}
function cartBox(float){
 const L=cartLines(),t=totals(L),n=sum(L,l=>l.qty),W=[...wants].map(item).filter(Boolean),any=L.length||W.length||haves.size;if(float&&!any)return'';
 return`<aside class="cart ${float?'float':''} ${U.open?'open':''}" data-keep="cart">${btn('peek',`<span>${ic('cart')}Your cart${n?` · ${n}`:''}</span><span>${usd(t.total)}</span>`,'peek')}<div class="in"><h2>Your cart</h2>${L.map(l=>`<div class="line"><div class="row between"><b>${esc(l.name)}</b><b>${usd(l.qty*l.price)}</b></div><small>${esc(l.sub)}</small><div class="step">${btn('dec','−','',`data-k="${l.k}:${l.id}" aria-label="One less"`)}<b>${l.qty}</b>${btn('add','+','',`data-k="${l.k}:${l.id}" aria-label="One more" ${l.qty<avail(l.k,l.id)?'':'disabled'}`)}</div></div>`).join('')||`<div class="none" data-flower="${binder(U.btab)?flowerOf(binder(U.btab)):'daisy'}"><i class="posy"></i><span class="soft">Tap the plus on any card.</span></div>`}
 ${W.length?`<h3>Bring next time</h3>${W.map(i=>`<div class="row between"><span>${esc(i.name)}</span>${btn('want','Remove','',`data-id="${i.id}"`)}</div>`).join('')}`:''}
 ${haves.size?`<h3>You have for me</h3>${[...haves].map(look).filter(Boolean).map(i=>`<div class="row between"><span>${esc(i.name)}</span>${btn('have','Remove','',`data-id="${i.id}"`)}</div>`).join('')}`:''}
 ${t.best?`<div class="deal">${esc(t.best.name)}: −${usd(t.best.off)}</div>`:t.hint?`<div class="deal">${esc(t.hint)}</div>`:''}
 <div class="row between" style="margin:12px 0"><span class="pr">Total</span><span class="pr">${usd(t.total)}</span></div>
 <label>Nickname for rewards (optional)<input id="nick" value="${esc(U.nick)}" autocomplete="off" maxlength="40"></label>
 <button class="pk" style="width:100%;margin-top:12px" data-a="ready" ${any?'':'disabled'}>I'm ready</button></div></aside>`}
function buyer(){
 const b=binder(U.btab),q=U.q.trim();if(!b&&!['front','find','deals','packs','look','home'].includes(U.btab))U.btab='front';if(U.btab==='front'&&!q)return front();
 const open=b&&!q,p=open?(U.pg=Math.min(Math.max(1,U.pg),lastPage(b)),spread(b).filter(p=>p>0&&p<=lastPage(b))):[],tabs=[['front','Front of shop'],...stocked().map(b=>[b.id,b.name]),...(packsOut().length?[['packs','Sealed packs']]:[]),['deals','Deals and bundles'],['look','Cards I want'],['home','In storage']];
 return`<header class="bar"><button class="brand" data-a="btab" data-t="front" aria-label="Front of the shop">${emblem()}<span>${esc(S.shop)}</span></button>${open?`<button class="where" data-a="places"><b>${esc(b.name)}</b><small>Page${p.length>1?'s':''} ${p.join(' and ')} of ${lastPage(b)}</small></button>`:''}${find('Find a card')}${btn('lock',ic('lock')+'<span>Seller</span>')}</header>${warn?`<div class="warn">${esc(warn)}</div>`:''}
 ${open?'':`<div class="chips" data-keep="chips">${tabs.map(([k,n])=>btn('btab',esc(n),'',`data-t="${k}" aria-pressed="${!q&&U.btab===k}"`)).join('')}</div>`}<main class="shop"><section>${open?book(b):shelf()}</section>${cartBox()}</main>`}

// ---- seller side ----
const binOpts=(v,any)=>`${any?`<option value="">${any}</option>`:''}${S.binders.map(b=>`<option value="${b.id}" ${v===b.id?'selected':''}>${esc(b.name)}</option>`).join('')}${any?'':`<option value="home" ${v==='home'?'selected':''}>In storage</option>`}`;
const ago=t=>{const d=Math.floor((Date.now()-t)/864e5);return!t?'never':d<1?'today':d<2?'yesterday':d+' days ago'};
const meter=p=>{const n=Math.min(10,Math.floor(p.pts/S.loyal.need*10));return`<svg class="meter" viewBox="-50 -50 100 100" aria-hidden="true">${Array.from({length:10},(_,i)=>`<path ${i<n?'class="on"':''} d="M0 -12C-13 -22 -12 -44 0 -48C12 -44 13 -22 0 -12Z" transform="rotate(${i*36})"/>`).join('')}<circle r="11"/></svg>`};
function starter(){
 const listed=!!info,steps=[
  [listed,'<b>Card list for offline search</b><small>'+(listed?`${info.count.toLocaleString()} Magic cards are saved on this tablet. Pictures of cards you don't own are a separate download, under All cards.`:job?`<span class="cprog">${esc(job.text)}</span>`:'Every Magic card ever printed, about 7 MB. Needs internet once.')+'</small>',job?'':btn('bundled','Download','go')],
  ...(WEB?[[installed(),'<b>Put the shop on your home screen</b><small>It gets its own icon, opens full screen and works with no internet.</small>',btn('install','Add to home screen','go')]]:[]),
  [!!S.pin,'<b>Name your shop and set a PIN</b><small>The PIN keeps buyers out of this side.</small>',btn('tab','Open Settings','go','data-t="settings"')],
  [S.items.length>0,'<b>Add your first card</b><small>Or bring everything over from a backup file, in Settings.</small>',btn('new','Add a card','go')+btn('sample','Load samples')]];
 return steps.every(s=>s[0])?'':`<div class="box"><h2>Get your shop ready</h2><ul class="steps">${steps.map(([ok,t,b],n)=>`<li class="${ok?'ok':''}"><span class="tick">${ok?ic('tick'):n+1}</span><span>${t}</span>${ok?'':`<span class="row">${b}</span>`}</li>`).join('')}</ul></div>`}
// How far the shop is from earning back what was spent.
function gauge(m){const done=m.net>=0&&m.in>0,pct=m.out?Math.min(done?100:99,Math.floor(m.in/m.out*100)):done?100:0;
 return`<section class="box even-box"><b class="lead">${!m.in&&!m.out?'Nothing counted yet':done?m.net?"You're profitable":"You've broken even":"Until you're profitable"}</b><b class="hero-n">${m.net?`${usd(Math.abs(m.net))} ${done?'ahead':'to go'}`:'$0.00'}</b><div class="vine" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Share of your spending earned back"><i style="width:${pct}%"></i><span class="bloom ${done?'on':''}"></span></div><div class="row between"><span>Taken in <b>${usd(m.in)}</b></span><span>${m.out?`${pct}% earned back`:''}</span><span>Spent <b>${usd(m.out)}</b></span></div>${m.out?'<small>Cards and packs you still have aren\'t counted, and neither is store credit.</small>':`<p class="deal row between"><span>Nothing you spent is logged yet. Add the tablet, binders and packs you bought, so this tells you the truth.</span>${btn('quick','Log what I spent','go','data-k="bought"')}</p>`}</section>`}
const T={
money(){const L=ledger(),todo=S.log.filter(e=>e.amt==null),long=L.length&&Date.now()-L[0].at>31*864e5,from=U.span&&long?dayOf(Date.now())-U.span*864e5:0,part=L.filter(e=>e.at>=from),D=daily(L).filter(d=>d.d>=from&&(d.in||d.out)).reverse();
 if(!L.length)return`<h2>Money</h2>${blank('poppy','Nothing logged yet',"Start with what you've already spent, like the tablet, binders and packs. Every sale after that moves you closer to profit.",`<div class="row">${btn('quick','Log what I spent','pk','data-k="bought"')}${btn('quick','Log a sale','go','data-k="sold"')}</div>`)}`;
 return`<h2>Money</h2>${gauge(sumUp(L))}${todo.length?`<div class="box"><h3 style="margin:0">Still missing an amount</h3>${todo.map(e=>`<div class="line row between"><span>${dmy(e.at)} · ${esc(e.text)}</span>${btn('editlog','Fill in','pk',`data-id="${e.id}"`)}</div>`).join('')}</div>`:''}
 ${long?`<div class="row" role="group" aria-label="Time shown" style="margin-top:18px">${[['30','30 days'],['90','90 days'],['','All of it']].map(([k,t])=>btn('span',t,String(U.span)===k?'go':'',`data-k="${k}" aria-pressed="${String(U.span)===k}"`)).join('')}</div>`:''}
 <div class="box"><h3 style="margin:0 0 6px">Profit over time</h3><figure id="profit"></figure><details><summary>See the days as a table</summary><table><thead><tr><th>Day</th><th>In</th><th>Out</th><th>Profit so far</th></tr></thead><tbody>${D.slice(0,366).map(d=>`<tr><td>${dmy(d.d)}</td><td>${usd(d.in)}</td><td>${usd(d.out)}</td><td>${signed(d.run)}</td></tr>`).join('')}</tbody></table></details></div>
 <h3>Everything in and out</h3>${part.slice().reverse().slice(0,U.show).map(e=>`<div class="line row between"><div class="grow"><b>${esc(e.what)}</b><small>${dmy(e.at)}${e.sub?' · '+esc(e.sub):''}</small></div><b class="amt">${e.amt==null?'No amount yet':signed(e.amt)}</b>${e.a?btn(e.a,e.a==='order'?'View':'Edit','',e.x):''}</div>`).join('')}${more(part.length)}`},
orders(){const o=openOrders(),done=S.orders.filter(o=>o.status!=='open').slice(-30).reverse();return`<h2>Waiting orders</h2>${o.map(o=>`<div class="box row between"><div><b>Order ${o.n}${o.nick?' · '+esc(o.nick):''}</b><small>${sum(o.lines,l=>l.qty)} items${o.wants.length?` · ${o.wants.length} to bring`:''}${o.haves?.length?` · has ${o.haves.length} you want`:''}</small></div><span class="pr">${usd(o.total)}</span>${btn('order','Open','pk',`data-n="${o.n}"`)}</div>`).join('')||blank('daisy','No orders waiting',"When a buyer taps I'm ready, their order shows up here.")}<h3>Finished</h3>${done.map(o=>`<div class="line row between"><span>Order ${o.n} · ${new Date(o.doneAt).toLocaleString([],{dateStyle:'medium',timeStyle:'short'})}</span><b>${o.status==='sold'?usd(o.total):'Canceled'}</b>${btn('order','View','',`data-n="${o.n}"`)}</div>`).join('')||'<p class="soft">None yet.</p>'}`},
cards(){const l=(U.aq.trim()?hits(U.aq,S.items):S.items).slice().reverse();return`${starter()}<div class="row"><div class="grow"><input id="aq" type="search" placeholder="Search your cards, or any Magic card" aria-label="Search your cards, or any Magic card" value="${esc(U.aq)}"></div>${btn('new','Add a card','pk')}${btn('refresh',U.busy||'Update prices and art','go',U.busy?'disabled':'')}</div><p class="soft">${S.items.length} entries, ${sum(S.items,i=>i.qty)} cards. ${S.checked?'Market prices from '+new Date(S.checked).toLocaleDateString():''}</p>
 ${U.aq.trim()?`<div class="deal row between"><span>${l.length?'Need a different card?':'You haven\'t added this one yet.'}</span>${btn('lookany',`Look up "${esc(U.aq.trim())}"`,'pk')}</div>`:''}
 <div class="list">${l.slice(0,U.show).map(i=>`<article class="tile">${pic(i,'div')}<div><b>${esc(i.name)}</b><small>${setMark(i.code)}${esc(sub(i))}</small><small>${esc(spot(i))}</small><small>Market ${i.mkt==null?'unknown':usd(i.mkt)}</small><div class="row between"><b>${i.qty?`${i.qty} × ${usd(i.price)}`:'Sold out'}</b>${btn('edit','Edit','',`data-id="${i.id}"`)}</div></div></article>`).join('')}</div>${more(l.length)}`},
binders(){return`<div class="row between"><h2>Binders</h2>${btn('newbinder','New binder','pk')}</div>${S.binders.map((b,n)=>{const m=S.items.filter(i=>i.bin===b.id&&i.qty>0);return`<div class="box thing"><div class="cover" data-flower="${flowerOf(b)}" ${clothOf(b)}><i class="posy"></i></div><div class="grow"><b>${esc(b.name)}</b><small>${m.length} of ${roomIn(b).toLocaleString()} pockets filled · ${pagesOf(b)} pages of ${b.cols*b.rows}</small><small>${sum(m,i=>i.qty)} cards · ${usd(sum(m,i=>i.qty*i.price))}</small></div><span class="row">${n?btn('upbinder','Move up','',`data-id="${b.id}"`):''}${btn('editbinder','Edit and design','go',`data-id="${b.id}"`)}</span></div>`}).join('')}<p class="soft">Each card keeps its page and pocket, so the screen can match the real binder. When a page is full, the next card goes on the next page by itself. Buyers see binders once they have a card in them.</p>`},
deals(){const bl=S.bundles.filter(b=>b.kind!=='pack');return`<div class="row between"><h2>Deals</h2>${btn('deal','New deal','pk')}</div><p class="soft">The one best deal is taken off each cart by itself. Deals don't add together.</p>${S.deals.map(d=>`<div class="box row between"><div><b>${esc(d.name)}</b><small>${esc(dealText(d))}</small>${d.on&&!running(d)?'<small><b>Hidden from buyers: not enough packs left.</b></small>':''}</div><span class="row">${btn('dealon',d.on?'On':'Off',d.on?'go':'',`data-id="${d.id}"`)}${btn('deal','Edit','',`data-id="${d.id}"`)}</span></div>`).join('')||blank('rose','No deals yet','Try any 5 cards for $4, or any 3 sealed packs for $14.')}
 <div class="row between" style="margin-top:28px"><h2>Bundles</h2>${btn('bundle','New bundle','pk')}</div><p class="soft">A bundle is a pack you made up, with its own price and count. Take its cards out of your card list so they aren't counted twice.</p>${bl.map(b=>`<div class="box thing">${bouquet(b)}<div class="grow"><b>${esc(b.name)}</b><small>${esc(b.what)}</small></div><b>${b.qty} × ${usd(b.price)}</b>${btn('bundle','Edit','',`data-id="${b.id}"`)}</div>`).join('')}`},
trades(){const w=n=>S.look.find(x=>norm(x.name)===norm(n));return`<div class="row between"><h2>Trade-in</h2>${btn('newtrade','Add their card','pk')}</div><p class="soft">Offers are ${S.rates.trade}% of market for credit and ${S.rates.cash}% for cash. Market prices are for near mint cards, so lower the value for played ones.</p>
 ${S.draft.map((l,n)=>`<div class="box thing">${pic(l,'div')}<div class="grow"><b>${l.qty} × ${esc(l.name)}</b><small>${esc(sub(l))}</small><small>Value ${usd(l.mkt)} each</small>${w(l.name)?`<small><b>On your want list${w(l.name).offer!=null?`, up to ${usd(w(l.name).offer)}`:''}</b></small>`:''}</div><div>Credit <b>${usd(l.qty*pctOf(l,'trade'))}</b><small>Cash ${usd(l.qty*pctOf(l,'cash'))}</small></div>${btn('droptrade','Remove','',`data-n="${n}"`)}</div>`).join('')}
 ${S.draft.length?`<div class="row">${btn('endtrade','Give credit '+usd(tradeSum('trade')),'pk','data-kind="trade"')}${btn('endtrade','Pay cash '+usd(tradeSum('cash')),'go','data-kind="cash"')}${btn('cleartrade','No deal','bad')}</div>`:'<p>Add each card they bring to see your offer.</p>'}
 <h2 style="margin-top:30px">Box 3: needs processing</h2><p class="soft">Cards from trades and opened packs that buyers can't see yet. Give each one a price and a place.</p>${S.intake.map(l=>{const b=l.pile&&bundle(l.pack);return l.pile?`<div class="box thing">${b?packet(b):''}<div class="grow"><b>${esc(l.name)}</b><small>Opened ${dmy(l.at)}. Add the cards worth selling, then tap All sorted.</small></div><span class="row">${btn('process','Add a card','go',`data-id="${l.id}"`)}${btn('dropbox','All sorted','',`data-id="${l.id}"`)}</span></div>`:`<div class="box thing">${pic(l,'div')}<div class="grow"><b>${l.qty} × ${esc(l.name)}</b><small>${l.loose?'From your quick log, '+dmy(l.at):esc(sub(l))}</small>${l.cost!=null?`<small>You gave ${usd(l.cost)} each</small>`:''}</div><span class="row">${btn('process','Put in shop','go',`data-id="${l.id}"`)}${l.loose?btn('dropbox','Remove','',`data-id="${l.id}"`):''}</span></div>`}).join('')||'<p>All caught up.</p>'}
 <h3>Past trade-ins</h3>${S.trades.slice(-20).reverse().map(t=>`<div class="line row between"><span>${new Date(t.at).toLocaleDateString()}${t.name?' · '+esc(t.name):''} · ${t.count} cards</span><b>${usd(t.amount)} ${t.kind==='trade'?'credit':'cash'}${t.undone?' (undone)':''}</b>${t.undone?'':btn('undotrade','Undo','',`data-id="${t.id}"`)}</div>`).join('')||'<p class="soft">None yet.</p>'}`},
packs(){const l=S.bundles.filter(b=>b.kind==='pack'),age=PK.date?Math.floor((Date.now()-Date.parse(PK.date))/864e5):0,k=ART.size,art=`<div class="box row between"><div class="grow"><b>${k?`Real pictures of ${k} kind${k===1?'':'s'} of packs are on this tablet`:'Show the real wrappers'}</b><small id="artsay">${k?'Load another file when you get pictures of a new set.':'Load your pack pictures file once, and they take the place of the flower drawings.'}</small></div>${btn('getart','Load pack pictures',k?'':'go')}</div>`;return`<div class="row between"><h2>Sealed packs</h2><span class="row">${l.length&&WEB?btn('packprices','Update prices','go'):''}${btn('bundle','Add packs','pk','data-kind="pack"')}</span></div><p class="soft">Prices set themselves: ${usd(S.pack.under)} under market, and never below ${usd(S.pack.floor)}. You can change both in Settings. ${PK.date?`Market prices are TCGplayer's from ${dmy(PK.date)}${age>6?`, ${age} days ago`:''}, thanks to tcgcsv.com.`:'Market prices haven\'t come in yet, so type your own for now.'}</p>${k?'':art}${l.map(b=>`<div class="box thing">${packet(b)}<div class="grow"><b>${esc(b.name)}</b><small>${esc(b.what)}</small><small>${b.mkt!=null?`Market ${usd(b.mkt)}`:PK.list.length?'No market price found':'No market price yet'}${b.own?' · your own price':''}${b.cost!=null?` · cost you ${usd(b.cost)} each`:''}</small>${b.qty&&b.price==null?'<small><b>Needs a price before buyers can see it.</b></small>':b.qty&&b.cost>b.price?'<small><b>Selling for less than it cost you.</b></small>':''}</div><b>${b.qty?`${b.qty} × ${b.price==null?'no price':usd(b.price)}`:'None left'}</b><span class="row">${b.qty?btn('quick','Open one','',`data-k="opened" data-t="opened 1 ${esc(b.name)} ${esc(b.what)}${/\b(pack|booster)\b/i.test(b.what)?'':' pack'}"`):''}${btn('bundle','Edit','',`data-id="${b.id}"`)}</span></div>`).join('')||blank('sunflower','No packs yet','Pick the set and the kind of pack, and the price fills itself in.')}${k?art:''}`},
look(){return`<div class="row between"><h2>Cards I want</h2>${btn('newlook','Add a card','pk')}</div><p class="soft">Buyers see this list with pictures on the front of the shop.</p><div class="list">${S.look.map(i=>`<article class="tile">${pic(i,'div')}<div><b>${esc(i.name)}</b><small>${esc(lookSub(i))}</small><small>Need ${i.qty} · Market ${i.mkt==null?'unknown':usd(i.mkt)}${i.offer!=null?` · Offer ${usd(i.offer)}`:''}</small><div class="row">${btn('gotlook','Got one','go',`data-id="${i.id}"`)}${btn('editlook','Edit','',`data-id="${i.id}"`)}</div></div></article>`).join('')}</div>${S.look.length?'':blank('cornflower','Nothing on the list yet','Add the cards you hope someone brings you.')}`},
buyers(){return`<div class="row between"><h2>Buyers</h2>${btn('person','Add buyer','pk')}</div><p class="soft">1 point for each $1. ${S.loyal.need} points = ${usd(S.loyal.worth)} off. A flower with all its petals is a reward ready to use.</p>${S.people.slice().sort((a,b)=>b.spent-a.spent).map(p=>`<div class="box thing">${meter(p)}<div class="grow"><b>${esc(p.name)}</b><small>${p.visits} purchases · ${usd(p.spent)} spent${p.note?' · '+esc(p.note):''}</small>${p.credit?`<small><b>${usd(p.credit)} store credit</b></small>`:''}</div><b>${p.pts} points${p.pts>=S.loyal.need?' · reward ready':''}</b>${btn('person','Edit','',`data-id="${p.id}"`)}</div>`).join('')||blank('poppy','No buyers yet','You can also add one while finishing a sale.')}`},
stats(){const sold=sales(),net=sumUp(ledger()),day=dayOf(Date.now()),wk=new Date(day);wk.setDate(wk.getDate()-6);const k=(t,v,s='')=>`<div class="box">${t}<b>${v}</b><small>${s}</small></div>`,today=sold.filter(o=>o.at>=day),week=sold.filter(o=>o.at>=wk),live=S.items.filter(i=>i.qty>0),m=live.filter(i=>i.mkt!=null);
 const top={};sold.forEach(o=>o.lines.forEach(l=>{const t=top[l.k+l.id]||={name:l.name,sub:l.sub,n:0};t.n+=l.qty}));
 const days={};sold.forEach(o=>{const d=dayOf(o.at);(days[d]||=[]).push(o)});const lines=(a,e)=>a.join('')||`<p class="soft">${e}</p>`,ln=(a,b)=>`<div class="line row between"><span>${a}</span><b>${b}</b></div>`;
 const off=m.filter(i=>i.mkt>=100&&(i.price<i.mkt*.8||i.price>i.mkt*1.4)),old=live.filter(i=>i.added<Date.now()-30*864e5&&!sold.some(o=>o.lines.some(l=>l.k==='i'&&l.id===i.id)));
 return`<h2>Stats</h2><div class="kpi" style="margin-top:12px">${k('Sold today',usd(sum(today,o=>o.total)),today.length+' sales')}${k('Last 7 days',usd(sum(week,o=>o.total)),week.length+' sales')}${k('All time',usd(sum(sold,o=>o.total)),sold.length+' sales')}${k('Profit',net.net<0?signed(net.net):usd(net.net),'Money in minus money out. See Money.')}${k('Stock at your prices',usd(sum(live,i=>i.qty*i.price)),sum(live,i=>i.qty)+' cards')}${k('Stock at market',usd(sum(m,i=>i.qty*i.mkt)),`${m.length} of ${live.length} entries have a market price`)}${k('Cash paid for trade-ins',usd(sum(S.trades.filter(t=>!t.undone&&t.kind==='cash'),t=>t.amount)))}${k('Store credit you owe',usd(sum(S.people,p=>p.credit||0)))}</div>
 <h3>Best sellers</h3>${lines(Object.values(top).sort((a,b)=>b.n-a.n).slice(0,10).map(t=>ln(esc(t.name)+`<small>${esc(t.sub)}</small>`,t.n+' sold')),'No sales yet.')}
 <h3>Sales by day</h3>${lines(Object.entries(days).sort((a,b)=>b[0]-a[0]).slice(0,14).map(([d,o])=>ln(new Date(+d).toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'}),`${usd(sum(o,x=>x.total))} · ${o.length} sales`)),'No sales yet.')}
 <h3>Prices far from market</h3>${lines(off.slice(0,20).map(i=>ln(esc(i.name)+`<small>${esc(sub(i))}</small>`,`${usd(i.price)} / market ${usd(i.mkt)}`)),'Nothing stands out.')}
 <h3>Not moving (30+ days, none sold)</h3>${lines(old.slice(0,20).map(i=>ln(esc(i.name)+`<small>${esc(spot(i))}</small>`,usd(i.price))),'None. Good candidates for bundles will show here.')}`},
all(){const left=z=>info.pics-idx[z].size,gb=z=>{const m=left(z)*SIZE[z][2];return m>1000?(m/1000).toFixed(1)+' GB':Math.ceil(m)+' MB'},row=(z,t,d)=>`<div class="box row between"><div class="grow"><b>${t}</b><small>${d}</small><small>${idx[z].size.toLocaleString()} of ${info.pics.toLocaleString()} saved</small></div>${left(z)>0?btn('getpics',`${idx[z].size?'Continue':'Download'} (${gb(z)} left)`,'go',`data-z="${z}" ${job?'disabled':''}`):'<b>Done</b>'}</div>`,sharp=left('n')<=0;
 return`<h2>All Magic cards</h2><p>Every printed Magic card, saved here so you can look up and add any card with no internet.</p>${job?`<div class="deal row between"><span class="cprog" id="cprog">${esc(job.text)}</span>${btn('stopjob','Pause')}</div><p class="soft">Keep this app on the screen and the tablet plugged in. It's fine to keep using the shop. If the Wi-Fi drops for a moment, it carries on by itself.</p>`:''}
 <div class="box row between"><div class="grow"><b>1. Cards and prices</b><small>${info?`${info.count.toLocaleString()} cards, ready offline. Prices from ${new Date(info.date).toLocaleDateString()}`:'Names, sets, card text and TCGplayer market prices'}</small></div>${info?btn('getcards','Update every price (up to 56 MB)','go',job?'disabled':''):btn('bundled','Download (7 MB)','pk',job?'disabled':'')}</div>
 ${info?(sharp&&left('s')>0?'<div class="box row between"><div class="grow"><b>2. Small pictures</b><small>Not needed. You have the sharp ones.</small></div></div>':row('s','2. Small pictures (optional)','Quicker to get. A little soft when shown large.'))+row('n','3. Sharp pictures (optional)','Clear at full size. Needs a lot of time on good Wi-Fi.'):''}<p class="soft">Cards you own or want save their own pictures. Sets 2 and 3 are for all the other cards: without them, a card you look up offline shows a drawing. One set is enough. Use Wi-Fi, not your phone's hotspot. The newest cards download first, and nothing is lost if you pause or lose Wi-Fi.</p>`},
settings(){return`<h2>Settings</h2><form data-f="settings" class="box"><h3 style="margin-top:0">Your shop</h3><div class="f"><label>Shop name<input name="shop" value="${esc(S.shop)}" maxlength="40" required></label><label>Line under the name (optional)<input name="tag" value="${esc(S.tag)}" maxlength="80"></label><label>Seller PIN (4 to 8 digits)<input name="pin" value="${esc(S.pin)}" inputmode="numeric" pattern="[0-9]{4,8}" autocomplete="off"></label><label>Logo or photo (optional)<input type="file" name="logo" accept="image/*"></label><label>Points for a reward<input name="need" type="number" min="1" value="${S.loyal.need}" required></label><label>Reward is worth ($)<input name="worth" type="number" min="0.01" step="0.01" value="${S.loyal.worth/100}" required></label><label>Trade credit (% of market)<input name="trade" type="number" min="1" max="100" value="${S.rates.trade}" required></label><label>Trade-in for cash (% of market)<input name="cash" type="number" min="1" max="100" value="${S.rates.cash}" required></label><label>Sealed packs: how much under market ($)<input name="under" type="number" min="0" step="0.01" value="${(S.pack.under/100).toFixed(2)}" required></label><label>Sealed packs: lowest price ($)<input name="floor" type="number" min="0" step="0.01" value="${(S.pack.floor/100).toFixed(2)}" required></label><label>Sealed packs: cents in prices<select name="round"><option value="">Exact, like $8.43</option><option value="1" ${S.pack.round?'selected':''}>Whole dollars, like $8</option></select></label></div><div class="row"><button class="go">Save settings</button>${S.logo?btn('nologo','Remove logo','','type="button"'):''}</div><p class="soft">The PIN keeps buyers out of your side of the app. It isn't strong security. Write it down somewhere, because there is no reset button.</p></form>
 <div class="box"><h3 style="margin-top:0">Look of the shop</h3><div class="looks">${LOOKS.map(([k,t])=>`<button class="thumb" data-look="${k}" data-a="theme" data-k="${k}" aria-pressed="${!S.scene&&root.dataset.look===k}"><span>${t}</span></button>`).join('')}${S.ownScene?`<button class="thumb own" data-a="myscene" aria-pressed="${!!S.scene}"><i data-pic="pscene"></i><span>My own picture</span></button>`:''}</div><label style="max-width:460px">Or use your own picture at the top of the shop<input type="file" id="scenepic" accept="image/*"></label><p class="soft">Binder covers are designed under Binders, and packs and bundles under Packs and Deals.</p></div>
 <div class="box"><h3 style="margin-top:0">Backup</h3><p>Your shop is stored only on this tablet. If the tablet is lost or broken, or Chrome's site data is cleared, a backup file you sent somewhere else is the only copy.</p><p class="soft">Last backup: ${S.backup?new Date(S.backup).toLocaleString():'never'}</p><div class="row">${navigator.share&&navigator.canShare?btn('share','Send a backup','pk'):''}${btn('backup','Save a backup to Downloads',navigator.share?'':'pk')}</div><label style="margin-top:16px;max-width:460px">Restore from a backup file<input type="file" id="restore" accept=".json,.txt,application/json,text/plain"></label></div>
 <div class="box"><h3 style="margin-top:0">Safety copies on this tablet</h3><p>The app keeps one copy a day by itself, for mistakes like deleting the wrong thing. They don't help if the tablet is lost.</p><div class="row">${copies.slice(0,14).map(k=>btn('copy',new Date(k.slice(5,15)+'T12:00').toLocaleDateString([],{month:'short',day:'numeric'})+esc(k.slice(15)),'',`data-k="${esc(k)}"`)).join('')||'<span class="soft">The first one is made the next time you open the shop.</span>'}</div>
 <p class="soft">${guarded?'Protected: Android will not clear this shop to free up space.':'Not protected yet. Android could clear the shop if the tablet gets very full.'} ${room}</p>${guarded?'':btn('stay','Ask Android to protect it')}</div>
 <div class="box"><h3 style="margin-top:0">About</h3>${WEB&&!installed()?`<p>${btn('install','Add to home screen','go')}</p>`:''}<p class="soft">Version ${esc(root.dataset.ver)}. ${WEB?'Updates arrive when the tablet has internet, and never touch your cards or sales.':'This is the single-file version. It does not update by itself.'}</p>${fine.replace('class="foot"','class="soft"')}</div>
 <div class="box"><h3 style="margin-top:0">Start over</h3><p>Erases every card, sale, buyer and safety copy on this device. Use this to clear the samples.</p>${btn('wipe','Erase everything','bad')}</div>`}};
function seller(){const n=openOrders().length,stale=hasData(S)&&S.backup<Date.now()-864e5;
 return`<div class="desk"><nav>${[['orders','Orders',n],['money','Money',S.log.filter(e=>e.amt==null).length],['cards','Cards'],['trades','Trade-ins',S.intake.length],['binders','Binders'],['packs','Packs'],['look','Want list'],['deals','Deals'],['buyers','Buyers'],['stats','Stats'],['all','All cards'],['settings','Settings']].map(([k,t,c])=>btn('tab',`${ic(k)}<span>${t}</span>${c?`<i class="n">${c}</i>`:''}`,'',`data-t="${k}" aria-pressed="${U.tab===k}"`)).join('')}</nav><div>
 <header><h1>${emblem()}<span>${esc(S.shop)}</span></h1><span class="row">${btn('quick',ic('log')+'Quick log','pk quick')}${btn('tobuyer','Hand to buyer','go')}</span></header>${warn?`<div class="warn">${esc(warn)}</div>`:''}${job?.big&&U.tab!=='all'?`<div class="note"><span class="cprog">${esc(job.text)}</span>${btn('stopjob','Pause')}</div>`:''}${want&&!job&&info&&idx[want].size<info.pics&&U.tab!=='all'?`<div class="note"><span>The picture download stopped at ${idx[want].size.toLocaleString()} of ${info.pics.toLocaleString()}. What was saved is kept.</span><span class="row">${btn('getpics','Continue','pk',`data-z="${want}"`)}${btn('nopics','Not now')}</span></div>`:''}${update.ready&&!job?.big?`<div class="note"><span>A new version of the app is ready. Your cards and sales stay as they are.</span>${btn('update','Update now','pk')}</div>`:''}${stale?`<div class="note"><span>Last backup: ${ago(S.backup)}</span>${btn(navigator.share&&navigator.canShare?'share':'backup','Back up now','go')}</div>`:''}<main>${T[U.tab]()}</main></div></div>`}
// ---- the profit chart: one line, drawn to fit the screen ----
function drawProfit(){const fig=$('profit');if(!fig)return;const all=daily(ledger()),P=U.span?all.slice(-1-U.span):all,W=Math.max(280,fig.clientWidth),H=250,L=56,R=84,top=16,low=30,n=P.length;
 const lo=Math.min(0,...P.map(p=>p.run)),hi=Math.max(0,...P.map(p=>p.run)),raw=Math.max(100,(hi-lo)/4),mag=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].map(m=>m*mag).find(s=>s>=raw-1e-9),y0=Math.floor(lo/step)*step,y1=Math.max(y0+step,Math.ceil(hi/step)*step);
 const x=i=>L+i*(W-L-R)/(n-1),y=v=>top+(y1-v)*(H-top-low)/(y1-y0),f=v=>v.toFixed(1),whole=v=>(v<0?'−':'')+'$'+Math.abs(v/100).toLocaleString(),end=P[n-1],line=P.map((p,i)=>`${i?'L':'M'}${f(x(i))} ${f(y(p.run))}`).join('');
 const ticks=[];for(let v=y0;v<=y1+1;v+=step)ticks.push(Math.round(v));
 const count=Math.min(n,Math.max(2,Math.min(6,Math.floor((W-L-R)/92)+1))),days=[...new Set(Array.from({length:count},(_,k)=>Math.round(k*(n-1)/(count-1))))];
 let ey=y(end.run);const zero=y(0);if(Math.abs(ey-zero)<17)ey=zero+(end.run<0?17:-17);
 fig.innerHTML=`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" tabindex="0" role="img" aria-label="Profit from ${dmy(P[0].d)} to ${dmy(end.d)}. Now ${signed(end.run)}. Every day is in the table below.">
 ${ticks.filter(v=>v).map(v=>`<path class="grid" d="M${L} ${f(y(v))}H${W-R}"/>`).join('')}${ticks.map(v=>`<text class="ax" x="${L-9}" y="${f(y(v)+4.5)}" text-anchor="end">${whole(v)}</text>`).join('')}
 ${days.map(i=>`<text class="ax" x="${f(x(i))}" y="${H-8}" text-anchor="${i===0?'start':i===n-1?'end':'middle'}">${dmy(P[i].d)}</text>`).join('')}
 <path class="wash" d="M${f(x(0))} ${f(zero)}${line.replace('M','L')}L${f(x(n-1))} ${f(zero)}Z"/><path class="even" d="M${L} ${f(zero)}H${W-R}"/><text class="ax" x="${W-R+12}" y="${f(zero+4.5)}">Break even</text>
 <path class="run" d="${line}"/><circle class="dot" cx="${f(x(n-1))}" cy="${f(y(end.run))}" r="5"/><text class="now" x="${W-R+12}" y="${f(ey+5)}">${signed(end.run)}</text><g class="look" hidden><path class="hair"/><circle class="dot" r="5"/></g></svg><div class="tip" hidden></div>`;
 const svg=fig.firstChild,g=svg.querySelector('.look'),tip=fig.lastChild;let at=n-1;
 const show=i=>{at=Math.max(0,Math.min(n-1,i));const p=P[at],px=x(at);g.removeAttribute('hidden');g.firstChild.setAttribute('d',`M${f(px)} ${top}V${H-low}`);g.lastChild.setAttribute('cx',f(px));g.lastChild.setAttribute('cy',f(y(p.run)));tip.hidden=false;tip.innerHTML=`<b>${signed(p.run)}</b><span>${dmy(p.d)}</span>${p.in?`<span>In <b>${usd(p.in)}</b></span>`:''}${p.out?`<span>Out <b>${usd(p.out)}</b></span>`:''}`;const w=tip.offsetWidth;tip.style.left=Math.max(0,Math.min(W-w,px+(px>W/2?-w-12:12)))+'px'},hide=()=>{g.setAttribute('hidden','');tip.hidden=true};
 svg.onpointermove=svg.onpointerdown=e=>show(Math.round((e.clientX-svg.getBoundingClientRect().left-L)/((W-L-R)/(n-1))));svg.onpointerleave=e=>{if(e.pointerType==='mouse')hide()};svg.onfocus=()=>{if(svg.matches(':focus-visible'))show(at)};svg.onblur=hide;
 svg.onkeydown=e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();e.stopPropagation();show(at+d)}}}
let sizing=0;addEventListener('resize',()=>{clearTimeout(sizing);sizing=setTimeout(drawProfit,120)});
const nameOf=e=>e.id?'#'+e.id:e.form&&e.name?`form[data-f="${e.form.dataset.f}"] [name="${e.name}"]`:'';
const trail=(e,top)=>{const l=[];for(;e&&e!==top;e=e.parentNode)l.unshift(e);return l};
// Swaps in the new screen around the box being typed in. The box itself never leaves the page, so the on-screen keyboard stays open and keeps every letter.
function weave(app,box,a,b){const o=trail(a,app),n=trail(b,box);if(o.length!==n.length||o.some((e,k)=>e.tagName!==n[k].tagName))return false;
 o.reduce((from,e,k)=>{const x=n[k],to=x.parentNode;while(e.previousSibling)e.previousSibling.remove();while(e.nextSibling)e.nextSibling.remove();while(to.firstChild!==x)from.insertBefore(to.firstChild,e);while(x.nextSibling)from.append(x.nextSibling);
  for(const{name}of[...e.attributes])if(!x.hasAttribute(name))e.removeAttribute(name);for(const{name,value}of[...x.attributes])if(e.getAttribute(name)!==value)e.setAttribute(name,value);return e},app);return true}
function render(){const app=$('app'),box=document.createElement('div'),a=document.activeElement,typing=a&&app.contains(a)&&/INPUT|SELECT|TEXTAREA/.test(a.tagName)&&a.type!=='file'&&nameOf(a),typed=[...app.querySelectorAll('form [name]')].filter(e=>e.type!=='file'&&e.value!==e.defaultValue).map(e=>[e.name,e.value]),keep=[...app.querySelectorAll('[data-keep]')].map(e=>[e.dataset.keep,e.scrollLeft,e.scrollTop]);
 box.innerHTML=U.side==='buyer'?buyer():seller();const b=typing&&box.querySelector(typing);
 if(!b||!weave(app,box,a,b))app.replaceChildren(...box.childNodes);else{const v={q:U.q,aq:U.aq,nick:U.nick}[a.id];if(v!=null&&v!==a.value)a.value=v}
 document.body.className=U.side+(U.side==='buyer'&&binder(U.btab)&&!U.q.trim()?' reading':'');document.title=S.shop;
 for(const[k,x,y]of keep){const e=app.querySelector(`[data-keep="${k}"]`);if(e){e.scrollLeft=x;e.scrollTop=y}}for(const[n,v]of typed){const e=app.querySelector(`form [name="${n}"]`);if(e&&e!==a)e.value=v}hydrate();drawProfit()}
two.addEventListener('change',()=>render());alone.addEventListener('change',()=>{if(U.side==='seller')render()});

// ---- pop-up forms ----
function open(h){$('panel').innerHTML=h;$('sheet').classList.add('on');$('panel').scrollTop=0;hydrate();$('panel').querySelector('[autofocus]')?.focus()}
function close(){$('sheet').classList.remove('on');$('panel').innerHTML='';prints=[];after=note=null;fromBox=''}
let tt;function toast(m){if(!m)return;$('toast').textContent=m;$('toast').classList.add('on');clearTimeout(tt);tt=setTimeout(()=>$('toast').classList.remove('on'),3200)}
const end=(id,del)=>`<div class="row end"><button class="pk">Save</button>${btn('close','Cancel','','type="button"')}${id?btn(del,'Delete','bad',`type="button" data-id="${id}"`):''}</div>`;
const inp=(l,n,v='',x='')=>`<label>${l}<input name="${n}" value="${esc(v)}" ${x}></label>`,cash=(l,n,v,x='')=>inp(l,n,v==null?'':(v/100).toFixed(2),`type="number" min="0" step="0.01" inputmode="decimal" ${x}`);
const flowerPick=(v,l='Flowers')=>`<fieldset class="pickf"><legend>${l}</legend>${FLOWERS.map(([k,t])=>`<label data-flower="${k}"><input type="radio" name="flower" value="${k}" ${v===k?'checked':''}><i class="posy"></i>${t}</label>`).join('')}</fieldset>`;
const clothPick=v=>`<fieldset class="pickf"><legend>Cover color</legend>${CLOTH.map(([k,t])=>`<label><input type="radio" name="cloth" value="${k}" ${(v||'')===k?'checked':''}><i class="sw" ${k?`style="--cloth:${k}"`:''}></i>${t}</label>`).join('')}</fieldset>`;
const SIZES=[['3x3','9 (3 by 3)'],['2x2','4 (2 by 2)'],['4x3','12 (4 by 3)']];
// Shows the binder cover while it is being designed.
function designShow(f){const d=Object.fromEntries(new FormData(f)),b=binder(f.dataset.id)||{id:'new'},ph=f.photo.files[0];if(f.src&&f.srcOf!==ph){URL.revokeObjectURL(f.src);f.src=''}if(ph&&!f.src){f.src=URL.createObjectURL(ph);f.srcOf=ph}$('ownpic').hidden=d.art!=='photo';const n=d.size.split('x').reduce((a,b)=>a*b,1)*(+d.pages||0);$('holds').textContent=n?`Room for ${n.toLocaleString()} different cards.`:'';$('preview').innerHTML=cover({...b,...d,name:d.name||'New binder',src:f.src||''},'div');hydrate()}
function findForm(){open(`<h2>${findFor==='look'?'Add a card you want':findFor==='trade'?'Card they are trading':'Add a card'}</h2><form data-f="find"><div class="f"><label class="wide">Card name, and the set if you know it (like: arcane signet fallout)<input id="find" name="q" autofocus required autocomplete="off"></label></div><p class="soft">Quickest for newer cards: the letters and number at the bottom of the card, like pip 224.</p><div class="row"><button class="pk">Find</button>${btn('manual','Type it in myself','','type="button"')}${btn('close','Close','','type="button"')}</div></form><div id="found"></div>`)}
// A card being taken out of box 3 keeps its count and what it cost.
let fromBox='';const boxed=()=>{const l=fromBox&&findFor==='item'&&S.intake.find(l=>l.id===fromBox);return!l?{}:l.pile?{from:l.id}:{from:l.id,qty:l.qty,cost:l.cost}};
const asItem=c=>({id:c.id,name:c.name,text:textOf(c),...metaOf(c)});
function showPrints(add){
 const ws=$('pf')?findCard.split($('pf').value):[],one=$('ps')?.value||'',r=prints.map(c=>[one&&c.set!==one?0:findCard.fits(c,ws,mixed),c]).filter(x=>x[0]).sort((a,b)=>b[0]-a[0]).map(x=>x[1]),from=add?shown:0,left=r.length-(shown=from+PAGE);
 $('nopic').hidden=navigator.onLine||r.slice(0,shown).every(c=>idx.s.has(c.id)||idx.n.has(c.id)||S.items.some(i=>i.sid===c.id));
 const html=r.slice(from,shown).map(c=>`<article class="tile"><div class="pic" data-pic="${esc(c.id)}" ${imgOf(c,'small')?`data-far="${esc(imgOf(c,'small'))}"`:''}>${face(asItem(c))}</div><div><b>${mixed?esc(c.name):setMark(c.set)+esc(c.set_name)}</b><small>${esc(c.set.toUpperCase())} #${esc(c.collector_number)}</small>${akaOf(c)?`<small>Printed as ${esc(akaOf(c))}</small>`:''}<small>${c.finishes.map(f=>`${FIN[f]} ${mktOf(c,f)==null?'no price':usd(mktOf(c,f))}`).join(' · ')}</small>${btn('pick','Use this one','go',`data-id="${esc(c.id)}"`)}</div></article>`).join('');
 if(add)$('plist').insertAdjacentHTML('beforeend',html);else $('plist').innerHTML=html||(prints.length?'<p class="soft">None fit that. Clear the box to see them all again.</p>':'');
 $('pmore').innerHTML=left>0?btn('moreprints',`Show ${Math.min(PAGE,left)} more (${left.toLocaleString()} left)`,'go'):'';hydrate()}
function cardForm(i,c){
 const nw=!i.id,man=!c&&!i.sid,b=i.bin||U.where,at=nw&&b!=='home'?free(b):i;
 open(`<h2>${nw?'Add':'Edit'} ${esc(i.name||'a card')}</h2><p class="soft">${setMark(i.code)}${esc([i.set,i.num&&'#'+i.num].filter(Boolean).join(' '))}</p><form data-f="card" data-id="${i.id||''}"><div class="f">
 ${man?inp('Card name','name',i.name,'required')+inp('Set name','set',i.set)+inp('Set code','code',i.code,'maxlength="6"')+inp('Card number','num',i.num)+'<label class="wide">Photo (optional)<input type="file" name="photo" accept="image/*"></label>':''}
 <label>Finish<select name="fin" id="fin">${(c?.finishes||Object.keys(FIN)).map(f=>`<option value="${f}" ${i.fin===f?'selected':''}>${FIN[f]}</option>`).join('')}</select></label>
 <label>Condition<select name="cond">${COND.map(x=>`<option ${i.cond===x?'selected':''}>${x}</option>`).join('')}</select></label>
 ${inp('How many','qty',i.qty??1,`type="number" min="${nw?1:0}" max="9999" step="1" required`)}${cash('Your price ($)','price',i.price??i.mkt,'required')}${cash('What you paid (optional)','cost',i.cost)}
 <label>Where it is<select name="bin" id="bin">${binOpts(b)}</select></label>${inp('Page','page',at.page??'','type="number" min="1" max="500" id="page"')}${inp('Pocket','slot',at.slot??'','type="number" min="1" max="6000" id="slot"')}</div><p class="soft" id="count"></p>
 <p class="soft" id="mk">Market: ${i.mkt==null?'unknown':usd(i.mkt)}</p>${end(i.id,'delcard')}</form>`);
 after={i,c}}
function lookForm(i,c){const man=!i.sid;open(`<h2>${i.id?'Edit':'Want'} ${esc(i.name||'a card')}</h2><p class="soft">${setMark(i.code)}${esc([i.set,i.num&&'#'+i.num].filter(Boolean).join(' '))}</p><form data-f="look" data-id="${i.id||''}"><div class="f">${man?inp('Card name','name',i.name,'required')+'<label class="wide">Photo (optional)<input type="file" name="photo" accept="image/*"></label>':''}<label>Which printing<select name="any"><option value="1" ${i.any!==false?'selected':''}>Any printing is fine</option>${man?'':`<option value="" ${i.any===false?'selected':''}>Only this one</option>`}</select></label>${man?'':`<label>Finish<select name="fin">${(c?.finishes||Object.keys(FIN)).map(f=>`<option value="${f}" ${i.fin===f?'selected':''}>${FIN[f]}</option>`).join('')}</select></label>`}${inp('How many','qty',i.qty??1,'type="number" min="1" max="999" required')}${cash("Most you'll give, shown to buyers (optional)",'offer',i.offer)}</div>${end(i.id,'dellook')}</form>`);after={i,c}}
function tradeForm(i,c){const man=!c;open(`<h2>${esc(i.name||'Their card')}</h2><p class="soft">${setMark(i.code)}${esc([i.set,i.num&&'#'+i.num].filter(Boolean).join(' '))}</p><form data-f="trade"><div class="f">${man?inp('Card name','name',i.name,'required')+inp('Set name','set','')+inp('Set code','code','','maxlength="6"')+inp('Card number','num',''):''}<label>Finish<select name="fin" id="fin">${(c?.finishes||Object.keys(FIN)).map(f=>`<option value="${f}">${FIN[f]}</option>`).join('')}</select></label><label>Condition<select name="cond">${COND.map(x=>`<option>${x}</option>`).join('')}</select></label>${inp('How many','qty',1,'type="number" min="1" max="999" required')}${cash('Value of one ($)','price',i.mkt,'required')}</div><p class="soft" id="mk">Market: ${i.mkt==null?'unknown':usd(i.mkt)}</p><div class="row"><button class="pk">Add to trade</button>${btn('close','Cancel','','type="button"')}</div></form>`);after={i,c}}
function dealForm(d={type:'nfor',n:5,on:true}){open(`<h2>${d.id?'Edit':'New'} deal</h2><form data-f="deal" data-id="${d.id||''}"><div class="f">${inp('Name buyers see','name',d.name,'required maxlength="50"')}<label>Kind<select name="type" id="dtype">${[['nfor','Several for one price'],['free','Buy some, get one free'],['gift','Spend enough, free pack'],['spend','Spend enough, % off']].map(([k,t])=>`<option value="${k}" ${d.type===k?'selected':''}>${t}</option>`).join('')}</select></label>
 <span data-for="nfor free">${inp('<span id="nlab"></span>','n',d.n||5,'type="number" min="2" max="500"')}</span><span data-for="nfor">${cash('Price for all of them ($)','price',d.price)}</span><span data-for="nfor free"><label>What it's for<select name="bin">${binOpts(d.bin,'Any single cards')}<option value="packs" ${d.bin==='packs'?'selected':''}>Sealed packs</option></select></label></span><span data-for="nfor free gift">${cash('Leave out anything priced over ($)','cap',d.cap)}</span><span data-for="spend gift">${cash('When they spend ($)','min',d.min)}</span><span data-for="spend">${inp('Percent off','pct',d.pct||10,'type="number" min="1" max="100"')}</span></div>${end(d.id,'deldeal')}</form>`);dealShow()}
function dealShow(){const t=$('dtype').value;$('nlab').textContent=t==='free'?'How many, counting the free one':'How many in the deal';$('panel').querySelectorAll('[data-for]').forEach(e=>{const on=e.dataset.for.split(' ').includes(t);e.hidden=!on;e.querySelectorAll('input,select').forEach(x=>{x.disabled=!on;x.required=on&&(x.name!=='bin')&&!(x.name==='cap'&&t==='free')})})}
function orderForm(o){
 const lines=o.lines.map(l=>`<div class="line row between"><div><b>${l.qty} × ${esc(l.name)}</b><small>${esc(l.sub)}</small><small>${esc(l.spot)}</small></div><b>${usd(l.qty*l.price)}</b></div>`).join(''),w=(o.wants.length?`<h3>Bring next time</h3>${o.wants.map(x=>`<div>${esc(x.name)} <span class="soft">${esc(x.sub)}</span></div>`).join('')}`:'')+(o.haves?.length?`<h3>They have for you</h3>${o.haves.map(x=>`<div>${esc(x.name)} <span class="soft">${esc(x.sub)}</span></div>`).join('')}`:'');
 const head=`<h2>Order ${o.n}${o.nick?' · '+esc(o.nick):''}</h2>${lines}${o.deal?`<div class="deal">${esc(o.deal.name)}: −${usd(o.deal.off)}</div>`:''}${w}`;
 if(o.status!=='open'){open(`${head}<p class="pr">${o.status==='sold'?`${usd(o.total)} · ${esc(o.pay)}${o.credit?` (${usd(o.credit)} from store credit)`:''}`:'Canceled'}</p><div class="row">${o.status==='sold'?btn('undo','Undo this sale','bad',`data-n="${o.n}"`):''}${btn('close','Close')}</div>`);return}
 const p=S.people.find(p=>norm(p.name)===norm(o.nick)&&o.nick);
 open(`${head}<form data-f="sell" data-n="${o.n}"><div class="f"><label>Buyer<select name="who" id="who"><option value="">No rewards account</option>${o.nick&&!p?`<option value="+" selected>New: ${esc(o.nick)}</option>`:''}${S.people.map(x=>`<option value="${x.id}" ${x===p?'selected':''}>${esc(x.name)} (${x.pts} points)</option>`).join('')}</select></label><label>Paid with<select name="pay">${PAY.map(x=>`<option>${x}</option>`).join('')}</select></label>${cash('Final price ($)','total',o.total,'required id="final"')}</div><label class="ck" id="rw" hidden><input type="checkbox" name="reward" id="reward"><span>Use ${S.loyal.need} points for ${usd(S.loyal.worth)} off</span></label><label class="ck" id="cr" hidden><input type="checkbox" name="credit" id="credit"><span id="crt"></span></label><p class="pr" id="due"></p><div class="row"><button class="pk">Paid, finish sale</button>${btn('close','Not yet','','type="button"')}${btn('cancel','Cancel order','bad',`type="button" data-n="${o.n}"`)}</div></form>`);after={o};rewardShow()}
function rewardShow(){const p=S.people.find(p=>p.id===$('who').value),can=!!p&&p.pts>=S.loyal.need&&after.o.total>0;$('rw').hidden=!can;if(!can&&$('reward').checked){$('reward').checked=false;$('final').value=(after.o.total/100).toFixed(2)}const c=p?.credit||0;$('cr').hidden=!c;$('credit').checked=c>0&&after.o.total>0;$('crt').textContent=`Use store credit (${usd(c)} available)`;due()}
function due(){const p=S.people.find(p=>p.id===$('who').value),t=cents($('final').value)||0,c=$('credit').checked?Math.min(p?.credit||0,t):0;$('due').textContent='Collect '+usd(t-c)}
function packForm(b){const nw=!b;open(`<h2>${nw?'Add sealed packs':'Edit sealed pack'}</h2><form data-f="pack" data-id="${b?.id||''}"><div class="f">${inp('Set name','name',b?.name,`required maxlength="50" autocomplete="off" ${nw?'autofocus':''}`)}${inp('Kind (play, collector, promo)','what',b?.what,'maxlength="60" autocomplete="off"')}<div class="row wide" id="packhits"></div>${inp(nw?'How many':'How many you have','qty',b?.qty??1,'type="number" min="0" inputmode="numeric" required')}${nw?cash('What you paid for all of them (0 if you won them)','paid',null):cash('What one cost you (optional)','cost',b.cost)}<div class="deal wide" id="packsay"></div><label class="ck" id="ownck"><input type="checkbox" name="own" ${b?.own?'checked':''}><span>Set my own price</span></label><span id="ownprice">${cash('Price ($)','price',b?.price)}</span><div class="wide" id="packart"></div><label class="wide">Your own photo (optional)<input type="file" name="photo" accept="image/*"></label></div>${nw?'<p class="soft">What you paid is logged as money spent today. Leave it empty for packs you already had.</p>':''}${flowerPick(b?.flower||FLOWERS[(S.bundles.filter(x=>x.kind==='pack').length*3+4)%9][0])}${end(b?.id,'delbundle')}</form>`);packShow()}
// Fills in the market price while the pack is being picked, and offers the packs that fit what was typed.
function packShow(){const f=$('panel').querySelector('form[data-f=pack]');if(!f)return;const had=!f.dataset.id&&S.bundles.find(b=>b.kind==='pack'&&b.qty>0&&readNote.packKey(b.name,b.what)===readNote.packKey(f.name.value,f.what.value)),q=readNote.squash(f.name.value),k=readNote.squash(f.what.value),p=f.name.value.trim()&&packOf(f.name.value,f.what.value),exact=isPack(p,f.name.value,f.what.value),hits=exact?[]:PK.list.filter(p=>q||k?readNote.squash(p.name).includes(q)&&readNote.squash(p.what).includes(k):/^(play|draft|)$/.test(readNote.packKind(p.what))).slice(0,8),price=p&&autoPack(p.mkt);
 $('packhits').innerHTML=hits.map(p=>btn('packpick',`${esc(p.name)} <span class="soft">${esc(p.what)} · ${usd(p.mkt)}</span>`,'',`type="button" data-n="${esc(p.name)}" data-w="${esc(p.what)}"`)).join('');
 $('packsay').hidden=!f.name.value.trim();$('packsay').textContent=(had?`You already have ${had.qty}. These get added to them. `:'')+(p?`${exact?'':p.what+'. '}Market ${usd(p.mkt)} on ${dmy(PK.date)}. Buyers pay ${usd(price)}${price===S.pack.floor&&price>p.mkt-S.pack.under?', your lowest price':''}.`:hits.length?'Tap yours above, and the price fills itself in.':PK.list.length?'No market price for this one, so set your own.':'Market prices haven\'t come in yet, so set your own price for now.');
 showArt(f);
 $('ownck').hidden=!p&&!hits.length;$('ownprice').hidden=(!!p||hits.length>0)&&!f.own.checked;f.price.required=!$('ownprice').hidden}
// Offers the wrappers there are pictures of. A pack with its own photo keeps it until one is tapped.
function showArt(f){const l=f.name.value.trim()?artKeys(f.name.value,f.what.value):[],box=$('packart'),mine=bundle(f.dataset.id)||S.bundles.find(b=>b.kind==='pack'&&readNote.packKey(b.name,b.what)===readNote.packKey(f.name.value,f.what.value)),on=mine?mine.pic?'':artOf(mine):l[0];f.flower[0].closest('fieldset').hidden=l.length>0;const now=l.join()+(mine?.id||'');if(box.dataset.l===now)return;box.dataset.l=now;
 box.innerHTML=l.length?`<fieldset class="pickf arts"><legend>${mine?.pic?'Or use a real wrapper':l.length>1?'Which wrapper is yours?':'Buyers see this wrapper'}</legend>${l.map((k,n)=>`<label><input type="radio" name="art" value="${esc(k)}" aria-label="Wrapper ${n+1}" ${k===on?'checked':''}><span class="pic whole" data-pic="${esc(k)}"></span></label>`).join('')}</fieldset>`:'';hydrate()}
// The part of a product picture that isn't empty background. A photo of a real scene has no plain edge, so it stays whole.
function inside(b){
 const k=Math.min(1,480/Math.max(b.width,b.height)),w=Math.max(1,Math.round(b.width*k)),h=Math.max(1,Math.round(b.height*k)),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(b,0,0,w,h);
 const d=g.getImageData(0,0,w,h).data,at=(x,y)=>(y*w+x)*4,clear=d[3]<16,plain=n=>clear?d[n+3]<16:d[n+3]>239&&Math.max(...[0,1,2].map(i=>Math.abs(d[n+i]-d[i])))<14,all=[0,0,b.width,b.height];
 if(![at(w-1,0),at(0,h-1),at(w-1,h-1)].every(plain))return all;
 let l=w,t=h,r=-1,m=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!plain(at(x,y))){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);m=Math.max(m,y)}
 return(r-l)*(m-t)<w*h*.05?all:[l/k,t/k,Math.min(b.width-l/k,(r-l+1)/k),Math.min(b.height-t/k,(m-t+1)/k)]}
// JPEG has no see-through parts, so anything else is kept as WebP.
async function shrink(file,top=900,trim){const b=await createImageBitmap(file),[x,y,w,h]=trim?inside(b):[0,0,b.width,b.height],s=Math.min(1,top/h),c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(b,x,y,w,h,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,file.type==='image/jpeg'?'image/jpeg':'image/webp',.9))}
const toB64=b=>new Promise(r=>{const f=new FileReader;f.onload=()=>r(f.result);f.readAsDataURL(b)});
async function photo(f,x){const ph=f?.files[0];if(ph)try{await putPic('p'+x.id,x.kind==='pack'?await shrink(ph,1400,true):await shrink(ph));x.pic='p'+x.id}catch{toast('That photo could not be read.')}}

// ---- saving forms ----
const F={
async find(d){clearTimeout(typing);$('find')?.blur();const box=$('found');// closes the tablet's keyboard, which would cover the results
 box.innerHTML='<p>Looking...</p>';let l=[];try{
 if(info){await loadCat();if(!$('found'))return;const r=findCard.search(cat,d.q);if(r.exact||r.cards.length||r.sets.length)return showHits(r,true);
  if(/^\W*\d+[a-z]?\W*$/i.test(d.q))return void(box.innerHTML='<p class="deal">Add the letters of the set too, like pip 224. They are next to the number at the bottom of the card.</p>');
  l=findCard.near(cat,d.q)}
 // Not in the saved list. It may be brand new, so ask Scryfall before guessing at the spelling.
 if(!l.length||navigator.onLine)try{const r=await(l.length?Promise.race([lookup(d.q),wait(6000).then(()=>[])]):lookup(d.q));if(!$('found'))return;if(r.length||!l.length)return showFound(r)}catch(e){if(!l.length)throw e}
 if($('found'))showHits({cards:l},false,true)}catch(e){if($('found'))$('found').innerHTML=`<p class="deal">${esc(info&&!navigator.onLine?`No card like "${d.q}" in the saved list. Check the spelling. If it's brand new, update every price under All cards when you have internet.`:e.message)}</p>`}},
async look(d,f){const{i,c}=after,x=look(f.dataset.id)||{...i,id:uid()},nw=!i.id;Object.assign(x,{any:!!d.any,qty:+d.qty,offer:cents(d.offer)});if('name'in d)x.name=d.name.trim();if(d.fin){if(c)x.mkt=mktOf(c,d.fin);else if(x.fin!==d.fin)x.mkt=null;x.fin=d.fin}
 await photo(f.photo,x);if(nw)S.look.push(x);save();render();if(nw)findForm();else close();toast(`${x.name} is on your want list.`);if(c)grab(c).then(()=>render()).catch(()=>toast('Saved. Its picture will come by itself when there is internet.'))},
trade(d){const{i,c}=after;S.draft.push({...i,...(c?{}:{name:d.name.trim(),set:d.set.trim(),code:d.code.trim().toLowerCase(),num:d.num.trim()}),id:uid(),fin:d.fin,cond:d.cond,qty:+d.qty,mkt:cents(d.price)});save();render();findForm();toast(`Added. Credit ${usd(tradeSum('trade'))}, cash ${usd(tradeSum('cash'))}`);if(c)grab(c).then(()=>render()).catch(()=>{})},
endtrade(d){const k=d.kind,amt=cents(d.amount),base=tradeSum(k);if(!S.draft.length)return;let p=S.people.find(p=>p.id===d.who);const nm=d.nick.trim();
 if(!p&&nm){p=S.people.find(p=>norm(p.name)===norm(nm));if(!p){p={id:uid(),name:nm,note:'',pts:0,spent:0,visits:0,credit:0};S.people.push(p)}}
 if(k==='trade'&&!p)return toast('Pick a buyer or type a nickname, so the credit has somewhere to go.');
 const t={id:uid(),at:Date.now(),kind:k,amount:amt,count:sum(S.draft,l=>l.qty),name:p?.name||'',who:p?.id||null},n=t.count;
 S.draft.forEach(l=>S.intake.push({...l,trade:t.id,got:l.qty,cost:base?Math.round(pctOf(l,k)*amt/base):Math.round(amt/n)}));if(k==='trade')p.credit=(p.credit||0)+amt;S.trades.push(t);S.draft=[];save();close();render();toast(k==='trade'?`${p.name} now has ${usd(p.credit)} store credit.`:`Pay ${usd(amt)} cash.`)},
async card(d,f){
 const{i,c}=after,nw=!i.id,b=binder(d.bin);let page=null,slot=null;
 if(b){page=+d.page||0;slot=+d.slot||0;if(!page||!slot){({page,slot}=free(b.id))}if(slot>b.cols*b.rows)({page,slot}=pocketAt(b,slot))}
 const from=S.intake.find(l=>l.id===i.from),pile=from?.pile;if(from&&!pile&&+d.qty>from.qty)return toast(`Only ${from.qty} of these came in.`);const used=n=>{if(from&&!pile){from.qty-=n;if(from.qty<1)S.intake=S.intake.filter(l=>l!==from)}};
 const v={fin:d.fin,cond:d.cond,qty:+d.qty,price:cents(d.price),cost:cents(d.cost),bin:d.bin};
 if(c)Object.assign(v,{mkt:mktOf(c,d.fin)});
 if('name'in d)Object.assign(v,{name:d.name.trim(),set:d.set.trim(),code:d.code.trim().toLowerCase(),num:d.num.trim()});
 if(!nw&&v.qty<held('i',i.id))return toast('A waiting order needs more of this card than that. Finish or cancel the order first.');
 if(nw&&i.sid){const same=S.items.find(x=>x.sid===i.sid&&x.fin===v.fin&&x.cond===v.cond&&x.bin===v.bin&&x.qty>0);if(same){if(v.cost!=null)same.cost=same.cost==null?null:Math.round((same.cost*same.qty+v.cost*v.qty)/(same.qty+v.qty));same.qty+=v.qty;same.price=v.price;used(v.qty);save();render();from&&!pile?close():findForm();return toast(`You already had this one, so now it's ${same.qty} at ${usd(same.price)}.`)}}
 const t=b&&v.qty>0&&taken(b.id,page,slot,i.id);if(t)return toast(`That pocket already has ${t.name}.`);
 const x=nw?{...i,id:uid(),added:Date.now()}:item(i.id);delete x.from;if(x.fin!==v.fin&&!c)x.mkt=null;Object.assign(x,v,{page,slot});
 if(nw)S.items.push(x);used(v.qty);U.where=d.bin;await photo(f.photo,x);
 save();render();if(nw&&(!from||pile))findForm();else close();toast(`Saved ${x.name}. ${spot(x)}`);
 if(c)grab(c).then(()=>render()).catch(()=>toast('Card saved. Its picture will come by itself when there is internet.'))},
async binder(d,f){const[cols,rows]=d.size.split('x').map(Number),old=binder(f.dataset.id),n=cols*rows;
 if(old&&(old.cols!==cols||old.rows!==rows)){const m=S.items.filter(i=>i.bin===old.id&&i.qty>0).sort((a,b)=>a.page-b.page||a.slot-b.slot);if(m.length&&!confirm(`Change the pages to ${n} pockets? The ${m.length} card entries in this binder are placed again in the same order, from page 1.`))return;m.forEach((i,k)=>{i.page=Math.floor(k/n)+1;i.slot=k%n+1})}
 const b=old||{id:uid()};Object.assign(b,{name:d.name.trim(),cols,rows,pages:+d.pages||40,flower:d.flower,cloth:d.cloth,art:d.art});await photo(f.photo,b);if(!old)S.binders.push(b);save();close();render();toast(old?'Binder saved.':`${b.name} is ready. Pick it under Where it is when you add a card.`)},
deal(d,f){const v={name:d.name.trim(),type:d.type,n:+d.n||null,price:cents(d.price),cap:cents(d.cap),bin:d.bin||'',min:cents(d.min),pct:+d.pct||null},o=S.deals.find(x=>x.id===f.dataset.id);if(o)Object.assign(o,v);else S.deals.push({id:uid(),on:true,...v});save();close();render()},
async bundle(d,f){const v={kind:d.kind,flower:d.flower,name:d.name.trim(),what:d.what.trim(),qty:+d.qty,price:cents(d.price),cost:cents(d.cost)},o=bundle(f.dataset.id);if(o&&v.qty<held('b',o.id))return toast('A waiting order needs more of this bundle. Finish or cancel the order first.');const x=o||{id:uid()};Object.assign(x,v);await photo(f.photo,x);if(!o)S.bundles.push(x);save();close();render()},
async pack(d,f){const o=bundle(f.dataset.id),p=packOf(d.name,d.what),same=isPack(p,d.name,d.what),name=same?p.name:d.name.trim(),what=same?p.what:d.what.trim()||p?.what||'Booster',n=+d.qty,own=!!d.own||!p,price=own?cents(d.price):null,paid=cents(d.paid),had=o||S.bundles.find(b=>b.kind==='pack'&&readNote.packKey(b.name,b.what)===readNote.packKey(name,what));
 if(o&&n<held('b',o.id))return toast('A waiting order needs more of this pack. Finish or cancel the order first.');
 if(!o&&!n)return toast('How many packs do you have?');if(own&&price==null&&had?.price==null)return toast($('ownprice').hidden?'Tap your pack in the list, or tick Set my own price.':'Type a price for this pack.');
 const x=o||stockPack(name,what,n,paid==null?null:Math.round(paid/n));if(o)Object.assign(o,{name,what,qty:n,cost:cents(d.cost)});
 if(o||!had)Object.assign(x,{flower:d.flower,own:!!d.own});else if(d.own)x.own=true;if(price!=null)x.price=price;if(d.art)Object.assign(x,{art:d.art,pic:null});pricePack(x);await photo(f.photo,x);
 if(!o&&paid!=null)S.log.push({id:uid(),at:Date.now(),kind:paid?'bought':'won',text:`${n} × ${name} ${what}`,amt:paid?-paid:0,moves:[{k:'b',id:x.id,n,name,sub:what,...(had?{}:{made:true})}]});
 save();close();render();toast(o?'Saved.':`${x.qty} × ${name} in stock at ${usd(x.price)} each.${paid?' Logged as spent.':''}`)},
log(d,f,b){hear();const n=note,amt=cents(d.amount),text=d.text.trim();
 if(!text&&amt==null)return toast('Type or say what happened.');
 if(!n.kind)return toast('Tap Sold, Bought or Traded first, so the money counts the right way.');
 if(n.kind==='trade'&&amt&&!+d.dir)return toast('Pick who paid the cash.');
 const e={id:uid(),at:!d.day||d.day===ymd()?Date.now():new Date(d.day+'T12:00').getTime(),kind:n.kind,text:text||KIND[n.kind],amt:n.kind==='opened'?0:amt==null?n.kind==='trade'||n.kind==='won'?0:null:amt*(n.kind==='sold'||n.kind==='trade'&&+d.dir>0?1:-1),moves:[]};if(!e.amt&&e.amt!=null)e.amt=0;
 n.out.forEach((o,k)=>{const id=d['o'+k],x=id&&(o.k==='i'?item(id):bundle(id)),t=x?Math.min(o.n,avail(o.k,id)):0;if(d.pile)S.intake.push({id:uid(),log:e.id,pile:true,pack:x?id:'',name:`${o.n} × ${x?nameIt(o.k,id):o.name||(o.n===1?'pack':'packs')}`,qty:1,at:e.at});if(!t)return;x.qty-=t;e.moves.push({k:o.k,id,n:-t,name:x.name,sub:o.k==='i'?sub(x):x.what||''})});
 const P=n.packs.map((p,k)=>{const v=d['p'+k];return!v?null:p.unsure?{n:p.n,name:v.split('|')[0],what:v.split('|')[1]}:p}).filter(Boolean),G=n.got.filter((c,k)=>d['g'+k]),units=sum([...P,...G],x=>x.n),each=units&&n.parts<2&&(!P.length||!G.length)?e.kind==='won'||e.kind==='bought'&&e.amt!=null?Math.round(Math.abs(e.amt)/units):null:null;
 for(const p of P){const had=S.bundles.length,x=stockPack(p.name,p.what,p.n,each);e.moves.push({k:'b',id:x.id,n:p.n,name:x.name,sub:x.what,...(S.bundles.length>had?{made:true}:{})})}
 for(const c of G)S.intake.push({id:uid(),log:e.id,loose:true,name:c.name,qty:c.n,cost:each,at:e.at,fin:'nonfoil',cond:COND[0]});
 if(d.who)e.who=d.who;credit(e,1);S.log.push(e);save();render();const say=e.amt==null?'Saved. Fill in the amount later under Money.':'Logged. '+standing(sumUp(ledger()));b?.name==='more'?A.quick({}):close();toast(say)},
logedit(d,f){const e=S.log.find(e=>e.id===f.dataset.id),c=cents(d.amount);credit(e,-1);e.amt=c==null?null:c?c*+d.dir:0;e.text=d.text.trim()||e.text;if(d.day!==ymd(new Date(e.at)))e.at=new Date(d.day+'T12:00').getTime();credit(e,1);save();close();render();toast('Saved. '+standing(sumUp(ledger())))},
person(d,f){const id=f.dataset.id;if(S.people.some(p=>p.id!==id&&norm(p.name)===norm(d.name)))return toast('That name is already used.');const v={name:d.name.trim(),note:d.note.trim(),pts:+d.pts,credit:cents(d.credit)},p=S.people.find(p=>p.id===id);if(p)Object.assign(p,v);else S.people.push({id:uid(),spent:0,visits:0,...v});save();close();render()},
async settings(d,f){Object.assign(S,{shop:d.shop.trim(),tag:d.tag.trim(),pin:d.pin,loyal:{need:+d.need,worth:cents(d.worth)},rates:{trade:+d.trade,cash:+d.cash},pack:{floor:cents(d.floor),under:cents(d.under),round:!!d.round}});pricePacks();const ph=f.logo.files[0];let m='Settings saved';if(ph)try{await putPic('plogo',await shrink(ph));S.logo='plogo'}catch{m='Settings saved, but that picture could not be read.'}save();render();toast(m)},
pin(d){if(d.pin!==S.pin)return toast('Wrong PIN');close();toSeller()},
sell(d,f){const o=S.orders.find(o=>o.n===+f.dataset.n);if(!o||o.status!=='open')return;
 for(const l of o.lines){const x=l.k==='i'?item(l.id):bundle(l.id);if(!x||x.qty<l.qty)return toast(`Not enough ${l.name} in stock.`)}
 let p=S.people.find(p=>p.id===d.who);if(d.who==='+'){p={id:uid(),name:o.nick,note:'',pts:0,spent:0,visits:0};S.people.push(p)}
 o.lines.forEach(l=>{(l.k==='i'?item(l.id):bundle(l.id)).qty-=l.qty});
 o.asked=o.total;o.total=cents(d.total);o.pay=d.pay;o.status='sold';o.doneAt=Date.now();
 if(p){o.who=p.id;o.used=d.reward&&p.pts>=S.loyal.need?S.loyal.need:0;o.credit=d.credit?Math.min(p.credit||0,o.total):0;p.credit=(p.credit||0)-o.credit;if(o.credit&&o.credit===o.total)o.pay='Store credit';o.earned=o.lines.length?Math.floor((o.total-o.credit)/100):0;p.pts+=o.earned-o.used;p.spent+=o.total;if(o.lines.length)p.visits++}
 save();close();render();toast(p?`Sold. ${p.name} now has ${p.pts} points.`:'Sold.')}};
function toSeller(){if(pricePacks())save();U.side='seller';U.tab=openOrders().length?'orders':'cards';U.show=60;$('done').classList.remove('on');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});render()}
// Backups are one text file holding the shop and any photos you took.
async function packBackup(){const photos={},keys=new Set([S.logo,S.ownScene&&'pscene',...[...S.items,...S.look,...S.bundles,...S.binders].filter(i=>i.pic==='p'+i.id).map(i=>i.pic),...S.bundles.filter(b=>b.kind==='pack'&&!b.pic).map(artOf)].filter(Boolean));for(const k of keys)if(db){const b=await req(pics().get(k));if(b)photos[k]=await toB64(b)}const at=Date.now();return{at,text:JSON.stringify({app:'card-shop',state:{...S,backup:at},photos})}}
async function putBack(state,photos={}){await keepCopy(' before restore').catch(()=>{});const r=S.rev;S={...fresh(),...state,rev:r};for(const[k,v]of Object.entries(photos))await putPic(k,await(await fetch(v)).blob());await findArt();applyLook();pricePacks();save();render()}
const stamp=t=>{S.backup=t;save();render()};

// ---- buttons ----
const A={
close,more(){U.show+=60;render()},
lock(){S.pin?open(`<h2>Seller PIN</h2><form data-f="pin"><div class="f"><input name="pin" type="password" inputmode="numeric" autocomplete="off" aria-label="PIN" autofocus required></div><div class="row"><button class="pk">Open</button>${btn('close','Back','','type="button"')}</div></form>`):toSeller()},
tobuyer(e){if(pricePacks())save();$('toast').classList.remove('on');cart={};wants.clear();haves.clear();Object.assign(U,{side:'buyer',btab:'front',pg:1,q:'',nick:'',open:false,show:60});render();scrollTo(0,0);if(e&&matchMedia('(pointer:coarse)').matches)root.requestFullscreen?.({navigationUI:'hide'}).catch(()=>{});if(!S.pin)toast('Tip: set a PIN in Settings so buyers can\'t open your side.')},
btab(e){U.btab=e.t;U.q='';U.pg=1;U.show=60;U.open=false;close();render();scrollTo(0,0)},tab(e){U.tab=e.t;U.show=60;render();scrollTo(0,0)},
seek(){A.btab({t:'find'});$('q').focus()},
places(){open(`<h2>Where to?</h2><div class="places">${stocked().map(b=>cover(b)).join('')}</div><div class="row">${btn('btab','Front of shop','go','data-t="front"')}${btn('btab','Deals and bundles','','data-t="deals"')}${packsOut().length?btn('btab','Sealed packs','','data-t="packs"'):''}${btn('btab','Cards I want','','data-t="look"')}${btn('btab','In storage','','data-t="home"')}</div><div class="row" style="margin-top:18px">${btn('close','Stay on this page')}</div>`)},
pg(e){const b=binder(U.btab),s=spread(b),last=lastPage(b),to=+e.d>0?s.at(-1)+1:s[0]-1;if(to<1&&s[0]<=1||to>last&&s.at(-1)>=last)return;U.pg=Math.max(1,to);U.turn=+e.d>0?'next':'prev';render()},peek(){U.open=!U.open;render()},
add(e){const k=e.k;if((cart[k]||0)<avail(k[0],k.slice(2))){cart[k]=(cart[k]||0)+1;render();if($('sheet').classList.contains('on')){close();toast('Added to your cart')}}},
dec(e){cart[e.k]=Math.max(0,(cart[e.k]||0)-1);render()},
want(e){wants.has(e.id)?wants.delete(e.id):wants.add(e.id);render();if($('sheet').classList.contains('on'))close()},
zoom(e){const i=item(e.id)||look(e.id);open(`<div class="zoom">${pic(i,'div')}${btn(item(e.id)?'card':'lookcard','Back','go',`data-id="${i.id}"`)}</div>`)},
card(e){const i=item(e.id);open(`<div class="det">${zoomPic(i)}<div><h2>${esc(i.name)}</h2>${i.mana?`<p style="font-size:24px;margin:8px 0 0">${rich(i.mana)}</p>`:''}<p>${setMark(i.code)}${esc(sub(i))}${i.aka?`<br>Printed as ${esc(i.aka)}`:''}<br><span class="soft">${esc(spot(i))}</span></p><p style="white-space:pre-line">${rich(i.text||'')}</p><p class="row">${price(i)}${foil(i)}</p><p class="soft">${i.mkt==null?'':'TCGplayer market '+usd(i.mkt)+' · '}${avail('i',i.id)} available</p><div class="row">${buyBtn(i)}${btn('close','Back')}</div></div></div>`)},
ready(){const L=cartLines(),t=totals(L);if(L.some(l=>l.qty>avail(l.k,l.id)))return toast('Something in the cart just sold out.');
 const o={n:S.next++,at:Date.now(),nick:U.nick.trim(),lines:L,wants:[...wants].map(item).filter(Boolean).map(i=>({id:i.id,name:i.name,sub:sub(i)})),haves:[...haves].map(look).filter(Boolean).map(i=>({name:i.name,sub:lookSub(i)})),deal:t.best,total:t.total,status:'open'};S.orders.push(o);save();cart={};wants.clear();haves.clear();U.nick='';U.open=false;U.btab='front';U.q='';render();scrollTo(0,0);$('toast').classList.remove('on');
 $('done').innerHTML=`<div>${bloom}<h2>Thank you! Hand the tablet back to the seller</h2><b>Order ${o.n}</b><p class="pr">${usd(o.total)}</p><div class="row">${btn('lock2','Seller: open order','pk')}${btn('again','Keep shopping')}</div></div>`;$('done').classList.add('on')},
again(){$('done').classList.remove('on')},lock2(){$('done').classList.remove('on');A.lock()},
name(e){const x=named[+e.i];showFound(x.all.map(toCard),{title:x.name+(x.of?` (${x.of})`:''),rest:x.rest,rows:x.rows})},morenames(){$('names').innerHTML=nameBtns(0,named.length)},moreprints(){showPrints(true)},
wholeset(e){showFound(cat.rows.filter(r=>r[2]===e.c).sort((a,b)=>a[3].localeCompare(b[3],undefined,{numeric:true})).map(toCard),{title:info.sets[e.c][0],mix:true})},getcards(){run(getCards)},bundled(){run(bundled)},getpics(e){run(()=>getPics(e.z),true)},nopics(){setWant('');render()},stopjob(){if(job){job.stop=true;prog('Pausing...')}},
lookany(){findFor='item';const q=U.aq.trim();findForm();$('find').value=q;F.find({q})},
newtrade(){findFor='trade';findForm()},droptrade(e){S.draft.splice(+e.n,1);save();render()},cleartrade(){if(confirm('Clear this trade-in?')){S.draft=[];save();render()}},
endtrade(e){const k=e.kind;open(`<h2>${k==='trade'?'Give store credit':'Pay cash'}</h2><form data-f="endtrade"><input type="hidden" name="kind" value="${k}"><div class="f">${cash('Amount you agreed on ($)','amount',tradeSum(k),'required')}<label>Buyer<select name="who"><option value="">${k==='trade'?'Someone new':'No name'}</option>${S.people.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>${inp(k==='trade'?'New nickname':'New nickname (optional)','nick','','maxlength="40"')}</div>${k==='trade'?'<p class="soft">They can spend it on an order now or later.</p>':''}<div class="row"><button class="pk">Done, take the cards</button>${btn('close','Back','','type="button"')}</div></form>`)},
process(e){const l=S.intake.find(l=>l.id===e.id);findFor='item';if(l.loose||l.pile){findForm();fromBox=l.id;if(l.loose){$('find').value=l.name;F.find({q:l.name})}return}const{id,trade,got,...i}=l;cardForm({...i,from:id})},
dropbox(e){const l=S.intake.find(l=>l.id===e.id);if(l.loose&&!confirm(`Take ${l.name} off the box 3 list?`))return;S.intake=S.intake.filter(x=>x!==l);save();render()},
quick(e){note=null;open(`<h2>Quick log</h2><form data-f="log" data-kind="${e?.k||''}"><label>What happened? Type it, or tap the mic on your keyboard and say it.<input name="text" id="say" value="${esc(e?.t||'')}" placeholder="sold 2 star trek packs for 10" autocomplete="off" enterkeyhint="done" maxlength="300" autofocus></label><div class="kinds" role="group" aria-label="What kind">${Object.entries(KIND).map(([k,t])=>btn('kind',t,'',`type="button" data-k="${k}" aria-pressed="false"`)).join('')}</div><div id="heard" aria-live="polite"></div><div class="f"><span id="paid">${cash('Amount ($)','amount',null)}</span><label id="dir" hidden>Who paid the cash<select name="dir"><option value="">Pick one</option><option value="1">They paid me</option><option value="-1">I paid them</option></select></label><label>Day<input type="date" name="day" value="${ymd()}" max="${ymd()}"></label></div><div class="row end"><button class="pk">Save</button><button class="go" name="more">Save, then log another</button>${btn('close','Cancel','','type="button"')}</div></form>`);hear();if(info&&!cat)loadCat().then(()=>{if(note)note.src='';hear()})},
kind(e){const f=$('panel').querySelector('form');f.dataset.kind=f.dataset.kind===e.k?'':e.k;hear()},say(e){const f=$('panel').querySelector('form');f.text.value=e.t;f.dataset.kind='sold';hear()},
editlog(e){const l=S.log.find(x=>x.id===e.id);open(`<h2>${l.amt==null?'Fill in the amount':'Edit'}</h2><form data-f="logedit" data-id="${l.id}"><div class="f"><label class="wide">${esc(KIND[l.kind])}<input name="text" value="${esc(l.text)}" maxlength="300"></label>${cash('Amount ($)','amount',l.amt==null?null:Math.abs(l.amt),l.amt==null?'autofocus':'')}<label>The money<select name="dir"><option value="1">Came in</option><option value="-1" ${l.amt<0||!l.amt&&l.kind!=='sold'?'selected':''}>Went out</option></select></label><label>Day<input type="date" name="day" value="${ymd(new Date(l.at))}" max="${ymd()}" required></label></div>${l.moves.length?`<p class="soft">Stock changed: ${l.moves.map(m=>`${m.n>0?'+':'−'}${Math.abs(m.n)} ${esc(m.name)}`).join(', ')}. Deleting this puts it back.</p>`:''}${end(l.id,'dellog')}</form>`)},
dellog(e){if(!confirm('Delete this? Any stock it changed is put back.'))return;const l=S.log.find(x=>x.id===e.id);for(const m of l.moves)restock(m.k,m.id,-m.n);const used=id=>S.log.some(x=>x!==l&&x.moves.some(m=>m.id===id))||S.orders.some(o=>o.lines.some(m=>m.id===id));S.bundles=S.bundles.filter(b=>b.qty>0||used(b.id)||!l.moves.some(m=>m.made&&m.id===b.id));S.intake=S.intake.filter(x=>x.log!==l.id);credit(l,-1);S.log=S.log.filter(x=>x!==l);save();close();render();toast('Deleted.')},
span(e){U.span=+e.k||'';U.show=60;render()},packprices(){getPacks(true)},
 // Kept outside the page's own boxes, so a redraw while the file is being picked can't lose it.
 getart(){const i=document.createElement('input');Object.assign(i,{type:'file',accept:'.zip,application/zip,application/x-zip-compressed,application/octet-stream',hidden:true,onchange(){i.remove();if(i.files[0])loadArt(i.files[0])},oncancel(){i.remove()}});document.body.append(i);i.click()},packpick(e){const f=$('panel').querySelector('form[data-f=pack]');f.name.value=e.n;f.what.value=e.w;packShow();f.qty.focus();f.qty.select()},
undotrade(e){const t=S.trades.find(t=>t.id===e.id),l=S.intake.filter(l=>l.trade===t.id),p=S.people.find(p=>p.id===t.who);if(sum(l,x=>x.qty)!==t.count)return toast('Some of those cards are already in the shop, so this can\'t be undone.');if(t.kind==='trade'&&(p?.credit||0)<t.amount)return toast('Some of that credit is already spent, so this can\'t be undone.');if(!confirm('Undo this trade-in? Its cards and credit are taken back out.'))return;S.intake=S.intake.filter(x=>x.trade!==t.id);if(t.kind==='trade')p.credit-=t.amount;t.undone=true;save();render()},
new(){findFor='item';findForm()},newlook(){findFor='look';findForm()},editlook(e){lookForm(look(e.id))},
dellook(e){S.look=S.look.filter(i=>i.id!==e.id);save();close();render()},
gotlook(e){const i=look(e.id);i.qty--;if(i.qty<1)S.look=S.look.filter(x=>x!==i);save();render();toast(i.qty<1?`${i.name} is off your want list.`:`${i.qty} more to go.`)},
have(e){haves.has(e.id)?haves.delete(e.id):haves.add(e.id);render();if($('sheet').classList.contains('on'))close()},
lookcard(e){const i=look(e.id);open(`<div class="det">${zoomPic(i)}<div><h2>${esc(i.name)}</h2><p>${esc(lookSub(i))}<br>Looking for ${i.qty}</p>${i.offer!=null?`<p class="pr">I'll give up to ${usd(i.offer)}</p>`:''}<div class="row">${haveBtn(i)}${btn('close','Back')}</div></div></div>`)},
manual(){({look:lookForm,trade:tradeForm}[findFor]||cardForm)({name:$('find')?.value||'',fin:'nonfoil',...boxed()})},refresh(){getPacks();refresh()},
pick(e){const c=prints.find(c=>c.id===e.id),fin=c.finishes[0];({look:lookForm,trade:tradeForm}[findFor]||cardForm)({sid:c.id,name:c.name,set:c.set_name,code:c.set,num:c.collector_number,text:textOf(c),...metaOf(c),pic:c.id,fin,mkt:mktOf(c,fin),...boxed()},c)},
edit(e){cardForm(item(e.id))},
delcard(e){if(held('i',e.id))return toast('This card is in a waiting order.');if(confirm('Delete this card from your list?')){S.items=S.items.filter(i=>i.id!==e.id);save();close();render()}},
newbinder(){A.editbinder({})},
editbinder(e){const b=binder(e.id),size=b?`${b.cols}x${b.rows}`:'3x3';open(`<h2>${b?'Edit':'New'} binder</h2><form data-f="binder" data-id="${b?.id||''}"><div class="design"><div id="preview"></div><div><div class="f">${inp('Name','name',b?.name,`required maxlength="30" ${b?'':'autofocus'}`)}<label>Pockets on a page<select name="size">${SIZES.map(([k,t])=>`<option value="${k}" ${k===size?'selected':''}>${t}</option>`).join('')}</select></label>${inp('Pages (count both sides)','pages',b?pagesOf(b):40,'type="number" min="1" max="500" step="1" required')}<label>Picture on the cover<select name="art">${[['card','Art from its best card'],['photo','My own photo'],['none','Just the flowers']].map(([k,t])=>`<option value="${k}" ${(b?.art||'card')===k?'selected':''}>${t}</option>`).join('')}</select></label><label id="ownpic" hidden>Your photo<input type="file" name="photo" accept="image/*"></label></div><p class="soft" id="holds"></p>${clothPick(b?.cloth)}${flowerPick(b?flowerOf(b):FLOWERS[S.binders.length%FLOWERS.length][0])}</div></div>${end(b?.id,'delbinder')}</form>`);designShow($('panel').querySelector('form'))},
upbinder(e){const i=S.binders.findIndex(b=>b.id===e.id);if(i>0)S.binders.splice(i-1,0,...S.binders.splice(i,1));save();render()},
delbinder(e){if(S.items.some(i=>i.bin===e.id&&held('i',i.id)))return toast('A waiting order uses this binder.');if(confirm('Delete this binder? Its cards move to storage.')){S.items.forEach(i=>{if(i.bin===e.id)Object.assign(i,{bin:'home',page:null,slot:null})});S.deals.forEach(d=>{if(d.bin===e.id)d.on=false});S.binders=S.binders.filter(b=>b.id!==e.id);if(U.where===e.id)U.where='home';save();close();render()}},
deal(e){dealForm(S.deals.find(d=>d.id===e.id))},dealon(e){const d=S.deals.find(d=>d.id===e.id);if(!d.on&&d.bin&&d.bin!=='packs'&&!binder(d.bin))return toast('Edit this deal and pick a binder first.');d.on=!d.on;save();render()},deldeal(e){S.deals=S.deals.filter(d=>d.id!==e.id);save();close();render()},
bundle(e){const b=bundle(e.id);if((b?.kind||e.kind)==='pack')return packForm(b);open(`<h2>${b?'Edit':'New'} bundle</h2><form data-f="bundle" data-id="${b?.id||''}"><input type="hidden" name="kind" value="bundle"><div class="f">${inp('Name','name',b?.name,'required maxlength="50" autofocus')}${inp("What's in it",'what',b?.what,'maxlength="160"')}${inp('How many you have','qty',b?.qty??1,'type="number" min="0" required')}${cash('Price ($)','price',b?.price,'required')}${cash('What it cost you (optional)','cost',b?.cost)}<label class="wide">Photo (optional, shown in place of the drawing)<input type="file" name="photo" accept="image/*"></label></div>${flowerPick(b?.flower||FLOWERS[(S.bundles.filter(x=>x.kind!=='pack').length*4+4)%9][0])}${end(b?.id,'delbundle')}</form>`)},
delbundle(e){if(held('b',e.id))return toast('This bundle is in a waiting order.');S.bundles=S.bundles.filter(b=>b.id!==e.id);save();close();render()},
person(e){const p=S.people.find(p=>p.id===e.id);open(`<h2>${p?'Edit':'Add'} buyer</h2><form data-f="person" data-id="${p?.id||''}"><div class="f">${inp('Nickname','name',p?.name,'required maxlength="40" autofocus')}${inp('Note (what they collect)','note',p?.note,'maxlength="160"')}${inp('Points','pts',p?.pts??0,'type="number" min="0" step="1" required')}${cash('Store credit ($)','credit',p?.credit||0,'required')}</div>${end(p?.id,'delperson')}</form>`)},
delperson(e){if(confirm('Delete this buyer, their points and any store credit?')){S.people=S.people.filter(p=>p.id!==e.id);save();close();render()}},
order(e){orderForm(S.orders.find(o=>o.n===+e.n))},
cancel(e){const o=S.orders.find(o=>o.n===+e.n);o.status='void';o.doneAt=Date.now();save();close();render()},
undo(e){if(!confirm('Undo this sale? The cards go back in stock and the points are reversed.'))return;const o=S.orders.find(o=>o.n===+e.n);let lost=0;o.lines.forEach(l=>{if(!restock(l.k,l.id,l.qty))lost++});const p=S.people.find(p=>p.id===o.who);if(p){p.pts=Math.max(0,p.pts-o.earned+o.used);p.credit=(p.credit||0)+(o.credit||0);p.spent-=o.total;if(o.lines.length)p.visits--}o.status='void';o.doneAt=Date.now();save();close();render();toast(lost?'Undone, but a deleted card could not be put back.':'Sale undone')},
theme(e){S.theme=e.k;S.scene='';applyLook();save();render()},myscene(){S.scene='pscene';applyLook();save();render()},nologo(){S.logo='';save();render()},
async backup(){const b=await packBackup(),u=URL.createObjectURL(new Blob([b.text],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=`card-shop-backup-${ymd()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(u),6e4);stamp(b.at);toast('Backup saved to Downloads. Send a copy somewhere off this tablet.')},
async share(){const b=await packBackup(),f=new File([b.text],`card-shop-backup-${ymd()}.txt`,{type:'text/plain'});if(!navigator.canShare?.({files:[f]}))return A.backup();try{await navigator.share({files:[f],title:'Card shop backup '+ymd()});stamp(b.at);toast('Backup sent.')}catch(e){if(e.name!=='AbortError')return A.backup();toast('Backup not sent.')}},
async copy(e){const c=await req(kv().get(e.k));if(!c||!confirm(`Go back to the copy from ${e.k.slice(5)} (${c.items.length} card entries, ${c.orders.length} orders)? What you have now is kept as its own copy first.`))return;await putBack(c);toast('Done. Your shop is back to that day.')},
async stay(){await askToStay();render();toast(guarded?'Protected.':'Android said not yet. Add the shop to your home screen, use it a little, then try again.')},
async install(){if(asking){asking.prompt();const r=await asking.userChoice;asking=null;if(r.outcome==='accepted')toast('Look for Card Shop on your home screen.');return render()}
 open(`<h2>Add to home screen</h2>${installed()?'<p>You are already using the home screen version.</p>':'<ol><li>Did you open this from a link in another app? Tap the three dots at the top right and pick <b>Open in Chrome</b> first.</li><li>In Chrome, tap the three dots at the top right.</li><li>Tap <b>Add to Home screen</b> or <b>Install app</b>, then <b>Install</b>.</li></ol><p class="soft">From then on, open the shop from its icon.</p>'}${btn('close','OK','pk')}`)},
update(){update.go=true;update.reg?.waiting?.postMessage('go')},
async wipe(){if(!confirm('Erase every card, sale, buyer and safety copy on this device? This cannot be undone without a backup file.'))return;const r=S.rev;S={...fresh(),rev:r,shop:S.shop,tag:S.tag,theme:S.theme,pin:S.pin};if(db){await req(pics('readwrite').clear());for(const k of copies)await req(kv('readwrite').delete(k));copies=[]}urls.clear();ART=new Map;U.where='b1';applyLook();save();render();toast('Erased')},
async sample(){if(U.busy)return;U.busy='Loading samples...';render();try{
 const want=[['Sol Ring','trc','499',2,200],['Sol Ring','pip','239',1,250],['Lightning Bolt','clu','141',4],['Counterspell','dmr','45',3],['Llanowar Elves','fdn','227',4],['Swords to Plowshares','dmc','204',1],['Arcane Signet','woc','143',2],['Command Tower','woc','151',3],['Birds of Paradise','rvr','133',1],['Cultivate','woc','119',2],['Path to Exile','mkc','76',1]];
 let find;if(info){await loadCat();find=w=>{const r=cat.rows.find(r=>r[1]===w[0]&&r[2]===w[1]);return r&&toCard(r)}}else{const j=await api('/cards/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:want.map(w=>({name:w[0],set:w[1]}))})});find=w=>j.data.find(c=>c.name===w[0]&&c.set===w[1])}
 for(const w of want){const c=find(w);if(!c||S.items.some(i=>i.sid===c.id))continue;const fin=c.finishes[0],m=mktOf(c,fin);S.items.push({id:uid(),sid:c.id,name:c.name,set:c.set_name,code:c.set,num:c.collector_number,text:textOf(c),...metaOf(c),pic:c.id,fin,mkt:m,cond:COND[0],qty:w[3],price:w[4]||Math.max(50,Math.ceil((m||50)/25)*25),cost:null,added:Date.now(),bin:'b1',...free('b1')});try{await grab(c)}catch{}}
 if(!S.deals.length)S.deals.push({id:uid(),on:true,type:'nfor',name:'Sample: 5 for $4',n:5,price:400,cap:200,bin:''});if(!S.bundles.length)S.bundles.push({id:uid(),name:'Sample: mystery pack',what:'50 random commons and uncommons',qty:3,price:500,cost:null});
 S.checked||=Date.now();save()}catch(e){toast(e.message)}U.busy='';render()}};
document.addEventListener('click',e=>{hold();if(e.target===$('sheet'))return;const b=e.target.closest('[data-a]');if(b&&!b.disabled)A[b.dataset.a](b.dataset)});
document.addEventListener('submit',e=>{e.preventDefault();F[e.target.dataset.f](Object.fromEntries([...new FormData(e.target)].filter(([,v])=>typeof v==='string')),e.target,e.submitter)});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='q'){U.q=t.value;U.show=60;render()}else if(t.id==='aq'){U.aq=t.value;U.show=60;render()}else if(t.id==='nick')U.nick=t.value;else if(t.id==='say')hearSoon();else if(t.form?.dataset.f==='log')t.dataset.mine=1;else if(t.form?.dataset.f==='pack')packShow();else if(t.name==='name'&&t.form.dataset.f==='binder')designShow(t.form);else if(t.id==='final')due();else if(t.id==='pf'){if($('ps'))$('ps').value='';showPrints()}else if(t.id==='find')suggestSoon();else if(t.id==='slot')pocketShow()});
document.addEventListener('change',async e=>{const t=e.target;if(t.id==='ps'){$('pf').value='';return showPrints()}
 if(t.id==='bin'){const f=t.value==='home'?{page:'',slot:''}:free(t.value);$('page').value=f.page;$('slot').value=f.slot;pocketShow()}
 else if(t.id==='fin'&&after?.c){const m=mktOf(after.c,t.value);$('mk').textContent='Market: '+(m==null?'unknown':usd(m));if(m!=null)$('panel').querySelector('[name=price]').value=(m/100).toFixed(2)}
 else if(t.closest('form[data-f=binder]')){if(t.name==='photo'&&t.files[0])t.form.art.value='photo';designShow(t.form)}
 else if(t.id==='scenepic'&&t.files[0]){try{await putPic('pscene',await shrink(t.files[0],1200));Object.assign(S,{scene:'pscene',ownScene:true});await applyLook();save();render();toast('Your picture is on the front of the shop.')}catch{toast('That picture could not be read.')}}
 else if(t.id==='dtype')dealShow();else if(t.id==='who')rewardShow();
 else if(t.id==='reward'){$('final').value=(Math.max(0,after.o.total-(t.checked?S.loyal.worth:0))/100).toFixed(2);due()}else if(t.id==='credit')due();
 else if(t.id==='restore'&&t.files[0]){try{const j=JSON.parse(await t.files[0].text());if(j.app!=='card-shop'||!Array.isArray(j.state?.items))throw 0;if(!confirm(`Replace everything here with the backup (${j.state.items.length} card entries, ${j.state.orders.length} orders)?`)){t.value='';return}await putBack(j.state,j.photos);if(info)await fromCatalog();tried.clear();mend();toast(navigator.onLine?'Restored. The pictures are coming back by themselves.':'Restored. The pictures will come back by themselves when there is internet.')}catch{t.value='';toast('That is not a card shop backup file.')}}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='aq'&&U.aq.trim())return A.lookany();if(e.key==='Escape'&&$('sheet').classList.contains('on'))close();const t=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(t&&document.body.classList.contains('reading')&&!$('sheet').classList.contains('on')&&!/INPUT|SELECT/.test(e.target.tagName))A.pg({d:t})});
// Swipe to turn binder pages.
let sx=0,sy=0,swiping=false;
document.addEventListener('touchstart',e=>{swiping=e.touches.length===1&&!!e.target.closest('.book');sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});
document.addEventListener('touchend',e=>{if(!swiping)return;swiping=false;const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;if(Math.abs(dx)>55&&Math.abs(dx)>1.6*Math.abs(dy))A.pg({d:dx<0?1:-1})},{passive:true});
// Android's back button closes pop-ups and never leaves the buyer side.
let holding=false;
function hold(){if(!holding){holding=true;history.pushState({shop:1},'')}}
addEventListener('popstate',()=>{holding=false;const up=$('sheet').classList.contains('on');if(up)close();else if(U.side==='buyer'){if($('done').classList.contains('on'))return hold();if(U.q||U.btab!=='front')A.btab({t:'front'})}else return history.back();hold()});
// Installing and updating (only on the web version).
let asking=null;const update={ready:false,go:false,reg:null};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();asking=e});
addEventListener('appinstalled',()=>{askToStay();if(U.side==='seller')render()});
if(WEB&&'serviceWorker'in navigator){
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(update.go)location.reload()});
 navigator.serviceWorker.register('sw.js').then(r=>{update.reg=r;const see=()=>{if(r.waiting&&navigator.serviceWorker.controller&&!update.ready){update.ready=true;if(U.side==='seller')render()}};see();r.addEventListener('updatefound',()=>r.installing?.addEventListener('statechange',see));const check=()=>{if(navigator.onLine&&!document.hidden)r.update().catch(()=>{})};setInterval(check,36e5);document.addEventListener('visibilitychange',check)}).catch(()=>{})}
(async()=>{
 try{await openDB();const s=await req(kv().get('state'));if(s)S={...fresh(),...s};await savedPacks().catch(()=>{});await findArt().catch(()=>{})}catch{warn='This browser can\'t save data here. Open the shop in Chrome before adding cards.'}
 applyLook();try{await openCat()}catch{info=null}
 if(S.pin)A.tobuyer();else render();
 askToStay().then(()=>{if(U.tab==='settings')render()});keepCopy().catch(()=>{});
 if(cdb&&(!info||info.fmt<3&&(!WEB||navigator.onLine)||WEB&&navigator.onLine&&Date.parse(catDate)-Date.parse(info.date)>864e5))await run(bundled);else if(info&&S.items.some(i=>i.sid&&i.artist==null))await fromCatalog().then(()=>render());
 if(WEB&&navigator.onLine&&Date.now()-PK.at>216e5)await getPacks();if(info&&navigator.onLine&&Date.now()-S.checked>72e6)await refresh(true);mend()})();
addEventListener('online',()=>{if(Date.now()-PK.at>216e5)getPacks()});
}
