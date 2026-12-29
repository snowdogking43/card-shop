// Shared helpers for the tests. Each test file gets its own small web server and its own clean browser.
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),os=require('os');
// Made-up market prices for sealed packs, so the tests don't change with the real ones.
const PRICES=path.join(__dirname,'pack-prices.json');
const ROOT=path.resolve(__dirname,'..'),TYPE={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.gz':'application/gzip'};
function serve(dir,port=0,list={f:PRICES}){return new Promise(done=>{const s=http.createServer((q,r)=>{let f=path.join(dir,decodeURIComponent(new URL(q.url,'http://x').pathname));if(f.endsWith('/'))f+='index.html';if(f.endsWith('catalog/packs.json'))f=list.f||'none';fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'Content-Type':TYPE[path.extname(f)]||'text/plain','Cache-Control':'max-age=600'});r.end(e?'missing':b)})});s.listen(port,'127.0.0.1',()=>done({port:s.address().port,stop:()=>new Promise(k=>{s.close(k);s.closeAllConnections()})}))})}
exports.tmp=n=>path.join(fs.mkdtempSync(path.join(os.tmpdir(),'shop-')),n);
exports.ROOT=ROOT;
exports.test=async(name,fn,{site=ROOT,file='',context={},market=PRICES}={})=>{
 let fails=0,passed=0;const ok=(n,c,x='')=>{c?passed++:fails++;console.log(`${c?'PASS':'FAIL'} ${name}: ${n}`,x)};
 const list={f:market};let srv=file?null:await serve(site,0,list);const url=file?'file://'+file:`http://localhost:${srv.port}/`;
 const b=await chromium.launch(),c=await b.newContext({viewport:{width:1280,height:752},acceptDownloads:true,...context});c.setDefaultTimeout(12000);
 const hook=p=>{p.on('pageerror',e=>{fails++;console.log(`FAIL ${name}: page error`,e.message)});p.on('console',m=>{if(m.type()==='error'&&!/ERR_INTERNET_DISCONNECTED|ERR_CONNECTION|ERR_FAILED|status of 404/.test(m.text())){fails++;console.log(`FAIL ${name}: console`,m.text().slice(0,300))}});p.on('dialog',d=>d.accept());return p};
 const p=hook(await c.newPage()),T=(n=200)=>p.waitForTimeout(n),txt=s=>p.innerText(s);
 const t={p,c,ok,url,T,txt,hook,a:(n,s='')=>p.click(`[data-a=${n}]${s}`),tab:k=>p.click(`nav [data-t=${k}]`),toast:(re,ms=20000)=>p.waitForFunction(([s,f])=>new RegExp(s,f).test(document.getElementById('toast').textContent),[re.source,re.flags],{timeout:ms}),said:()=>txt('#toast'),
  save:async()=>{await p.click('#panel .pk');await T()},
  // Opens the shop for the first time and waits for the card list that comes with it.
  start:async()=>{await p.goto(url);await t.toast(/are saved on this device/,60000)},
  binder:async(id='b1')=>{await p.click(`[data-a=btab][data-t=${id}]`);await p.waitForSelector('.book')},
  // Shows buyers the real binders page by page, instead of every card mixed at random.
  real:async()=>{await t.tab('binders');await t.a('view','[data-k=real]');await T(100)},
  place:async k=>{await p.click(`.tabs [data-t=${k}]`)},
  pin:async v=>{await p.fill('#panel [name=pin]',v);await p.keyboard.press('Enter');await T(100)},
  // Swaps the list of pack prices the shop downloads.
  market:f=>{list.f=f},
  // No internet at all: the browser is offline and the web server is gone.
  offline:async()=>{await c.setOffline(true);if(srv){await srv.stop()}},online:async()=>{if(!file){srv=await serve(site,+new URL(url).port,list)}await c.setOffline(false)},
  wide:()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),pics:s=>p.locator(s+' .pic img').count()};
 try{await fn(t)}catch(e){fails++;console.log(`FAIL ${name}: stopped`,e.message.slice(0,700))}
 await b.close();if(srv)await srv.stop().catch(()=>{});console.log(`${name}: ${passed} passed, ${fails} failed`);if(fails)process.exitCode=1};
