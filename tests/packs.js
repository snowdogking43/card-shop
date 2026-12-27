// Pictures of sealed packs: stock pictures come out whole, sharp and without a box around them.
const {test,tmp}=require('./kit');
test('pack pictures',async({p,a,ok,T,txt,tab,start,save})=>{await start();await tab('packs');
 // Three made-up pictures: a cut-out on a see-through square, one on white, and a phone photo of a pack on a table.
 const draw=(kind,type,w,h)=>p.evaluate(([kind,type,w,h])=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
  if(kind==='white'){g.fillStyle='#fff';g.fillRect(0,0,w,h)}if(kind==='photo'){const s=g.createLinearGradient(0,0,w,h);s.addColorStop(0,'#6b4a30');s.addColorStop(1,'#c9a27a');g.fillStyle=s;g.fillRect(0,0,w,h)}
  const pw=h*.4,ph=h*.8,x=(w-pw)/2,y=(h-ph)/2;g.fillStyle='#26385f';g.beginPath();g.roundRect(x,y,pw,ph,kind==='white'?0:pw*.08);g.fill();g.fillStyle='#e0a93b';g.beginPath();g.arc(w/2,h/2,pw*.3,0,7);g.fill();return c.toDataURL(type,.95)},[kind,type,w,h]);
 const add=async(name,kind,type,w,h)=>{const buffer=Buffer.from((await draw(kind,type,w,h)).split(',')[1],'base64');await a('bundle','[data-kind=pack]');await p.fill('[name=name]',name);await p.fill('[name=what]','Play booster');await p.fill('[name=qty]','4');await p.check('[name=own]');await p.fill('[name=price]','6');await p.setInputFiles('#panel [name=photo]',{name:'x.'+type.split('/')[1],mimeType:type,buffer});await save();await p.waitForFunction(()=>!document.querySelector('#sheet.on'))};
 await add('Star Trek','clear','image/png',2000,2000);await add('The Hobbit','white','image/jpeg',1000,1000);await add('Reality Fracture','photo','image/jpeg',1500,2000);
 await a('tobuyer');await a('seek');await p.click('.chips [data-t=packs]');await p.waitForFunction(()=>document.querySelectorAll('.good .pic.whole img').length===3);
 const see=n=>p.locator('.good .pic.whole img').nth(n).evaluate(async i=>{await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const g=c.getContext('2d');g.drawImage(i,0,0);return{r:i.naturalWidth/i.naturalHeight,h:i.naturalHeight,corner:g.getImageData(1,1,1,1).data[3],mid:g.getImageData(4,c.height/2,1,1).data[3],fit:getComputedStyle(i).objectFit}});
 const[c,w,f]=[await see(0),await see(1),await see(2)];
 ok('empty space around a cut-out is trimmed',Math.abs(c.r-.5)<.02,JSON.stringify(c));ok('and it stays see-through, with no black box',c.corner===0&&c.mid===255);ok('large pictures stay sharp',c.h===1400,c.h);ok('white around a product shot is trimmed',Math.abs(w.r-.5)<.02,JSON.stringify(w));ok('a phone photo is left alone',Math.abs(f.r-.75)<.01,JSON.stringify(f));ok('the whole pack shows',[c,w,f].every(x=>x.fit==='contain'));
 if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
 await p.reload();await p.waitForSelector('nav, .sign, .bar');await T(400);if(await p.locator('nav').count())await a('tobuyer');await p.waitForFunction(()=>document.querySelectorAll('.pic.whole img').length===3);ok('still there after closing the app',true)});
// A made-up file of wrapper pictures: one picture stored as it is and the rest squeezed, in a folder, with a stray note in it.
test('pack picture file',async({p,a,ok,T,txt,tab,start,toast,save})=>{await start();
 const color=c=>p.evaluate(c=>{const k=document.createElement('canvas');k.width=100;k.height=180;const g=k.getContext('2d');g.fillStyle=c;g.fillRect(0,0,100,180);return k.toDataURL('image/png').split(',')[1]},c);
 const zip=tmp('packs.zip'),cut=tmp('cut.zip'),py=`import sys,json,base64,zipfile
with zipfile.ZipFile(sys.argv[1],'w') as z:
    z.writestr('Pack pictures/','')
    z.writestr('Pack pictures/read me.txt','hello')
    for k,(n,b) in enumerate(json.load(sys.stdin)):z.writestr('Pack pictures/'+n,base64.b64decode(b),8 if k else 0)`;
 const make=(f,l)=>require('child_process').execFileSync('python3',['-c',py,f],{input:JSON.stringify(l)}),[red,green,blue]=[await color('#ff0000'),await color('#00ff00'),await color('#0000ff')];
 make(zip,[['Star Trek - Play Booster 1.png',red],['Star Trek - Play Booster 2.png',green],['The Hobbit - Collector Booster.png',blue]]);
 const pick=async f=>{const[c]=await Promise.all([p.waitForEvent('filechooser'),a('getart')]);await c.setFiles(f)};
 // What each pack in the list is drawn with: a color from the pictures above, or the flower drawing.
 const see=s=>p.locator(s).evaluateAll(l=>Promise.all(l.map(async e=>{const i=e.querySelector('.pic.whole img');if(!i)return'drawn';await i.decode();const k=document.createElement('canvas');k.width=k.height=1;const g=k.getContext('2d');g.drawImage(i,0,0,1,1);const[r,v,b]=g.getImageData(0,0,1,1).data;return r>200?'red':v>200?'green':b>200?'blue':'?'})));
 for(const n of['won 3 star trek packs','won 2 hobbit packs','won 1 hobbit collector pack']){await a('quick','.quick');await p.fill('#say',n);await T(300);await save()}
 const packs='main .thing:has([data-a=bundle])';await tab('packs');ok('drawings until pictures are loaded',(await see(packs)).join()==='drawn,drawn,drawn'&&/Show the real wrappers/.test(await txt('main')),await see(packs));
 await pick(__filename);await toast(/not the pack pictures file/);ok('the wrong file does nothing',(await see(packs)).join()==='drawn,drawn,drawn');
 await pick(zip);await toast(/3 pack pictures loaded\.$/);await T(300);ok('each pack finds its own picture',(await see(packs)).join()==='red,drawn,blue',await see(packs));ok('and it says how many there are',/Real pictures of 2 kinds of packs/.test(await txt('main')));
 const edit=n=>p.locator(packs).nth(n).locator('[data-a=bundle]').click();
 await edit(0);await T(200);ok('asks which wrapper',/Which wrapper is yours/.test(await txt('#packart'))&&await p.locator('#packart .pic img').count()===2&&!await p.isVisible('[name=flower] >> nth=0'));await p.locator('#packart label').nth(1).click();await save();await T(200);ok('shows the one you picked',(await see(packs)).join()==='green,drawn,blue',await see(packs));
 await a('bundle','[data-kind=pack]');await p.fill('[name=name]','Star Trek');await p.fill('[name=what]','play');await T(200);await p.fill('[name=qty]','2');await save();await T(200);ok('adding more keeps that choice',(await see(packs)).join()==='green,drawn,blue',await see(packs));
 await edit(1);await T(200);ok('a pack without a picture still picks a flower',await txt('#packart')===''&&await p.isVisible('.pickf .posy >> nth=0'));await a('close');
 await edit(2);await p.setInputFiles('[name=photo]',{name:'mine.png',mimeType:'image/png',buffer:Buffer.from(green,'base64')});await save();await T(300);ok('your own photo comes first',(await see(packs)).join()==='green,drawn,green',await see(packs));
 await edit(2);await T(200);await p.locator('#packart label').first().click();await save();await T(300);ok('and can be swapped back',(await see(packs)).join()==='green,drawn,blue',await see(packs));
 await a('tobuyer');await T(400);ok('buyers see the wrappers',(await see('.good')).join()==='green,drawn,blue',await see('.good'));await a('lock');
 await p.reload();await p.waitForSelector('nav');await tab('packs');await T(300);ok('still there after closing the app',(await see(packs)).join()==='green,drawn,blue',await see(packs));
 await tab('settings');const[d]=await Promise.all([p.waitForEvent('download'),a('backup')]),bak=await d.path();await a('wipe');await T(300);await tab('packs');ok('erasing takes the pictures too',/Show the real wrappers/.test(await txt('main')));
 const f=tmp('b.json');require('fs').copyFileSync(bak,f);await tab('settings');await p.setInputFiles('#restore',f);await toast(/Restored/);await tab('packs');await T(300);ok('a backup brings back the ones in use',(await see(packs)).join()==='green,drawn,blue',await see(packs));
 const fs=require('fs'),whole=fs.readFileSync(zip);make(cut,[['Star Trek - Play Booster 1.png',blue],['The Hobbit - Play Booster.png',red]]);const b=fs.readFileSync(cut),at=b.indexOf('PK\x01\x02'),name=b.indexOf('Pack pictures/The Hobbit - Play Booster.png',at);b.writeUInt32LE(b.length+500,name-26);fs.writeFileSync(cut,b);await pick(cut);await toast(/1 pack picture loaded\. The rest of the file is damaged/);ok('a damaged file says so and keeps what it could read',true)});
