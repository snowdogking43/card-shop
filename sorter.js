'use strict';
// Reads what kind of card each one is, fills the binders buyers see, runs their filter, finds copies, and works out which kinds sell.
// There is no screen and no storage in here, so tests/sorting.js can try made-up shops on it. facts.js holds what the card text can't tell.
const sorter=(({POPULAR,SPECIAL})=>{
const type=i=>(i.text||'').split('\n')[0].split(' // ')[0],has=(t,w)=>new RegExp(`\\b(?:${w})\\b`).test(t);
// Legendary creatures lead a deck, and since 2025 so do legendary Vehicles and Spacecraft. A Background leads next to a creature.
const leads=i=>has(type(i),'Legendary')&&has(type(i),'Creature|Vehicle|Spacecraft|Background')||/can be your commander/i.test(i.text||'');
function kind(i){const t=type(i);if(!t)return'Other';if(/^(Token|Emblem|Card)\b/.test(t))return'Tokens';
 if(has(t,'Land'))return has(t,'Basic')?'Basic lands':'Lands';if(leads(i))return'Commanders';
 for(const[w,n]of[['Creature','Other creatures'],['Planeswalker','Planeswalkers'],['Instant','Instants'],['Sorcery','Sorceries'],['Artifact','Artifacts'],['Enchantment','Enchantments']])if(has(t,w))return n;return'Other'}
const COLORS={W:'White',U:'Blue',B:'Black',R:'Red',G:'Green'},land=i=>kind(i).endsWith('ands');
const color=i=>{const k=kind(i);return k.endsWith('ands')?'Lands':k==='Tokens'?'Tokens':!type(i)?'Other':(i.colors||'').length>1?'Multicolor':COLORS[i.colors]||'Colorless'};
const price=i=>i.price<100?'Under $1':i.price<500?'$1 to $4.99':i.price<2000?'$5 to $19.99':'$20 and up';
// A two-sided copy named "Sol Ring // Sol Ring" is a Sol Ring.
const plain=i=>{const[a,b]=i.name.split(' // ');return(a===b?a:i.name).trim()};
const staple=i=>POPULAR.has(plain(i))&&kind(i)!=='Tokens';
const RARE={c:'Common',u:'Uncommon',r:'Rare',m:'Mythic'},rarity=i=>RARE[i.rar]||'Other';
const use=i=>kind(i)==='Basic lands'?'Basic lands':staple(i)?'Used a lot in Commander':'Not used a lot';
// Whether a printing is a promo or has special art, by its set and number. facts.js explains how the list is written.
const LOOK={b:'Borderless',s:'Showcase',x:'Extended art',f:'Full art',r:'Retro frame',m:'Masterpiece',p:'Promo'},read=new Map;
function look(code,num){const src=SPECIAL[code];if(!src)return'';let s=read.get(code);
 if(!s){s={all:'',one:new Map,runs:[]};for(const g of src.split(';')){if(g[0]==='*'){s.all=g[1];continue}for(const x of g.slice(1).split(',')){const[a,b]=x.split('~');b?s.runs.push([+a,+b,g[0]]):s.one.set(a,g[0])}}read.set(code,s)}
 const n=/^\d+$/.test(num)?+num:-1;return LOOK[s.one.get(String(num))??s.runs.find(([a,b])=>n>=a&&n<=b)?.[2]??s.all]||''}
const shiny=i=>!!i.fin&&i.fin!=='nonfoil',special=i=>look(i.code,i.num),version=i=>shiny(i)?'Foil':special(i)?'Promo or special art':'Regular';

// What buyers can filter by, as short name: [label, test].
const line=i=>(i.text||'').split('\n')[0],is=w=>i=>has(line(i),w)&&kind(i)!=='Tokens',cost=(a,b)=>i=>i.price>=a&&i.price<b;
const IS={...Object.fromEntries(Object.entries(COLORS).map(([c,n])=>[c.toLowerCase(),[n,i=>color(i)===n]])),m:['Multicolor',i=>color(i)==='Multicolor'],c:['Colorless',i=>color(i)==='Colorless'],
 com:['Commanders',i=>kind(i)==='Commanders'],cre:['Creatures',is('Creature')],ins:['Instants',is('Instant')],sor:['Sorceries',is('Sorcery')],art:['Artifacts',is('Artifact')],enc:['Enchantments',is('Enchantment')],pla:['Planeswalkers',is('Planeswalker')],land:['Lands',is('Land')],tok:['Tokens',i=>kind(i)==='Tokens'],
 ...Object.fromEntries(Object.entries(RARE).map(([c,n])=>['r'+c,[n,i=>i.rar===c]])),
 p0:['Under $1',cost(-1,100)],p1:['$1 to $5',cost(100,500)],p5:['$5 to $20',cost(500,2000)],p20:['$20 and up',cost(2000,1/0)],top:['Staples',staple],fun:['Foils, promos and special art',i=>version(i)!=='Regular']};
const ROWS=[['Color','w u b r g m c'],['Type','com cre ins sor art enc pla land tok'],['Rarity','rc ru rr rm'],['Price','p0 p1 p5 p20'],['Only show','top fun']].map(([t,l])=>[t,l.split(' ')]);
// A land has no color of its own, so it goes by the mana in its text and its land types.
const TYPES={Plains:'W',Island:'U',Swamp:'B',Mountain:'R',Forest:'G'},makes=i=>[...new Set([...(i.text||'').matchAll(/\{([WUBRG])(?:\/([WUBRGP]))?\}/g)].flatMap(m=>[m[1],m[2]]).concat(Object.keys(TYPES).filter(t=>has(line(i),t)).map(t=>TYPES[t])).filter(c=>COLORS[c]))];
// Picking red and green shows red cards, green cards, and cards that are both. Lands only join in when Lands is picked too.
function hues(i,want,lands){const l=land(i);if(l&&!lands)return false;const c=l?makes(i):[...(i.colors||'')];return!c.length?want.includes('c')&&(l||color(i)==='Colorless'):c.length>1&&want.includes('m')||c.every(x=>want.includes(x.toLowerCase()))}
// Picks in one row widen the list, and every row narrows it. The last row narrows with each pick.
const fits=(i,picks)=>ROWS.every(([t,l])=>{const w=l.filter(k=>picks.includes(k));return!w.length||(t==='Color'?hues(i,w,picks.includes('land')):t==='Only show'?w.every(k=>IS[k][1](i)):w.some(k=>IS[k][1](i)))});
const tags=i=>Object.entries(IS).filter(([k,[,t]])=>!/^p\d/.test(k)&&t(i)).map(([,[n]])=>n);

// Which entries are copies of another one, as [copy, the one it belongs to]. The first one in the list is the one that stays.
// With near set, another plain version of the card counts as a copy too when it's within a dollar. Special art and basic lands are picked for their looks, so those never do.
const exact=i=>[i.sid||[i.name,i.set,i.num].join('~').toLowerCase(),i.fin,i.cond].join('|');
function copies(items,near){const by=new Map,out=[];
 for(const i of items){const k=plain(i).toLowerCase(),l=by.get(k)||[];by.set(k,l);
  const to=l.find(x=>exact(x)===exact(i)||near&&kind(i)!=='Basic lands'&&!special(i)&&!special(x)&&x.fin===i.fin&&Math.abs(i.price-x.price)<=100);if(to)out.push([i,to]);else l.push(i)}
 return out}
// A random order that stays the same for the same seed, even when cards sell or get added.
const spin=(id,h)=>{for(const c of id)h=Math.imul(h^c.charCodeAt(),16777619);h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return(h^h>>>16)>>>0};
const order=(items,seed)=>{const h=spin(String(seed),2166136261);return items.map(i=>[spin(i.id,h),i]).sort((a,b)=>a[0]-b[0]).map(x=>x[1])};
// How good a card looks: special art first, then foils. It decides which of two cards with the same price goes first.
const LOOKS={Masterpiece:5,Borderless:5,Showcase:4,'Extended art':3,'Full art':3,'Retro frame':3,Promo:1},appeal=i=>(LOOKS[special(i)]||0)+(shiny(i)?2:0)-(kind(i)==='Basic lands'?2:0);
// The order in a binder and in what a buyer finds: the most expensive first.
const first=(a,b)=>(b.price||0)-(a.price||0)||appeal(b)-appeal(a);
// Fills n binders at random, with the same number of cards in each and the most expensive ones up front. Cards that are last(i) go behind all the others.
// It shares out one price step at a time, so no binder gets most of the expensive cards. When a card sells, most other ones stay in their binder.
const STEPS=[10000,5000,3000,2000,1000,700,500,300,100,-Infinity];
function fill(items,n,seed,last=()=>false){if(!n)return[];
 const out=Array.from({length:n},()=>[]),h=spin('binder '+seed,2166136261),groups=Array.from({length:STEPS.length*2},()=>[]);let done=0;
 for(const i of order(items,seed))groups[(last(i)?STEPS.length:0)+STEPS.findIndex(s=>(i.price||0)>=s)].push(i);
 for(const g of groups){done+=g.length;const room=Math.ceil(done/n);for(const i of g){let k=spin(i.id,h)%n;while(out[k].length>=room)k=(k+1)%n;out[k].push(i)}}
 return out.map(l=>l.sort((a,b)=>last(a)-last(b)||first(a,b)))}

// How often luck alone would give a kind at least this many sales (hi), or at most this many (lo), if every kind sold equally well.
const lf=[0],fact=n=>{for(let k=lf.length;k<=n;k++)lf[k]=lf[k-1]+Math.log(k);return lf[n]},ways=(n,k)=>fact(n)-fact(k)-fact(n-k);
function luck(all,sold,n,s){let hi=0,lo=0;const d=ways(all,sold);for(let k=Math.max(0,sold-all+n);k<=Math.min(n,sold);k++){const p=Math.exp(ways(n,k)+ways(all-n,sold-k)-d);if(k>=s)hi+=p;if(k<=s)lo+=p}return{hi,lo}}
// Nothing is called good or slow before this many cards have sold, or when luck would do the same more than 1 time in 20.
const ENOUGH=10,LUCK=.05;
// Takes [{i, n sold, amt}] and sorts it into groups, best first. say is well, slow, same, or few when there are too few to tell.
function tally(cards,group){const m=new Map,sold=cards.filter(c=>c.n>0).length;
 for(const c of cards){const g=group(c.i),r=m.get(g)||{name:g,shown:0,sold:0,copies:0,amt:0};r.shown++;r.sold+=c.n>0;r.copies+=c.n;r.amt+=c.amt;m.set(g,r)}
 for(const r of m.values()){const l=luck(cards.length,sold,r.shown,r.sold);r.rate=r.sold/r.shown;r.say=sold<ENOUGH||m.size<2?'':l.hi<LUCK?'well':l.lo<LUCK?'slow':r.shown*sold/cards.length>=3?'same':'few'}
 return[...m.values()].sort((a,b)=>b.rate-a.rate||b.sold-a.sold||b.shown-a.shown)}
return{kind,color,price,rarity,use,look,version,plain,exact,copies,order,first,fill,IS,ROWS,fits,tags,luck,tally,ENOUGH}})(typeof module==='object'?require('./facts.js'):{POPULAR,SPECIAL});
if(typeof module==='object')module.exports=sorter;
