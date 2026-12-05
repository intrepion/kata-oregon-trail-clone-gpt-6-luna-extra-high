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
