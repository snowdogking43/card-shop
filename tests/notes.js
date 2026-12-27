// What the quick log understands. Runs without a browser.
const readNote=require('../log.js');let fails=0,passed=0;
const now=new Date(2026,11,26,18,0).getTime();// a Saturday
const cards=['Rhystic Study','Smothering Tithe','Sol Ring','Lightning Bolt','Boseiju, Who Endures','Sword of Fire and Ice','Swords to Plowshares',"Jace's Ingenuity",'Forest','Shock','Opt','Cyclonic Rift','Counterspell','Seven Dwarves'];
const names=new Map(cards.map(n=>[readNote.squash(n),n]));
const shop={now,card:k=>names.get(k),
 people:[{id:'r',name:'Riley'},{id:'s',name:'Big Sam'}],
 packs:[{id:'st',name:'Star Trek',what:'Play Booster',qty:3,price:500},{id:'stc',name:'Star Trek',what:'Collector Booster',qty:1,price:2600},{id:'rf',name:'Reality Fracture',what:'Play booster',qty:4,price:500},{id:'ho',name:'The Hobbit',what:'play',qty:2,price:650},{id:'mh',name:'Modern Horizons 3',what:'Play Booster',qty:2,price:900}],
 bundles:[{id:'kit',name:'Commander starter kit',what:'10 cards',qty:3,price:500}],
 items:[{id:'sol1',name:'Sol Ring',set:'Star Trek Commander',code:'trc',num:'499',fin:'nonfoil',qty:2,price:200},{id:'sol2',name:'Sol Ring',set:'Fallout',code:'pip',num:'239',fin:'foil',qty:1,price:250},{id:'rs',name:'Rhystic Study',set:'Jumpstart',code:'jmp',num:'1',fin:'nonfoil',qty:1,price:3500},{id:'opt',name:'Opt',set:'Dominaria',code:'dom',num:'60',fin:'nonfoil',qty:4,price:25},{id:'sfi',name:'Sword of Fire and Ice',set:'Darksteel',code:'dst',num:'148',fin:'nonfoil',qty:1,price:6000},{id:'bo',name:'Boseiju, Who Endures',set:'Neon Dynasty',code:'neo',num:'266',fin:'nonfoil',qty:1,price:3800}],
 list:[{name:'Star Trek',what:'Play Booster',mkt:487},{name:'Star Trek',what:'Collector Booster',mkt:2710},{name:'The Hobbit',what:'Play Booster',mkt:760},{name:'Reality Fracture',what:'Play Booster',mkt:430},{name:"Marvel's Spider-Man",what:'Play Booster',mkt:600},{name:"Marvel's Spider-Man",what:'Collector Booster',mkt:3400},{name:'Dominaria United',what:'Draft Booster',mkt:450},{name:'Dominaria United',what:'Set Booster',mkt:520},{name:'Dominaria',what:'Booster',mkt:900}]};
// Short form of an answer: kind, money with its sign, then what left (-) and what came in (+).
const say=(t,o={})=>{const r=readNote(t,{...shop,...o}),d=r.at?new Date(r.at):null;return[r.kind||'?',r.cents==null?'?':r.cents===0?'0':(r.dir>0?'+':r.dir<0?'-':'~')+(r.cents/100).toFixed(2)+(r.listed?' listed':''),
 ...r.out.map(x=>`-${x.n} ${x.unsure?'unsure':x.ids[0]||'none:'+x.name}`),...r.packs.map(x=>`+${x.n} ${x.name}/${x.what}${x.ids[0]?'='+x.ids[0]:''}`),...r.got.map(x=>`+${x.n} ${x.name}${x.known?'':'?'}`),...(r.who?['@'+r.who]:[]),...(d?[`${d.getMonth()+1}/${d.getDate()}`]:[])].join(' | ')};
const T=[
 // Sales
 ['sold 2 star trek packs for 10','sold | +10.00 | -2 st'],
 ['Sold two Star Trek packs for ten dollars to Riley','sold | +10.00 | -2 st | @r'],
 ['sold 2 startrek packs $10','sold | +10.00 | -2 st'],
 ['sold 1 realty fracture pack 5','sold | +5.00 | -1 rf'],
 ['sold 3 star trek packs 5 each','sold | +15.00 | -3 st'],
 ['sold star trek packs 3 for 15','sold | +15.00 | -3 st'],
 ['sold star trek pack x2 10 venmo','sold | +10.00 | -2 st'],
 ['sold 2 star trek for 10','sold | +10.00 | -2 st'],
 ['sold a star trek collector booster 25','sold | +25.00 | -1 stc'],
 ['sold hobbit collector 25','sold | +25.00 | -1 none:The Hobbit'],
 ['sold 2 modern horizons 3 packs for 20','sold | +20.00 | -2 mh'],
 ['sold 2 star trek packs','sold | +10.00 listed | -2 st'],
 ['sold hobbit 2 packs for 14','sold | +14.00 | -2 ho'],
 ['sold sol ring','sold | +2.00 listed | -1 sol1'],
 ['sold the hobbit play boosters 2x 13','sold | +13.00 | -2 ho'],
 ['sold twenty five bulk cards for five bucks','sold | +5.00'],
 ['sold 3 packs for 15','sold | +15.00 | -3 unsure'],
 ['sold sol ring 2','sold | +2.00 | -1 sol1'],
 ['sold 2 sol rings for $4','sold | +4.00 | -2 sol1'],
 ['sold foil sol ring 2.50','sold | +2.50 | -1 sol2'],
 ['sold fallout sol ring 2','sold | +2.00 | -1 sol2'],
 ['sold sword of fire and ice for 60 cash app','sold | +60.00 | -1 sfi'],
 ['sold boseiju who endures 38','sold | +38.00 | -1 bo'],
 ['sold sol ring 2, rhystic study 30 and 2 hobbit packs 12','sold | +44.00 | -2 ho | -1 rs | -1 sol1'],
 ['sold sol ring and rhystic study for 35','sold | +35.00 | -1 rs | -1 sol1'],
 ['sold 10 bulk cards 1','sold | +1.00'],
 ['sold 10 cards for a dollar','sold | +1.00'],
 ['sold 20 bulk rares for 5','sold | +5.00'],
 ['sold bulk 3','sold | +3.00'],
 ['sold commander starter kit 5','sold | +5.00 | -1 kit'],
 ['sold cyclonic rift 25','sold | +25.00'],
 ['guy bought a sol ring for 3','sold | +3.00 | -1 sol1'],
 ['riley bought 2 hobbit packs 13','sold | +13.00 | -2 ho | @r'],
 ['john bought rhystic study 34','sold | +34.00 | -1 rs'],
 ['sold star trek box 109','sold | +109.00'],
 ['sold star trek commander deck 45','sold | +45.00'],
 ['gave riley a star trek pack','sold | 0 | -1 st | @r'],
 ['sold 4 opts 1','sold | +1.00 | -4 opt'],
 ['sold something to big sam','sold | ? | @s'],
 ['sold sol ring 50 cents','sold | +0.50 | -1 sol1'],
 // Money spent
 ['bought binders 24.50','bought | -24.50'],
 ['bought 2 binders 24','bought | -24.00'],
 ['bought tablet 97.99, binders 24.50 and boxes 12','bought | -134.49'],
 ['paid 15 entry fee','bought | -15.00'],
 ['entry fee 15 last night','bought | -15.00 | 12/25'],
 ['spent $1,200 on cards','bought | -1200.00'],
 ['bought sleeves','bought | ?'],
 ['we bought sleeves 5 yesterday','bought | -5.00 | 12/25'],
 ['bought gas 20','bought | -20.00'],
 ['bought 4 boxes 12 each','bought | -48.00'],
 ['bought 2 boxes at 6 each and a binder 20','bought | -32.00'],
 ['bought 10 star trek packs 45','bought | -45.00 | +10 Star Trek/Play Booster=st'],
 ['bought 3 packs of dominaria united for 12','bought | -12.00 | +3 Dominaria United/Draft Booster'],
 ['bought 2 spiderman packs $11 on 12/20','bought | -11.00 | +2 Marvel\'s Spider-Man/Play Booster | 12/20'],
 ['bought 2 spiderman collector boosters 60','bought | -60.00 | +2 Marvel\'s Spider-Man/Collector Booster'],
 ['bought 4 hobbit packs at 5 each','bought | -20.00 | +4 The Hobbit/Play Booster=ho'],
 ['bought star trek booster box 109','bought | -109.00'],
 ['bought rhystic study off a guy for 20','bought | -20.00 | +1 Rhystic Study'],
 ['bought 4 sol rings 8','bought | -8.00 | +4 Sol Ring'],
 ['bought 3 forests 1','bought | -1.00 | +3 Forest'],
 // Trades
 ['traded sol ring for rhystic study plus 5 cash','trade | +5.00 | -1 sol1 | +1 Rhystic Study'],
 ['traded sol ring and 5 for rhystic study','trade | -5.00 | -1 sol1 | +1 Rhystic Study'],
 ['traded my rhystic study for smothering tithe','trade | 0 | -1 rs | +1 Smothering Tithe'],
 ['traded rhystic study for 3 star trek packs','trade | 0 | -1 rs | +3 Star Trek/Play Booster=st'],
 ['swapped 2 hobbit packs with riley for sword of fire and ice','trade | 0 | -2 ho | +1 Sword of Fire and Ice | @r'],
 ['traded sol ring for a stack of lands and he gave me 3','trade | +3.00 | -1 sol1 | +1 Stack? | +1 Lands?'],
 ['traded sol ring for counterspell, i paid 4','trade | -4.00 | -1 sol1 | +1 Counterspell'],
 // Packs opened and won
 ['opened 3 star trek packs','opened | 0 | -3 st'],
 ['cracked a hobbit pack got rhystic study','opened | 0 | -1 ho | +1 Rhystic Study'],
 ['won 3 star trek packs','won | 0 | +3 Star Trek/Play Booster=st'],
 ['won 2 reality fracture packs, entry fee 10','won | -10.00 | +2 Reality Fracture/Play Booster=rf'],
 ['won 2 packs at friday night magic','won | 0'],
 // Not enough to go on, so the app has to ask
 ['binders 24.50','? | ?24.50'],
 ['',"? | ?"],
];
for(const[t,want]of T){let got=say(t);if(want==='? | ?24.50'){const r=readNote(t,shop);got=`${r.kind||'?'} | ?${r.cents==null?'':(r.cents/100).toFixed(2)}`}const c=got===want;c?passed++:fails++;console.log(`${c?'PASS':'FAIL'} notes: ${t||'(empty)'}`,c?'':`\n      wanted ${want}\n      got    ${got}`)}
// Tapping a button beats the words.
for(const[t,kind,want]of[['binders 24.50','bought','bought | -24.50'],['2 star trek packs 10','sold','sold | +10.00 | -2 st'],['2 star trek packs 9','bought','bought | -9.00 | +2 Star Trek/Play Booster=st'],['sol ring for opt','trade','trade | 0 | -1 sol1 | +1 Opt']]){const got=say(t,{kind}),c=got===want;c?passed++:fails++;console.log(`${c?'PASS':'FAIL'} notes: ${kind} + ${t}`,c?'':`\n      wanted ${want}\n      got    ${got}`)}
console.log(`notes: ${passed} passed, ${fails} failed`);if(fails)process.exitCode=1;
