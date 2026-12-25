// Narrow executable fixture for the plan contract. No authentication, DB or sockets.
// Inputs are already decoded. The flight lab models only fixed inertial main burns.
import {coast,burn} from '../reference/flight.mjs';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const reject=code=>{throw new Error(code)};
const req=(ok,code='MALFORMED')=>{if(!ok)reject(code)};
function integer(v,max=(1n<<63n)-1n){
  req(typeof v==='string'&&/^(0|[1-9][0-9]{0,19})$/.test(v));
  const x=BigInt(v);req(x<=max);return x;
}
const unsigned=v=>integer(v,(1n<<64n)-1n);
function canonical(x){
  if(Array.isArray(x))return x.map(canonical);
  if(x!==null&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]));
  return x;
}
export function admit(receipts,env,s,now=s.admission_us){
 req(env&&typeof env==='object');
 const p=env.arm_plan,t=integer(now);
 req(env.protocol_major===1&&env.protocol_minor===0&&env.universe_id==='lab'&&env.system_id==='nacre','WRONG_CONTEXT');
 req(p&&typeof p.command_id==='string'&&p.command_id.length>0);
 // This map belongs to just one authorized fixture actor and universe.
 const sig=JSON.stringify(canonical(env));
 const prior=receipts.get(p.command_id);
 if(prior){req(sig===prior.sig,'ID_CONFLICT');if(prior.reason)reject(prior.reason);return prior.result}
 try{
 req(p.ship_id==='kestrel-04'&&p.lease_id==='helm-5','NO_LEASE');
 req(unsigned(p.owner_epoch)===7n,'STALE_OWNER');
 req(unsigned(p.config_rev)===3n,'STALE_CONFIG');
 req(t<integer(p.expires_us),'EXPIRED');
 const lead=2n*integer(s.rtt_us)+50000n;
 let end=t+(lead>250000n?lead:250000n);
 const seen=new Set();
 req(Array.isArray(p.burns)&&p.burns.length>0&&p.burns.length<=64);
 for(const [i,b] of p.burns.entries()){
   req(b&&typeof b.burn_id==='string'&&b.burn_id.length>0&&!seen.has(b.burn_id));seen.add(b.burn_id);
   const at=integer(b.start_us),d=integer(b.duration_us);
   req(d>0n&&d<=3600000000n&&at+d<(1n<<63n));
   req(at>=end,i===0?'TOO_LATE':'OVERLAP');
   req(at>=integer(s.release_us)&&at+d<=integer(s.stop_us),'FIXTURE_WINDOW');
   req(b.engine_group_id==='main'&&b.frame_id===s.frame_id,'BAD_FRAME_OR_GROUP');
   const u=b.thrust_axis;
   req(u&&[u.x,u.y,u.z].every(Number.isFinite)&&Math.abs(Math.hypot(u.x,u.y,u.z)-1)<=1e-9,'BAD_AXIS');
   req(b.throttle_ppm===1000000,'FIXTURE_FULL_THROTTLE_ONLY');
   unsigned(b.reserve_mg);end=at+d;
 }
 const result={disposition:'SCHEDULED',effective_us:p.burns[0].start_us};
 receipts.set(p.command_id,{sig,result});return result;
 }catch(e){
   if(e.message!=='MALFORMED')receipts.set(p.command_id,{sig,reason:e.message});
   throw e;
 }
}
// The coast sampling and mid-burn checkpoint are deliberately independent of
// rendering. Each split includes the remaining control and future event cursor.
export function runCase({scenario:s,envelope:env,loss=null,save_us=null}){
 let r;
 try{r=admit(new Map(),env,s)}catch(e){return {status:e.message}}
 const start=integer(s.release_us),stop=integer(s.stop_us);
 const dry=s.hull_kg+s.drum_count*s.drum_mass_kg;
 let w={us:s.release_us,r:[...s.r_m],v:[...s.v_m_s],fuel:s.propellant_mg,active:null,events:[],cursor:0,pending:[]};
 function queue(t,priority,type,b=null){w.pending.push({t:String(t),priority,type,b})}
 for(const b of env.arm_plan.burns) {
  queue(integer(b.start_us),2,'on',b);
  queue(integer(b.start_us)+integer(b.duration_us),0,'off',b);
 }
 if(loss)queue(integer(loss.at_us),1,'loss',loss);
 if(save_us!==null)queue(integer(save_us),3,'save');
 queue(stop,4,'end');
 w.pending.sort((a,b)=>Number(integer(a.t)-integer(b.t))||a.priority-b.priority);
 // This one fixture burns exactly ten milligrams per microsecond.
 req(s.thrust_N/s.exhaust_m_s===10);
 while(w.cursor<w.pending.length){
  const {t,type,b}=w.pending[w.cursor++];
  const now=integer(t),du=now-integer(w.us);
  req(now>=start&&now<=stop&&du>=0n&&du<=3600000000n);
  const dt=Number(du)/1e6;
  if(du){
   let z={r:w.r,v:w.v,mass:dry+Number(unsigned(w.fuel))/1e6};
   if(w.active){
    const need=10n*du,available=unsigned(w.fuel);
    const take=need<available?need:available;
    const u=w.active.thrust_axis,mag=Math.hypot(u.x,u.y,u.z);
    const live=Number(take)/1e7;
    if(take)z=burn(z,live,s.mu_m3_s2,{force:s.thrust_N,ve:s.exhaust_m_s,dir:[u.x/mag,u.y/mag,u.z/mag]});
    w.fuel=String(available-take);
    if(need>available){
     w.events.push([w.active.burn_id,'INTERRUPTED',String(integer(w.us)+take/10n)]);
     w.active=null;z=coast(z,dt-live,s.mu_m3_s2);
    }
   }else z=coast(z,dt,s.mu_m3_s2);
   w.r=z.r;w.v=z.v;w.us=t;
  }
  if(type==='on'){
   if(10n*integer(b.duration_us)+unsigned(b.reserve_mg)>unsigned(w.fuel))w.events.push([b.burn_id,'SKIPPED_FUEL',t]);
   else{w.active=b;w.events.push([b.burn_id,'IGNITED',t])}
  }else if(type==='off'&&w.active?.burn_id===b.burn_id){
   w.events.push([b.burn_id,'FINISHED',t]);w.active=null;
  }else if(type==='loss'){
   const remain=unsigned(w.fuel)-unsigned(b.loss_mg);
   w.fuel=String(remain>0n?remain:0n);w.events.push(['leak','LOSS',t]);
  }else if(type==='save'){
   w=JSON.parse(JSON.stringify(w));
  }
 }
 return {status:r.disposition,events:w.events,propellant_mg:w.fuel,r_m:w.r,v_m_s:w.v};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const list=JSON.parse(readFileSync(0,'utf8'));
 console.log(JSON.stringify(list.map(x=>({id:x.id,...runCase(x)}))));
}
