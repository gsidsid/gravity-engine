import test from 'node:test';
import assert from 'node:assert/strict';
import {cases,envelope,sc} from './cases.mjs';
import {admit,runCase} from './adapter.mjs';
import {metrics,initial,advance,puncture,solution,system} from '../reference/fixtures.mjs';
const run=id=>runCase(cases().find(c=>c.id===id));
const dist=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
function same(a,b){
 assert.deepEqual(a.events,b.events);assert.equal(a.propellant_mg,b.propellant_mg);
 assert.ok(dist(a.r_m,b.r_m)<.00001); assert.ok(dist(a.v_m_s,b.v_m_s)<1e-7);
}
test('the first timestamp cannot safely pass through a JavaScript number',()=>{
 assert.equal(BigInt(sc.admission_us),2n**53n+1n);
 assert.equal(run('imprecise-clock').status,'MALFORMED');
 assert.equal(BigInt(run('nominal').events[0][2]),BigInt(sc.release_us));
});
test('admission is atomic and the time deadline is exclusive',()=>{
 const receipts=new Map();
 const late=cases().find(c=>c.id==='overlap');
 assert.throws(()=>admit(receipts,late.envelope,sc),/OVERLAP/);
 assert.equal(receipts.size,1);
 assert.throws(()=>admit(receipts,late.envelope,sc,sc.stop_us),/OVERLAP/);
 assert.throws(()=>admit(receipts,envelope,sc),/ID_CONFLICT/);
 assert.equal(run('expired').status,'EXPIRED');
 const copy=structuredClone(envelope);
 copy.arm_plan.command_id='arm-42';
 const exact={...sc,admission_us:String(BigInt(sc.release_us)-250000n)};
 assert.equal(admit(receipts,copy,exact).disposition,'SCHEDULED');
 same(runCase({scenario:exact,envelope:copy}),run('nominal'));
 assert.equal(run('too-late').status,'TOO_LATE');
});
test('an authorized duplicate succeeds after expiry and a changed request conflicts',()=>{
 const receipts=new Map(),copy=structuredClone(envelope);
 const reply=admit(receipts,envelope,sc);
 copy.arm_plan=Object.fromEntries(Object.entries(copy.arm_plan).reverse());
 assert.deepEqual(admit(receipts,copy,sc,sc.stop_us),reply);
 copy.arm_plan.burns[0].reserve_mg='1';
 assert.throws(()=>admit(receipts,copy,sc),/ID_CONFLICT/);assert.equal(receipts.size,1);
});
test('successful and damaged flights agree with separate legacy scheduling fixture',()=>{
 for(const [id,events] of [['nominal',solution],['lost-12kg',[...solution,puncture]]]){
  const a=run(id),b=metrics(advance(initial(),system.finish,events));
  assert.ok(dist(a.r_m,b.positionM)<1e-6);assert.ok(dist(a.v_m_s,b.velocityMS)<1e-8);
  assert.equal(BigInt(a.propellant_mg),BigInt(Math.round(b.propellantKg*1e6)));
 }
});
test('serialized remaining burn resumes once at either ignition or coast',()=>{
 same(run('nominal'),run('first-burn-restart'));same(run('nominal'),run('second-burn-restart'));
 same(run('lost-12kg'),run('coast-restart-and-hit'));
});
test('fuel lost at ignition precedes reserve validation',()=>{
 const a=run('hit-at-ignition');
 assert.deepEqual(a.events.slice(-2).map(e=>e[1]),['LOSS','SKIPPED_FUEL']);
 assert.equal(a.events.at(-2)[2],a.events.at(-1)[2]);
 assert.equal(a.propellant_mg,'37394890');
 assert.equal(run('hold-7kg').propellant_mg,'49394890');
});
test('loss during capture stops at actual depletion with or without a restart',()=>{
 const a=run('hit-during-capture');
 assert.equal(a.events.at(-1)[1],'INTERRUPTED');
 assert.equal(a.events.at(-1)[2],String(BigInt(sc.stop_us)-524747n));
 assert.equal(a.propellant_mg,'0');
 same(a,run('hit-during-capture-restart'));
});
test('a scratch forecast never mutates the input or other branches',()=>{
 const a=cases().find(x=>x.id==='first-burn-restart'),before=structuredClone(a);
 runCase(a);assert.deepEqual(a,before);
});
test('normalize an accepted axis near tolerance before integration',()=>{
 const c=cases()[0],u=c.envelope.arm_plan.burns[0].thrust_axis;
 u.x*=1+5e-10;u.y*=1+5e-10;
 same(runCase(c),run('nominal'));
 u.x*=1+5e-8;u.y*=1+5e-8;
 assert.equal(runCase(c).status,'BAD_AXIS');
});
test('malformed plans and out-of-fixture control intervals fail before integration',()=>{
 for(const bad of [[],null,[null],{},undefined]){
  const c=cases()[0];c.envelope.arm_plan.burns=bad;
  assert.equal(runCase(c).status,'MALFORMED');
 }
 const c=cases()[0];
 c.envelope.arm_plan.burns[0].start_us=String(BigInt(sc.release_us)-1n);
 assert.equal(runCase(c).status,'FIXTURE_WINDOW');
});
