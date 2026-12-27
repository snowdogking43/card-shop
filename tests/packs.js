// Pictures of sealed packs: stock pictures come out whole, sharp and without a box around them.
const {test}=require('./kit');
test('pack pictures',async({p,a,ok,T,txt,tab,start,save})=>{await start();await tab('packs');
 // Three made-up pictures: a cut-out on a see-through square, one on white, and a phone photo of a pack on a table.
 const draw=(kind,type,w,h)=>p.evaluate(([kind,type,w,h])=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
  if(kind==='white'){g.fillStyle='#fff';g.fillRect(0,0,w,h)}if(kind==='photo'){const s=g.createLinearGradient(0,0,w,h);s.addColorStop(0,'#6b4a30');s.addColorStop(1,'#c9a27a');g.fillStyle=s;g.fillRect(0,0,w,h)}
  const pw=h*.4,ph=h*.8,x=(w-pw)/2,y=(h-ph)/2;g.fillStyle='#26385f';g.beginPath();g.roundRect(x,y,pw,ph,kind==='white'?0:pw*.08);g.fill();g.fillStyle='#e0a93b';g.beginPath();g.arc(w/2,h/2,pw*.3,0,7);g.fill();return c.toDataURL(type,.95)},[kind,type,w,h]);
 const add=async(name,kind,type,w,h)=>{const buffer=Buffer.from((await draw(kind,type,w,h)).split(',')[1],'base64');await a('bundle','[data-kind=pack]');await p.fill('[name=name]',name);await p.fill('[name=what]','Play booster');await p.fill('[name=qty]','4');await p.fill('[name=price]','6');await p.setInputFiles('#panel [name=photo]',{name:'x.'+type.split('/')[1],mimeType:type,buffer});await save();await p.waitForFunction(()=>!document.querySelector('#sheet.on'))};
 await add('Star Trek','clear','image/png',2000,2000);await add('The Hobbit','white','image/jpeg',1000,1000);await add('Reality Fracture','photo','image/jpeg',1500,2000);
 await a('tobuyer');await a('seek');await p.click('.chips [data-t=packs]');await p.waitForFunction(()=>document.querySelectorAll('.good .pic.whole img').length===3);
 const see=n=>p.locator('.good .pic.whole img').nth(n).evaluate(async i=>{await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const g=c.getContext('2d');g.drawImage(i,0,0);return{r:i.naturalWidth/i.naturalHeight,h:i.naturalHeight,corner:g.getImageData(1,1,1,1).data[3],mid:g.getImageData(4,c.height/2,1,1).data[3],fit:getComputedStyle(i).objectFit}});
 const[c,w,f]=[await see(0),await see(1),await see(2)];
 ok('empty space around a cut-out is trimmed',Math.abs(c.r-.5)<.02,JSON.stringify(c));ok('and it stays see-through, with no black box',c.corner===0&&c.mid===255);ok('large pictures stay sharp',c.h===1400,c.h);ok('white around a product shot is trimmed',Math.abs(w.r-.5)<.02,JSON.stringify(w));ok('a phone photo is left alone',Math.abs(f.r-.75)<.01,JSON.stringify(f));ok('the whole pack shows',[c,w,f].every(x=>x.fit==='contain'));
 if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
 await p.reload();await p.waitForSelector('nav, .sign, .bar');await T(400);if(await p.locator('nav').count())await a('tobuyer');await p.waitForFunction(()=>document.querySelectorAll('.pic.whole img').length===3);ok('still there after closing the app',true)});
