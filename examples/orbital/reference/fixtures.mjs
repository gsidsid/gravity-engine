import {coast,burn,track,firstGuard,sub,norm,energy} from './flight.mjs';
const mu=1e11, ri=125000, ro=192000, a=(ri+ro)/2;
const T=Math.PI*Math.sqrt(a**3/mu), n=Math.sqrt(mu/ro**3), ve=2400, force=24000;
const v0=Math.sqrt(mu*(2/ri-1/a))-180, vd=Math.sqrt(mu/ro);
const finish=Math.round(T*1e6);
const toDir=angle=>[Math.cos(angle),Math.sin(angle),0];
export const system={mu,ri,ro,T,n,v0,vd,ve,force,finish};
export const start=(drums=2)=>({r:[ri,0,0],v:[0,v0,0],mass:1150+drums*120});
export function timing(k=1) {
  if(k<1)throw Error('rate below 1');
  const live=T/k,lead=Math.PI-n*T,newLead=Math.PI-n*live;
  const phaseError=newLead-lead;
  return {rate:k,serverSeconds:live,correctLeadDeg:newLead*180/Math.PI,
    missWithOldLeadM:2*ro*Math.abs(Math.sin(phaseError/2))};
}
export function impulse(drums) {
  const wet=start(drums).mass,capacity=ve*Math.log(wet/(wet-150));
  const need=180+vd-Math.sqrt(mu*(2/ro-1/a));
  return {drums,capacityMS:capacity,marginAt261MS:capacity-261,
          extraFuelFromCargoKg:Math.max(0,wet*(1-Math.exp(-need/ve))-150)};
}
// Precomputed with the independent SciPy fixture. These are control inputs,
// not authority over the resulting state. Times are integer microseconds.
export const solution=[
  {id:'injection',at:0,us:10060511,angle:1.54026900011553},
  {id:'capture',at:finish-4264236,us:4264236,angle:-1.5562864657656112}
];
export const naive=[
  {id:'injection',at:0,us:Math.round(139e6*(1-Math.exp(-180/ve))),angle:Math.PI/2},
  {id:'capture',us:Math.round(139e6*(Math.exp(-180/ve)-Math.exp(-261/ve))),angle:-Math.PI/2}
];
naive[1].at=finish-naive[1].us;

// Canonical anchors only change at physical events. Sampling cannot rewrite
// them. Flight supports restart while coasting and punctures outside burns.
export function initial(drums=2) {
  return {s:start(drums),dry:1000+drums*120,at:0,through:-1,seen:[],log:[],rev:0};
}
export function sample(world,t) {
  if(t<world.at)throw Error('sample predates anchor');
  return coast(world.s,(t-world.at)/1e6,mu);
}
export function advance(prev,through,events,hz=60) {
  if(!Number.isSafeInteger(through)||through<prev.through)throw Error('invalid time');
  const w=structuredClone(prev);
  const cmp=(a,b)=>a.at-b.at||Number(!a.leak)-Number(!b.leak)||(a.id<b.id?-1:a.id>b.id?1:0);
  for(const e of [...events].sort(cmp)) {
    if(w.seen.includes(e.id)||e.at>through)continue;
    if(!Number.isSafeInteger(e.at)||e.at<=prev.through||e.at<w.at)throw Error('late or overlapping event');
    if(!e.leak&&(!Number.isSafeInteger(e.us)||e.us<=0||e.at+e.us>through))
      throw Error('fixture must checkpoint outside burns');
    const s=sample(w,e.at);
    w.seen.push(e.id);
    const fuel=s.mass-w.dry;
    let result;
    if(e.leak) {
      if(!(e.leak>0))throw Error('invalid leak');
      w.s={...s,mass:s.mass-Math.min(fuel,e.leak)};w.at=e.at;w.rev++;result='puncture';
    } else if(fuel+1e-10<force*e.us/1e6/ve) {
      result='rejected: propellant';
    } else {
      w.s=burn(s,e.us/1e6,mu,{force,ve,dir:toDir(e.angle)},hz);
      w.at=e.at+e.us;w.rev++;result='burned';
    }
    w.log.push({id:e.id,at:e.at,rev:w.rev,result});
  }
  w.through=through;
  return w;
}
export function metrics(w) {
  const s=sample(w,finish);
  return {positionM:s.r,velocityMS:s.v,standOffErrorM:norm(sub(s.r,[-ro+50,0,0])),
    depotRangeM:norm(sub(s.r,[-ro,0,0])),relativeSpeedMS:norm(sub(s.v,[0,-vd,0])),
    propellantKg:s.mass-w.dry,events:w.log};
}
export const puncture={id:'intercept',at:300000000,leak:12};
export function opposed() {
  const R=2e7,V=12000,M=V*V*R,k=100,theta=.5*k*V/R;
  const make=i=>({r:[R*Math.cos(theta),-i*R*Math.sin(theta),0],
                     v:[V*Math.sin(theta),i*V*Math.cos(theta),0]});
  const A=track(make(1),M,k),B=track(make(-1),M,k);
  return {R,V,M,k,theta,A,B};
}
export function intercept() {
  const {R,V,M,k,theta,A,B}=opposed(),D=600000;
  const hit=firstGuard(A,B,1,D);
  if(!hit)throw Error('guard bypassed');
  const t=hit.time,sa=A.at(t),sb=B.at(t);
  const exitA=coast(sa,1-t,M),exitB=coast(sb,1-t,M);
  const analytic=(theta-Math.asin(D/(2*R)))*R/(k*V);
  const atWeapons=(Math.asin(D/(2*R))-Math.asin(1e5/(2*R)))*R/V;
  return {guardM:D,startM:norm(sub(A.at(0).r,B.at(0).r)),endIfUncheckedM:norm(sub(A.at(1).r,B.at(1).r)),
    theoreticalDropS:analytic,safetyDropS:t,dropReason:hit.kind,nodes:hit.nodes,
    afterDropAt1sM:norm(sub(exitA.r,exitB.r)),secondsTo100kmAfterExactDrop:atWeapons,
    exitSpeedMS:norm(sa.v),energyChange:energy(sa,M)-energy(A.at(0),M)};
}

// The queue for the *same* ideal two-impulse transfer. A ship waiting in a
// circular parking orbit is a different initial condition from booster release.
export function windows(count=1) {
  if(!Number.isSafeInteger(count)||count<1)throw Error('positive integer needed');
  const wi=Math.sqrt(mu/ri**3),period=2*Math.PI/(wi-n);
  return {receivers:count,parkingPeriodS:2*Math.PI/wi,depotPeriodS:2*Math.PI/n,
    maxWaitS:period/count,medianWaitUniformPhaseS:period/(2*count),
    fixedPlanMissAfter100msM:2*ro*Math.sin(.05*(wi-n))};
}
