// Trade-ins and store credit.
const {test}=require('./kit');
test('trade-ins',async({real,p,a,ok,T,txt,tab,said,start,binder,offline,wide,save})=>{
 const add=async(q,v,n)=>{await p.fill('#find',q);await p.keyboard.press('Enter');await p.locator('[data-a=pick]').first().click();await p.fill('[name=price]',v);await p.fill('[name=qty]',n);await save();await p.waitForSelector('#find')};
 await start();await tab('cards');await p.click('main .row [data-a=new]');await add('trc 499','2','1');await a('close');
 await tab('trades');await a('newtrade');await add('trc 499','10','2');await add('pip 239','5','1');await a('close');await p.waitForFunction(()=>document.querySelectorAll('.box .pic img').length>=2);
 let m=await txt('main');ok('70% and 50% offers',/Give credit \$17\.50/.test(m)&&/Pay cash \$12\.50/.test(m));
 await a('endtrade','[data-kind=trade]');await save();ok('credit needs a name',/Pick a buyer/.test(await said()));await p.fill('[name=nick]','Trader');await save();ok('credit given',/Trader now has \$17\.50/.test(await said()));
 await a('undotrade');await T();await tab('buyers');ok('undo trade',!/store credit/.test(await txt('main')));
 await tab('trades');await a('newtrade');await add('trc 499','10','2');await a('close');await a('endtrade','[data-kind=trade]');await p.selectOption('[name=who]',{label:'Trader'});await save();
 await real();await a('tobuyer');await binder();ok('buyers cannot see unprocessed',(await p.locator('.pocket .pic').count())===1&&!/×/.test(await txt('.book .pocket')));await a('lock');
 await tab('trades');await a('process');ok('cost carried over',await p.inputValue('[name=cost]')==='7.00');await p.fill('[name=price]','9');await p.fill('[name=qty]','1');await save();ok('merged, one left to process',/now it's 2/.test(await said())&&/1 × Sol Ring/.test(await txt('main')),await said());
 await a('undotrade');await T();ok('undo blocked once in shop',/already in the shop/.test(await said()));
 await a('tobuyer');await binder();await p.locator('.pocket [data-a=add]').first().click();await p.locator('.pocket [data-a=add]').first().click();await p.fill('#nick','trader');await a('ready');await a('lock2');await a('order');ok('credit covers part',/Collect \$4\.00/.test(await txt('#due')),await txt('#due'));await p.fill('#final','20');ok('due updates',/\$6\.00/.test(await txt('#due')));await p.fill('#final','18');await save();ok('points only on money paid',/4 points/.test(await said()),await said());
 await tab('stats');ok('no credit owed now',/Store credit you owe\s*\$0\.00/.test(await txt('main')));await tab('orders');await a('order');await a('undo');await T();await tab('buyers');ok('undo sale returns credit',/\$14\.00 store credit/.test(await txt('main')));
 await offline();await p.reload();await tab('trades');await a('newtrade');await p.fill('#find','Typed');await a('manual');await p.fill('[name=price]','4');await save();await p.waitForSelector('#find');await a('close');await a('endtrade','[data-kind=cash]');await p.fill('[name=amount]','3');await save();await tab('stats');ok('offline cash trade, haggled',/Cash paid for trade-ins\s*\$3\.00/.test(await txt('main')));await tab('trades');ok('haggled cost',/You gave \$3\.00 each/.test(await txt('main')));
 await p.setViewportSize({width:800,height:1230});ok('no sideways scroll',await wide())});
