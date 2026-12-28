// Runs the list of every card through the search. No browser. The short run tries a sample. After changing find.js, try
// every card, in four parts at the same time (about a minute):
//   for n in 0 1 2 3; do node tests/find.js all $n & done; wait
const F=require('../find.js'),fs=require('fs'),zlib=require('zlib'),path=require('path');
const j=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../catalog/cards.json.gz')))),cat=F.index(j.cards,j.sets);
let fails=0,passed=0;const ok=(n,c,x='')=>{c?passed++:fails++;console.log(`${c?'PASS':'FAIL'} finding: ${n}`,x)};
const S=q=>F.search(cat,q),ids=l=>new Set(l.map(r=>r[0])),got=q=>{const r=S(q);return r.exact||r.cards.flatMap(e=>e.rows)},gotAll=(q,rows)=>{const h=ids(got(q));return rows.every(r=>h.has(r[0]))};
const ALL=process.argv[2]==='all',part=+(process.argv[3]||0),mine=(k,one)=>ALL?k%4===part:k%one===0;// which ones this run tries
const list=l=>l.length?`${l.length} missed, like ${l.slice(0,4).join(' | ')}`:'';

// 1. Every single printing, by its set code and number, the way the card shows it.
{const bySet=new Map;for(const r of j.cards){if(!bySet.has(r[2]))bySet.set(r[2],[]);bySet.get(r[2]).push(r)}const miss=[];let n=0,k=0;
 for(const[code,rows]of bySet){const small={...cat,rows,sets:cat.sets.filter(s=>s.code===code)};// same search, only this set's rows, to save time
  for(const r of rows){if(!mine(k++,6))continue;const num=r[3].replace(/[^\x20-\x7e]/g,''),q=/^\d+$/.test(num)?`${code.toUpperCase()} ${num.padStart(4,'0')}`:`${code} ${num}`;if(!/\d/.test(num)||/^\d+$/.test(num)&&F.less([num]).length<1)continue;n++;const e=F.search(small,q).exact;if(!e||!e.some(x=>x[0]===r[0]))miss.push(q+' '+r[1])}}
 ok('every printing by set code and number',!miss.length,`${n.toLocaleString()} tried ${list(miss)}`)}
// 2. Every name, typed without any marks or capitals, shows every printing of that card.
{const miss=[];let n=0,k=0;for(const e of cat.names){if(!mine(k++,12))continue;n++;const r=S(e.k||e.name),hit=r.cards.find(x=>x.name===e.name&&x.of===e.of);if(!hit||hit.all.length!==e.rows.length||hit.rank)miss.push(e.name)}
 ok('every name typed plainly, first in the list or as good',!miss.length,`${n.toLocaleString()} names ${list(miss)}`)}
// 3. A name with its set finds that card in that set.
{const miss=[];let n=0,k=0;
 for(const e of cat.names){const by=new Map;for(const r of e.rows){if(!by.has(r[2]))by.set(r[2],[]);by.get(r[2]).push(r)}
  for(const[code,rows]of by){if(!e.k||!mine(k++,60))continue;// "_____" has nothing to type next to a set
   n++;const q=`${e.name} ${j.sets[code][0]}`;if(!gotAll(q,rows))miss.push(q)}}
 ok('a name with its set',!miss.length,`${n.toLocaleString()} tried ${list(miss)}`)}
// 4. Things people type.
const names=q=>S(q).cards.map(e=>e.name),nums=q=>got(q).map(r=>r[2]+' '+r[3]).sort().join();
const PIP='pip 224,pip 356,pip 752,pip 884';
for(const q of['arcane signet fallout','Arcane Signet from Fall Out','fallout arcane signet','arcane signet pip','arcane signet from the fallout set, foil'])ok(q,nums(q)===PIP,nums(q).slice(0,60));
for(const q of['pip 224','PIP 0224','0224 PIP','C 0224 PIP EN','pip224','#224 pip','pip 224/361','arcane signet fallout 224','arcane signet 0224 pip'])ok(q,nums(q)==='pip 224',nums(q).slice(0,60));
for(const[q,n]of[['kodamas reach',"Kodama's Reach"],['Kodama’s Reach',"Kodama's Reach"],['an offer you cant refuse',"An Offer You Can't Refuse"],['lim duls vault',"Lim-Dûl's Vault"],['æther vial','Aether Vial'],['aim labs','A.I.M. Labs'],['fire ice','Fire // Ice'],['fire','Fire // Ice'],['solring','Sol Ring'],['thought seize','Thoughtseize'],['X','X'],['_____','_____'],['scrounging deathclaw','Scrounging Deathclaw'],['vault boy','Vault Boy, Cap Collector']])ok(q,names(q).slice(0,2).includes(n),names(q).slice(0,3).join(' | '));
ok('a printed name leads to the real card',S('scrounging deathclaw').cards[0].of==='Tarmogoyf');
ok('a two-sided copy counts as the same card',S('sol ring').cards[0].all.some(r=>r[1]==='Sol Ring // Sol Ring'));
ok('a card from The List by what the app shows',nums('plst mkm-167')==='plst MKM-167'&&nums('mkm 167')==='mkm 167,plst MKM-167',nums('plst mkm-167')+' / '+nums('mkm 167'));
ok('a set word that is also inside the name',names('weatherlight the list')[0]==='Weatherlight',names('weatherlight the list').join(' | '));
ok('a set word that is also in other names',names('overload invasion')[0]==='Overload'&&S('overload invasion').cards[0].rows.every(r=>r[2]==='inv'),names('overload invasion').slice(0,3).join(' | '));
ok('a set can be looked through',S('fallout').sets[0]?.code==='pip'&&S('fallout').sets[0].size>1000,S('fallout').sets.map(s=>s.name).join());
ok('a set word picks the versions, not other cards',S('sol ring').cards[0].name==='Sol Ring'&&!S('sol ring').cards[0].rest.length);
const near=q=>F.near(cat,q).map(e=>e.name);
for(const[q,n]of[['rystic study','Rhystic Study'],['arcain signet','Arcane Signet'],['plowshers','Swords to Plowshares'],['smuthering tithe','Smothering Tithe'],['dockside extortionest','Dockside Extortionist'],['kodma reech',"Kodama's Reach"],['atraxxa',"Atraxa, Praetors' Voice"]])ok('spelling slip: '+q,near(q).slice(0,2).includes(n),near(q).slice(0,3).join(' | '));
{const e=F.near(cat,'arcane signit falout')[0];ok('spelling slip in the set too',e.name==='Arcane Signet'&&e.rest.join()==='fallout',e.name+' + '+e.rest)}
ok('nonsense finds nothing',!names('zzqqxx').length&&!near('zzqqxx').length);
// 5. The narrowing box.
const c=(set,set_name,collector_number,name='Arcane Signet')=>({set,set_name,collector_number,name}),fit=(q,x,m)=>F.fits(x,F.split(q),m);
ok('narrowing by set, code, number and part of a number',fit('fall out',c('pip','Fallout','224'))&&fit('pip',c('pip','Fallout','224'))&&fit('0224',c('pip','Fallout','224'))>fit('22',c('pip','Fallout','224'))&&!fit('fallout',c('who','Doctor Who','239')));
ok('names count only in a list of different cards',fit('signet',c('pip','Fallout','224'),true)&&!fit('signet',c('pip','Fallout','224')));
{const t=Date.now();for(let i=0;i<20;i++)S('arcane signet fallout');const ms=(Date.now()-t)/20;ok('fast enough to search while typing',ms<60,ms.toFixed(1)+' ms')}
console.log(`finding: ${passed} passed, ${fails} failed`);if(fails)process.exitCode=1;
