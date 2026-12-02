const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function open(store=new Map(), roll=0.5) {
 const nodes=new Map();
 class E {
  events={};style={};hidden=true;classList={add(){},remove(){},toggle(){}};
  addEventListener(k,fn){(this.events[k]??=[]).push(fn)}
  emit(k,e={}){for(const fn of this.events[k]??[])fn({preventDefault(){},...e})}
 }
 const el=id=>{if(!nodes.has(id))nodes.set(id,new E());return nodes.get(id)};
 const doc=Object.assign(new E(),{querySelector:el,querySelectorAll:()=>[]});
 const rand=Object.create(Math);rand.random=()=>roll;
 class Fields {get(k){return {leader:'Mara West',role:'carpenter',partySize:'4',month:'4'}[k]??null}}
 const ctx=vm.createContext({document:doc,window:{setTimeout(){},clearTimeout(){}},Math:rand,FormData:Fields,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}});
 vm.runInContext(fs.readFileSync('game.js','utf8'),ctx);
 return {el,store,click:(key,value)=>doc.emit('click',{target:{closest:s=>s==='[data-'+key+']'?{dataset:{[key]:value}}:null}}),saved:()=>JSON.parse(store.get('westward-trail-save-v1'))};
}
test('departure stops at the first river, ferry charges its exact cost, and reload resumes progress',()=>{
 const x=open(); assert.equal(x.el('#load-save').hidden,true);
 x.el('#start-form').emit('submit');assert.equal(x.el('#game-view').hidden,false);
 const start=x.saved();assert.equal(start.role,'carpenter');assert.equal(start.cash,700);assert.equal(start.party.length,4);
 x.click('action','travel');
 const stopped=x.saved();assert.equal(stopped.miles,60);assert.equal(stopped.elapsedDays,5);assert.ok(stopped.food<start.food);assert.deepEqual(stopped.pending,{kind:'river',riverId:'kansas'});
 assert.match(x.el('#event-panel').innerHTML,/Cross the Kansas River/);
 x.click('action','travel');assert.deepEqual(x.saved(),stopped);
 x.click('choice','ferry');const crossed=x.saved();assert.equal(crossed.cash,676);assert.equal(crossed.elapsedDays,6);assert.equal(crossed.pending,null);assert.deepEqual(crossed.crossings,['kansas']);
 const y=open(x.store);assert.equal(y.el('#load-save').hidden,false);y.el('#load-save').emit('click');
 assert.match(y.el('#mile-stat').innerHTML,/60/); y.click('action','travel');assert.ok(y.saved().miles>60);
});
test('provisions and rest spend resources; big and small hunts honor ammunition and chance',()=>{
 const x=open();x.el('#start-form').emit('submit');
 const start=x.saved();
 x.el('#trade-open').emit('click');assert.match(x.el('#trade-items').innerHTML,/Buy for \$20/);
 x.click('buy','bogus');assert.deepEqual(x.saved(),start);
 x.click('buy','food');const bought=x.saved();assert.equal(bought.food,start.food+100);assert.equal(bought.cash,start.cash-20);
 x.el('#trade-close').emit('click');x.click('pace','hard');x.click('ration','meager');
 const options=x.saved();assert.equal(options.pace,'hard');assert.equal(options.ration,'meager');
 x.click('action','rest');const rested=x.saved();assert.equal(rested.elapsedDays,3);assert.ok(rested.food<bought.food);
 x.click('action','hunt');x.click('choice','large');
 const hunted=x.saved();assert.equal(hunted.ammo,rested.ammo-8);assert.equal(hunted.elapsedDays,4);assert.ok(hunted.food>rested.food);
 const stock=new Map(x.store), name='westward-trail-save-v1';
 stock.set(name,JSON.stringify({...hunted,ammo:3,cash:0}));
 const y=open(stock,.95);y.el('#load-save').emit('click');
 y.click('buy','food');assert.equal(y.saved().cash,0);
 y.click('action','hunt');y.click('choice','large');assert.equal(y.saved().ammo,3);
 y.click('choice','small');assert.equal(y.saved().ammo,0);assert.ok(y.saved().food<hunted.food);assert.equal(y.saved().elapsedDays,5);
});
test('river risk, repairs, illness and weather alter resources before an eventual arrival or wagon loss',()=>{
 const initial=open();initial.el('#start-form').emit('submit');const start=initial.saved();
 const scenario=(pending,patch={},roll=.1)=>{
  const x=open(new Map([['westward-trail-save-v1',JSON.stringify({...start,...patch,pending})]]),roll);
  x.el('#load-save').emit('click');return x;
 };
 const crossing={kind:'river',riverId:'kansas'};
 const poor=scenario(crossing,{cash:0});poor.click('choice','ferry');assert.deepEqual(poor.saved().pending,crossing);
 poor.click('choice','ford');assert.equal(poor.saved().cash,0);assert.deepEqual(poor.saved().crossings,['kansas']);assert.ok(poor.saved().wagon<start.wagon);
 const caulk=scenario(crossing);caulk.click('choice','caulk');assert.equal(caulk.saved().elapsedDays,2);assert.deepEqual(caulk.saved().crossings,['kansas']);
 const repaired=scenario({kind:'breakdown'},{wagon:55,parts:1});repaired.click('choice','repair');
 assert.equal(repaired.saved().parts,0);assert.ok(repaired.saved().wagon>55);
 const treatment=scenario({kind:'illness',member:start.party[0].name},{medicine:1,party:start.party.map(p=>({...p,health:45}))});
 treatment.click('choice','treat');assert.equal(treatment.saved().medicine,0);assert.ok(treatment.saved().party[0].health>45);
 const patience=scenario({kind:'storm'},{wagon:55});patience.click('choice','wait');assert.equal(patience.saved().elapsedDays,2);assert.ok(patience.saved().wagon>40);
 const terminal=scenario({kind:'storm'},{wagon:17});terminal.click('choice','press');assert.equal(terminal.saved().outcome,'loss');assert.equal(terminal.el('#end-view').hidden,false);assert.match(terminal.el('#end-message').textContent,/wagon can no longer/);
 const finish=scenario(null,{miles:2169,food:500});finish.click('action','travel');assert.equal(finish.saved().outcome,'arrival');assert.equal(finish.saved().miles,2170);assert.match(finish.el('#end-message').textContent,/Oregon City/);
});
test('trail encounters produce actionable decisions with distinct costs and consequences',()=>{
 const initial=open();initial.el('#start-form').emit('submit');const start=initial.saved();
 function travel(roll,patch={}){
  const x=open(new Map([['westward-trail-save-v1',JSON.stringify({...start,miles:70,crossings:['kansas'],...patch})]]),roll);
  x.el('#load-save').emit('click');x.click('action','travel');return x;
 }
 const broken=travel(.10,{parts:0});
 assert.equal(broken.saved().pending.kind,'breakdown');assert.match(broken.el('#event-panel').innerHTML,/No spare parts available/);
 const wagon=broken.saved().wagon;broken.click('choice','limp');assert.equal(broken.saved().wagon,wagon-27);
 const sick=travel(.2,{medicine:0});assert.equal(sick.saved().pending.kind,'illness');assert.match(sick.el('#event-panel').innerHTML,/No medicine left/);
 let days=sick.saved().elapsedDays;sick.click('choice','rest');assert.equal(sick.saved().elapsedDays,days+2);
 const storm=travel(.3);assert.equal(storm.saved().pending.kind,'storm');
 const wind=storm.saved().wagon;storm.click('choice','press');assert.equal(storm.saved().wagon,wind-17);
 const kindness=travel(.45);assert.equal(kindness.saved().pending.kind,'good-fortune');assert.match(kindness.el('#event-panel').innerHTML,/good turn returned/);
 const provisions=kindness.saved().food;kindness.click('choice','thanks');assert.equal(kindness.saved().food,provisions);
 const rough=travel(.55,{parts:1});assert.equal(rough.saved().pending.kind,'rough-road');
 days=rough.saved().elapsedDays;rough.click('choice','patch');assert.equal(rough.saved().parts,0);assert.equal(rough.saved().elapsedDays,days+1);
 const spare=travel(.55,{parts:0});assert.match(spare.el('#event-panel').innerHTML,/No spare parts available/);
 days=spare.saved().elapsedDays;spare.click('choice','continue');assert.equal(spare.saved().elapsedDays,days);
});
