// Sanity checks for design artifacts only. The receiving engine must run the
// actual module builds, timers, persistence and fault-injection suites.
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const {requires,profiles}=JSON.parse(read('architecture/compositions.json'));
const times=JSON.parse(read('architecture/time-cases.json'));
function closure(graph,roots){
 const result=new Set();
 const visit=(id,path=[])=>{
   assert.ok(Object.hasOwn(graph,id),'missing '+id);
   assert.ok(!path.includes(id),'cycle '+[...path,id].join(' -> '));
   if(result.has(id))return;
   for(const dep of graph[id])visit(dep,[...path,id]);
   result.add(id);
 };
 for(const root of roots)visit(root);
 return result;
}
test('all declared profiles respect exclusions and cover every module',()=>{
 const seen=new Set();
 assert.deepEqual(requires.runtime,[]);
 for(const profile of profiles){
  const set=closure(requires,profile.choose);
  for(const id of profile.exclude){assert.ok(Object.hasOwn(requires,id));assert.ok(!set.has(id),profile.id+' unexpectedly imports '+id)}
  for(const id of set)seen.add(id);
 }
 assert.equal(seen.size,Object.keys(requires).length);
 assert.equal(closure(requires,profiles.find(p=>p.id==='integrated').choose).size,seen.size);
});
test('review helper detects inverted dependency and missing plugin',()=>{
 assert.throws(()=>closure({...requires,runtime:['scene']},['runtime']),/cycle/);
 assert.throws(()=>closure(requires,['unregistered']),/missing/);
});
test('time examples keep 64-bit precision and integer cadence',()=>{
 const epoch=BigInt(times.epoch_us);
 assert.ok(epoch>BigInt(Number.MAX_SAFE_INTEGER));
 for(const [i,dt] of Object.entries(times.boundary_offsets_us)){
  assert.equal(epoch+BigInt(i)*1000000n/BigInt(times.cadence_hz),epoch+BigInt(dt));
 }
});
test('control example budgets agree with exact interval arithmetic',()=>{
 const t0=Number(times.start_offset_us),t1=Number(times.end_offset_us),rate=times.units_per_us;
 for(const c of times.cases){
  const started=c.events.find(e=>e[1]==='start');
  const cutoff=c.events.find(e=>e[1]==='finish'||e[1]==='interrupt');
  const spent=started?(Number(cutoff[0])-Number(started[0]))*rate:0;
  assert.equal(times.initial_units,c.remaining_units+c.loss_units+spent);
  const available=times.initial_units-(c.loss_offset_us!==null&&Number(c.loss_offset_us)<=t0?c.loss_units:0);
  assert.equal(Boolean(started),available>=rate*(t1-t0));
  if(c.loss_offset_us===String(t0))assert.equal(c.events[0][1],'loss');
  if(c.loss_offset_us===String(t1))assert.equal(c.events[0][1],'start'),assert.equal(c.events.at(-1)[1],'loss');
 }
});
test('26 sequenced packages, acyclic, release includes all, same text as spec',()=>{
 const list=JSON.parse(read('work/packages.json'));
 const graph=Object.fromEntries(list.map(p=>[p.id,p.depends]));
 assert.equal(closure(graph,['G26']).size,26);assert.equal(list.length,26);
 const spec=read('Gravity-Engine-Spec-v1.0.md');
 for(const p of list){
   assert.ok(spec.includes('| '+p.id+' | '+p.gate+' | '+p.owner+' | '+(p.depends.join(', ')||'—')+' | **'+p.title+'.** '+p.evidence+' |'),p.id);
 }
});
