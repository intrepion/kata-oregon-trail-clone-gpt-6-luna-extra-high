const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function open(store=new Map(), roll=0.5, fields={leader:'Mara West',role:'carpenter',partySize:'4',month:'4'}) {
 const nodes=new Map();
 const timers=new Map();
 let timerId=0;
 class E {
  events={};style={};hidden=true;classes=new Set();
  classList={
   add:name=>this.classes.add(name),remove:name=>this.classes.delete(name),
   toggle:(name,on)=>on?this.classes.add(name):this.classes.delete(name),
  };
  addEventListener(k,fn){(this.events[k]??=[]).push(fn)}
  emit(k,e={}){for(const fn of this.events[k]??[])fn({preventDefault(){},...e})}
 }
 const el=id=>{if(!nodes.has(id))nodes.set(id,new E());return nodes.get(id)};
 const settings={pace:['easy','steady','hard'],ration:['meager','filling']};
 const controls=Object.fromEntries(Object.entries(settings).map(([kind,values])=>[
  `[data-${kind}]`,values.map(value=>Object.assign(new E(),{dataset:{[kind]:value}})),
 ]));
 const doc=Object.assign(new E(),{querySelector:el,querySelectorAll:selector=>controls[selector]??[]});
 const rand=Object.create(Math);rand.random=()=>roll;
 class Fields {get(k){return fields[k]??null}}
 const ctx=vm.createContext({document:doc,window:{
  setTimeout(fn,delay){assert.equal(delay,2300);timers.set(++timerId,fn);return timerId;},
  clearTimeout(id){timers.delete(id);},scrollTo(){},
 },Math:rand,FormData:Fields,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});
 vm.runInContext(fs.readFileSync('game.js','utf8'),ctx);
 return {el,store,controls,flushToast(){for(const fn of timers.values())fn();timers.clear();},click:(key,value)=>doc.emit('click',{target:{closest:s=>s==='[data-'+key+']'?{dataset:{[key]:value}}:null}}),saved:()=>JSON.parse(store.get('westward-trail-save-v1'))};
}
test('resumed trail journals retain the correct region at route boundaries',()=>{
 const key='westward-trail-save-v1';
 const initial=open();initial.el('#start-form').emit('submit');
 const base=initial.saved();
 for(const [miles,region] of [
  [314,'Kansas River country'],[315,'The Platte country'],
  [540,'The Nebraska bluffs'],[650,'The high plains'],
  [850,'Sweetwater country'],[1010,'The Wind River country'],
  [1190,'The high desert'],[1390,'Snake River country'],
  [1580,'The Idaho uplands'],[1830,'The Blue Mountains'],[2050,'The Columbia country'],
 ]){
  const x=open(new Map([[key,JSON.stringify({...base,miles})]]));
  x.el('#load-save').emit('click');
  assert.equal(x.el('#location-title').textContent,region);
  assert.equal(x.saved().miles,miles);
 }
});
test('a late December camp advances into January and records hunger consequences',()=>{
 const key='westward-trail-save-v1';
 const initial=open();initial.el('#start-form').emit('submit');
 const base=initial.saved();
 const x=open(new Map([[key,JSON.stringify({...base,miles:1190,food:0,month:11,year:1848,calendarDay:29,ration:'meager'})]]));
 x.el('#load-save').emit('click');
 x.click('action','rest');
 const after=x.saved();
 assert.equal(after.year,1849);
 assert.equal(after.month,0);
 assert.equal(after.calendarDay,2);
 assert.equal(after.food,0);
 assert.ok(after.party.some((member,i)=>member.health<base.party[i].health));
 assert.match(x.el('#journal-list').innerHTML,/Hunger weakened the party/);
});

const saveKey='westward-trail-save-v1';
function restored(patch={},roll=0.5) {
 const initial=open(); initial.el('#start-form').emit('submit');
 const saved={...initial.saved(),...patch};
 const run=open(new Map([[saveKey,JSON.stringify(saved)]]),roll);
 run.el('#load-save').emit('click');
 return run;
}

test('empty or incomplete departure forms fall back to a valid expedition',()=>{
 const blank=open(new Map(),0.5,{});
 blank.el('#save-trip').emit('click');
 assert.equal(blank.store.has(saveKey),false);
 blank.el('#start-form').emit('submit');
 assert.equal(blank.saved().leader,'Clara Bennett');
 assert.equal(blank.saved().party.length,4);
 assert.equal(blank.saved().role,'farmer');
 assert.equal(blank.saved().startMonth,4);
 const whitespace=open(new Map(),0.5,{leader:'   ',role:'unknown',partySize:'99',month:'2'});
 whitespace.el('#start-form').emit('submit');
 assert.equal(whitespace.saved().leader,'Clara Bennett');
 assert.equal(whitespace.saved().role,'farmer');
 assert.equal(whitespace.saved().party.length,6);
 assert.equal(whitespace.saved().startMonth,3);
});

test('fast travel may harm the team and stop after a short march to the river',()=>{
 const run=restored({miles:57,pace:'hard'},0.10);
 const before=run.saved();
 run.click('action','travel');
 assert.equal(run.saved().miles,60);
 assert.equal(run.saved().pending.riverId,'kansas');
 assert.equal(run.saved().oxen,before.oxen-1);
 assert.ok(run.saved().party.some((member,i)=>member.health<before.party[i].health));
 assert.match(run.el('#journal-list').innerHTML,/short day&#39;s march/);
 const stopped=run.saved();
 for(const action of ['hunt','rest']) run.click('action',action);
 run.click('pace','easy');
 run.click('ration','meager');
 assert.deepEqual(run.saved(),stopped);
 const gentle=restored({miles:75,crossings:['kansas'],pace:'easy'},0.95);
 gentle.click('action','travel');
 assert.equal(gentle.saved().wagon,100);
 assert.equal(gentle.saved().pending,null);
 assert.equal(gentle.saved().oxen,4);
});

test('a calm ford crosses without damage, and a new month need not start a new year',()=>{
 const run=restored({pending:{kind:'river',riverId:'kansas'},miles:60,month:4,calendarDay:30},0.95);
 const before=run.saved();
 run.click('choice','ford');
 assert.equal(run.saved().month,5);
 assert.equal(run.saved().calendarDay,1);
 assert.equal(run.saved().year,before.year);
 assert.equal(run.saved().wagon,before.wagon);
 assert.deepEqual(run.saved().crossings,['kansas']);
 assert.match(run.el('#journal-list').innerHTML,/far bank safely/);
});

test('a short hunt, a missed large hunt, and canceling spend different resources',()=>{
 const small=restored({},0.20);
 const initial=small.saved();
 small.click('action','hunt'); small.click('choice','small');
 assert.equal(small.saved().ammo,initial.ammo-3);
 assert.ok(small.saved().food>initial.food);
 assert.match(small.el('#journal-list').innerHTML,/small game hunt brings/);
 const large=restored({},0.95);
 large.click('action','hunt'); large.click('choice','large');
 assert.equal(large.saved().ammo,initial.ammo-8);
 assert.equal(large.saved().elapsedDays,initial.elapsedDays+1);
 assert.match(large.el('#journal-list').innerHTML,/large game hunt turns up nothing/);
 const before=large.saved();
 large.click('action','hunt'); large.click('choice','cancel');
 assert.equal(large.el('#event-panel').hidden,true);
 assert.deepEqual(large.saved(),before);
});

test('a supplied camp heals injured travelers and shows unaffordable goods',()=>{
 const initial=restored().saved();
 const run=restored({
  cash:0,
  party:initial.party.map((member,i)=>({...member,health:[60,30,0,100][i],alive:i!==2})),
 });
 assert.match(run.el('#party-list').innerHTML,/>Fair</);
 assert.match(run.el('#party-list').innerHTML,/>Poor</);
 assert.match(run.el('#party-list').innerHTML,/>Gone</);
 run.el('#trade-open').emit('click');
 assert.match(run.el('#trade-items').innerHTML,/data-buy="food" disabled/);
 run.el('#trade-close').emit('click');
 run.click('action','rest');
 assert.equal(run.saved().elapsedDays,3);
 assert.ok(run.saved().party[0].health>60);
 assert.equal(run.saved().party[2].health,0);
 assert.match(run.el('#journal-list').innerHTML,/A proper meal and sleep/);
});

test('hunger ends a journey with no survivors and a finished save is not resumed',()=>{
 const start=restored().saved();
 const run=restored({food:0,party:start.party.map(member=>({...member,health:1}))});
 run.click('action','rest');
 const ended=run.saved();
 assert.equal(ended.outcome,'loss');
 assert.ok(ended.party.every(member=>!member.alive));
 assert.match(run.el('#end-message').textContent,/No one in the party is able to continue/);
 assert.ok(ended.journal.some(({message})=>/dies after the party runs out of food/.test(message)));
 const loaded=open(run.store);
 assert.equal(loaded.el('#load-save').hidden,true);
 loaded.el('#load-save').emit('click');
 assert.equal(loaded.el('#game-view').hidden,true);
 assert.deepEqual(loaded.saved(),ended);
 run.el('#new-journey').emit('click');
 assert.equal(run.el('#setup-view').hidden,false);
 assert.equal(run.store.has(saveKey),false);
});

test('an older saved arrival shows the default departure month and final route label',()=>{
 const run=restored({startMonth:undefined,miles:2170});
 assert.match(run.el('#trip-kicker').textContent,/DEPARTED MAY 1848/);
 assert.equal(run.el('#next-stop-label').textContent,"THE JOURNEY'S END");
 assert.match(run.el('#location-title').textContent,/Oregon City/);
});

test('pace and rations update selection, and a save toast clears without changing the journey',()=>{
 const run=restored();
 assert.equal(run.controls['[data-pace]'][1].classes.has('selected'),true);
 assert.equal(run.controls['[data-ration]'][1].classes.has('selected'),true);
 run.click('pace','easy');
 run.click('ration','meager');
 assert.equal(run.controls['[data-pace]'][0].classes.has('selected'),true);
 assert.equal(run.controls['[data-pace]'][1].classes.has('selected'),false);
 assert.equal(run.controls['[data-ration]'][0].classes.has('selected'),true);
 const chosen=run.saved();
 run.click('ration','unknown');
 run.click('choice','cancel');
 assert.deepEqual(run.saved(),chosen);
 run.el('#save-trip').emit('click');
 assert.equal(run.el('#toast').classes.has('visible'),true);
 run.flushToast();
 assert.equal(run.el('#toast').classes.has('visible'),false);
 assert.deepEqual(run.saved(),chosen);
});

test('hard travel after the last traveler starves persists a loss even on an injury roll',()=>{
 const start=restored().saved();
 const run=restored({
  miles:75,crossings:['kansas'],food:0,pace:'hard',
  party:start.party.map(member=>({...member,health:1}))
 },0.10);
 run.click('action','travel');
 const ended=run.saved();
 assert.equal(ended.outcome,'loss');
 assert.ok(ended.party.every(member=>!member.alive));
 assert.equal(run.el('#end-view').hidden,false);
 assert.match(run.el('#end-message').textContent,/No one in the party is able to continue/);
 const reopened=open(run.store);
 assert.equal(reopened.el('#load-save').hidden,true);
 assert.deepEqual(reopened.saved(),ended);
});
