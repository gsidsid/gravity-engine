import {readFileSync} from 'node:fs';
const get=name=>JSON.parse(readFileSync(new URL('../contracts/'+name+'.json',import.meta.url),'utf8'));
export const sc=get('nacre-kite'), envelope=get('arm-plan');
export function cases(){
 const all=[];
 const add=(id,mutate=()=>{})=>{
  const c=structuredClone({id,scenario:sc,envelope,loss:null,save_us:null});
  mutate(c,c.envelope.arm_plan,c.envelope.arm_plan.burns);all.push(c);
 };
 const t0=BigInt(sc.release_us);
 add('nominal');
 add('three-drums',x=>x.scenario.drum_count=3);
 add('lost-12kg',x=>x.loss=sc.puncture);
 add('coast-restart-and-hit',x=>{x.save_us=String(t0+120000000n);x.loss=sc.puncture});
 add('first-burn-restart',x=>x.save_us=String(t0+3917103n));
 add('second-burn-restart',(x,p,b)=>x.save_us=String(BigInt(b[1].start_us)+2030031n));
 add('hit-at-ignition',(x,p,b)=>x.loss={...sc.puncture,at_us:b[1].start_us});
 add('hit-during-capture',(x,p,b)=>x.loss={...sc.puncture,at_us:String(BigInt(b[1].start_us)+1000000n)});
 add('hit-during-capture-restart',(x,p,b)=>{const t=BigInt(b[1].start_us);x.loss={...sc.puncture,at_us:String(t+1000000n)};x.save_us=String(t+1100000n)});
 add('hold-7kg',(x,p,b)=>b[1].reserve_mg='7000000');
 add('wrong-epoch',(x,p)=>p.owner_epoch='6');
 add('expired',(x,p)=>p.expires_us=x.scenario.admission_us);
 add('too-late',(x,p,b)=>b[0].start_us=String(t0-750001n));
 add('overlap',(x,p,b)=>b[1].start_us=String(t0+9960000n));
 add('zero-axis',(x,p,b)=>b[0].thrust_axis={x:0,y:0,z:0});
 add('imprecise-clock',(x,p,b)=>b[0].start_us=Number(b[0].start_us));
 return all;
}
