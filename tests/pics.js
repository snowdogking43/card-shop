// Downloading pictures: short and long Wi-Fi drops, closing the app half way, and the shop's own cards getting theirs by themselves.
const {test}=require('./kit');
test('picture downloads',async({p,c,a,ok,T,txt,tab,said,toast,start})=>{
 const db=(f,x)=>p.evaluate(([f,x])=>new Promise(r=>{const q=indexedDB.open('card-catalog');q.onsuccess=()=>{const d=q.result,done=v=>{d.close();r(v)},all=(s,g)=>{const k=d.transaction(s).objectStore(s).getAll();k.onsuccess=()=>g(k.result)};
  if(f==='saved')all('idx',l=>done(l.filter(e=>e.size===x).reduce((n,e)=>n+e.ids.length,0)));if(f==='one')all('idx',l=>{const id=l.find(e=>e.size===x).ids[0];all('rows',v=>done(v.flat().find(c=>c[0]===id)))});if(f==='forget'){const t=d.transaction('meta','readwrite');t.objectStore('meta').delete('want');t.oncomplete=()=>done()}}}),[f,x]);
 const going=(n=0)=>p.waitForFunction(n=>+(document.querySelector('.cprog')?.textContent.match(/^Pictures: ([\d,]+) of/)?.[1].replace(/,/g,'')||0)>n,n,{timeout:30000}),waiting=()=>p.waitForFunction(()=>/Waiting for the internet/.test(document.querySelector('.cprog')?.textContent),null,{timeout:20000});
 const stopped=async()=>/stopped at [\d,]+ of [\d,]+/.test((await p.locator('.note').allInnerTexts()).join()),reopen=async()=>{await p.reload();await p.waitForSelector('nav')},find=async q=>{await p.fill('#aq',q);await a('lookany');await p.waitForSelector('#found [data-a=pick]');await T(300)},wide=()=>p.evaluate(()=>document.querySelector('#plist .pic img')?.naturalWidth||0);
 await start();
 // The shop's own card, added while pictures can't be reached.
 await c.route('**/large/**',r=>r.abort());await p.click('.steps [data-a=new]');await p.fill('#find','trc 499');await p.keyboard.press('Enter');await a('pick');await p.fill('[name=price]','2');await p.click('#panel .pk');await toast(/will come by itself/);await p.waitForSelector('#find');await a('close');const none=await p.locator('.tile .pic img').count();
 await c.unroute('**/large/**');await c.setOffline(true);await c.setOffline(false);await p.waitForSelector('.tile .pic img');ok('own card gets its picture when the internet is back',none===0&&await p.evaluate(()=>document.querySelector('.tile .pic img').naturalWidth)===672);
 // The full set.
 await tab('all');await a('getpics','[data-z=n]');await going();await tab('cards');ok('progress shows on every tab',await p.locator('.note .cprog').count()===1);
 await a('tobuyer');ok('buyers never see it',await p.locator('.cprog').count()===0);await a('lock');
 await c.setOffline(true);await waiting();const n1=await db('saved','n');await c.setOffline(false);await going(n1);ok('short drop: waits, then carries on by itself',n1>0,n1+' before');
 await reopen();ok('closed half way: offers to continue',await stopped());await p.click('.note [data-a=getpics]');await going(n1);await p.click('.note [data-a=stopjob]');await p.waitForFunction(()=>!document.querySelector('.cprog'),null,{timeout:20000});ok('pausing on purpose: no reminder',!await stopped());await reopen();ok('and none after reopening',!await stopped());
 await db('forget');await reopen();ok('half a set from an older version: offers to continue',await stopped());await a('nopics');const hid=!await stopped();await T(300);await reopen();ok('Not now is remembered',hid&&!await stopped());
 // What an offline search shows.
 const got=await db('one','n');await c.setOffline(true);await find(got[2]+' '+got[3]);ok('saved picture shows offline',await wide()===488&&!await p.isVisible('#nopic'),got[1]);await a('close');
 await find('lea 233');ok('picture not saved: says why and where to get it',await wide()===0&&await p.isVisible('#nopic')&&/All cards/.test(await txt('#nopic')));await a('close');await find('trc 499');ok('own card shows its sharp picture in search',await wide()===672);await a('close');
 await c.setOffline(false);await find('lea 233');await p.waitForSelector('#plist .pic img');ok('online: pictures come from the internet, no message',!await p.isVisible('#nopic'));await a('close');await p.fill('#aq','');
 // A long drop. The clock is sped up.
 await p.clock.install();await reopen();await tab('all');await a('getpics','[data-z=n]');await going();await c.setOffline(true);await waiting();let k=0;for(;k<60&&await p.locator('.cprog').count();k++){await p.clock.runFor(11000);await new Promise(r=>setTimeout(r,50))}
 ok('long drop: stops and says so',k>5&&k<60&&/connection dropped/.test(await said()),k+' waits');await tab('cards');ok('and offers to continue',await stopped())});
