import test from 'node:test';
import assert from 'node:assert/strict';
import {add,sub,mul,norm,cross,energy,coast,track,firstGuard} from './flight.mjs';
import {windows,system,opposed,intercept,solution,naive,start,timing,impulse,initial,advance,sample,metrics,puncture} from './fixtures.mjs';
const {mu,finish}=system;
const close=(x,y,e)=>assert.ok(Math.abs(x-y)<=e, x+' vs '+y+' tolerance '+e);
const eqState=(a,b,r=1e-4,v=1e-6)=>{close(norm(sub(a.r,b.r)),0,r);close(norm(sub(a.v,b.v)),0,v)};
const full=(events=solution,n=2,hz=60)=>advance(initial(n),finish,events,hz);
const copy=x=>JSON.parse(JSON.stringify(x));

test('inclined circular orbit matches direct trigonometry',()=>{
  const R=125000,V=Math.sqrt(mu/R),s={r:[R,0,0],v:[0,V*.6,V*.8]};
  for(const dt of [1,700,3600,86400]) {
    const a=dt*V/R,c=Math.cos(a),b=Math.sin(a);
    eqState(coast(s,dt,mu),{r:[R*c,R*b*.6,R*b*.8],v:[-V*b,V*c*.6,V*c*.8]});
  }
});
test('eccentric, near-parabolic and escape orbits preserve energy and angular momentum',()=>{
  for(const factor of [.92,1.05,Math.SQRT2-1e-9,Math.SQRT2,Math.SQRT2+1e-9,1.9]){
    const V=factor*Math.sqrt(mu/200000),s={r:[2e5,0,0],v:[0,V*.6,V*.8]};
    const f=coast(s,3600,mu);
    close(energy(s,mu),energy(f,mu),1e-6);
    close(norm(sub(cross(s.r,s.v),cross(f.r,f.v))),0,.001);
    eqState(coast(f,-3600,mu),s);
  }
});
test('accelerated forecasting cannot change the original state',()=>{
  const world=initial(),prior=copy(world),branch=advance(world,finish,solution);
  assert.deepEqual(world,prior); assert.equal(branch.log.length,2);
  assert.equal(world.log.length,0);
});
test('the old launch phase fails under compressed travel',()=>{
  close(timing(1).missWithOldLeadM,0,1e-6);
  close(timing(10).missWithOldLeadM,335052.57,.01);
  close(timing(10).correctLeadDeg,166.499,.001);
});
test('two drums vs three preserve the original idealized margins',()=>{
  close(impulse(2).marginAt261MS,13.0617,.001);close(impulse(3).marginAt261MS,-9.9001,.001);
  close(impulse(3).extraFuelFromCargoKg,5.479,.001);
});
test('ideal impulses naively translated into finite inertial burns miss',()=>{
  const r=metrics(full(naive));close(r.depotRangeM,3660.80,.1);close(r.relativeSpeedMS,8.834,.001);
});
test('targeted flight leaves a 50 m stand-off, no automatic dock',()=>{
  const m=metrics(full());assert.ok(m.standOffErrorM<.01);assert.ok(m.relativeSpeedMS<.0001);
  close(m.propellantKg,6.75253,.00001);
});
test('the same commands with a third drum miss by 32 km',()=>{
  close(metrics(full(solution,3)).depotRangeM,32183.46,.05);
});
test('substep convergence on smooth powered flight',()=>{
  const s=full(solution,2,240).s;
  for(const hz of [30,60,120])eqState(s,full(solution,2,hz).s);
});
test('an unobserved coast, 600 reads and a serialized restart have identical outcomes',()=>{
  const w=advance(initial(),20e6,solution);
  const anchor=copy(w);
  for(let i=1;i<=600;i++)sample(w,(20+i)*1e6);
  assert.deepEqual(w,anchor);
  const live=advance(w,finish,solution),restarted=advance(copy(w),finish,solution);
  assert.deepEqual(live,full());assert.deepEqual(live,restarted);
});
test('a 12 kg leak rejects the guarded burn on the same trajectory, online or offline',()=>{
  const list=[...solution,puncture];
  const w=advance(initial(),120e6,list);
  const replay=advance(copy(w),finish,list);
  assert.deepEqual(replay,full(list));
  assert.equal(replay.log.at(-1).result,'rejected: propellant');
  close(metrics(replay).relativeSpeedMS,80.71058,.001);
  close(metrics(replay).propellantKg,37.39489,.00001);
});
test('same-time damage precedes ignition even with reversed input order',()=>{
  const list=[...solution,{...puncture,at:solution[1].at}];
  const w=full(list);assert.deepEqual(w,full([...list].reverse()));
  assert.equal(w.log.at(-1).result,'rejected: propellant');
});
test('duplicate event delivery is idempotent and late changes fail',()=>{
  assert.deepEqual(full(),full([...solution,...solution]));
  assert.throws(()=>advance(full(),finish,[puncture]),/late/);
  assert.throws(()=>advance(full(),10,[]),/time/);
});
test('300 seeded rate changes conserve the state at equal accumulated arc time',()=>{
  let seed=48,s=start(),t=0;
  for(let i=0;i<300;i++){
    seed=seed*16807%2147483647;
    const k=1+seed%100,dt=(seed%200)*.005;
    t+=k*dt;s=track(s,mu,k).at(dt);
  }
  eqState(s,coast(start(),t,mu));
});
test('both endpoints outside, yet a 100x encounter triggers inside the sweep',()=>{
  const e=intercept();assert.ok(e.startM>e.guardM&&e.endIfUncheckedM>e.guardM);
  assert.ok(e.safetyDropS<=e.theoreticalDropS);close(e.safetyDropS,e.theoreticalDropS,1e-6);
  close(e.exitSpeedMS,12000,1e-7);close(e.energyChange,0,1e-5);
  assert.ok(e.afterDropAt1sM<e.guardM&&e.afterDropAt1sM>500000);
});
test('a track predicted before drop cannot trigger a stale second encounter',()=>{
  const {A,M,R}=opposed(),t=intercept().safetyDropS;
  const fixed={at:()=>({r:[R,0,0]}),accelBound:0};
  assert.ok(firstGuard(A,fixed,1,1e4));
  const changed=track(A.at(t),M,1);
  assert.equal(firstGuard(changed,fixed,1-t,1e4),null);
});
test('line tangency, near miss and overload fallback',()=>{
  const line=(x,y,v)=>({at:t=>({r:[x+t*v,y,0]}),accelBound:0});
  const origin=line(0,0,0);
  assert.ok(firstGuard(line(-100,2,200),origin,1,2));
  assert.equal(firstGuard(line(-100,2.1,200),origin,1,2),null);
  assert.equal(firstGuard(line(-100,0,200),origin,1,2,{budget:1}).kind,'budget');
});
test('256 seeded oblique fly-throughs match analytic straight-line crossings',()=>{
  let seed=33;
  const random=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  const origin={at:()=>({r:[0,0,0]}),accelBound:0};
  for(let i=0;i<256;i++){
    const yaw=random()*Math.PI*2,c=Math.cos(yaw),s=Math.sin(yaw);
    const b=10+random()*88,v=5000+random()*2e6,pass=.1+random()*.8;
    const P={at:t=>({r:add(mul([c,s,0],(t-pass)*v),mul([-s,c,0],b))}),accelBound:0};
    const exact=pass-Math.sqrt(100**2-b*b)/v;
    const hit=firstGuard(P,origin,1,100);
    assert.ok(hit&&hit.time<=exact+1e-12);
    close(hit.time,exact,2e-6);
  }
});
test('six phased receivers cut the regular window interval by six',()=>{
  close(windows(1).maxWaitS,1849.831,.001);
  close(windows(6).maxWaitS*6,windows(1).maxWaitS,.0001);
  assert.ok(windows().fixedPlanMissAfter100msM>65);
});
